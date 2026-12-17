import { useEffect, useState, type FormEvent } from 'react'
import { supabase } from './lib/supabase'

export default function StoreSettings() {
  const [phone, setPhone] = useState('')
  const [logoUrl, setLogoUrl] = useState('')
  const [logoFile, setLogoFile] = useState<File | null>(null)
  const [uploadingLogo, setUploadingLogo] = useState(false)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true

    async function load() {
      if (!supabase) {
        setError('Supabase is not configured.')
        setLoading(false)
        return
      }

      const { data, error } = await supabase
        .from('site_settings')
        .select('value')
        .eq('key', 'contact')
        .maybeSingle()

      if (!active) return

      if (error) {
        setError(error.message)
      } else {
        const value = data?.value
        const number = typeof value === 'object' && value
          ? value.whatsapp || value.number || value.phone || ''
          : ''
        setPhone(number ? `+${String(number).replace(/\D/g, '')}` : '')
        setLogoUrl(typeof value === 'object' && value ? value.logo_url || '' : '')
      }

      setLoading(false)
    }

    void load()
    return () => { active = false }
  }, [])

  async function save(e: FormEvent) {
    e.preventDefault()
    if (!supabase) return

    let digits = phone.replace(/\D/g, '')

    // Convert Moroccan local mobile/fixed format to international format.
    if (/^0\d{9}$/.test(digits)) digits = `212${digits.slice(1)}`

    if (digits.length < 9 || digits.length > 15 || digits.startsWith('0')) {
      setError('Enter a valid international number, including its country code.')
      setMessage('')
      return
    }

    setSaving(true)
    setError('')
    setMessage('')

    try {
      const { data: existing, error: readError } = await supabase
        .from('site_settings')
        .select('value')
        .eq('key', 'contact')
        .maybeSingle()

      if (readError) throw readError

      const current = existing?.value &&
        typeof existing.value === 'object' &&
        !Array.isArray(existing.value)
          ? existing.value
          : {}

      const { error: saveError } = await supabase
        .from('site_settings')
        .upsert({
          key: 'contact',
          value: { ...current, whatsapp: digits }
        }, { onConflict: 'key' })

      if (saveError) throw saveError

      setPhone(`+${digits}`)
      setMessage('WhatsApp number saved successfully.')
    } catch (err: any) {
      setError(err.message || 'Could not save the WhatsApp number.')
    } finally {
      setSaving(false)
    }
  }

  async function uploadLogo() {
    if (!supabase || !logoFile) return
    if (!['image/jpeg','image/png','image/webp','image/avif'].includes(logoFile.type) || logoFile.size > 5*1024*1024) {
      setError('Choose a JPEG, PNG, WebP or AVIF image smaller than 5 MB.')
      return
    }
    setUploadingLogo(true)
    setError('')
    setMessage('')
    try {
      const ext = logoFile.name.split('.').pop()?.toLowerCase() || 'png'
      const path = `branding/logo-${Date.now()}.${ext}`
      const upload = await supabase.storage.from('product-images').upload(path,logoFile,{
        contentType:logoFile.type,cacheControl:'3600',upsert:false
      })
      if (upload.error) throw upload.error
      const url = supabase.storage.from('product-images').getPublicUrl(path).data.publicUrl
      const {data,error:readError} = await supabase.from('site_settings').select('value').eq('key','contact').maybeSingle()
      if (readError) throw readError
      const current = data?.value && typeof data.value === 'object' && !Array.isArray(data.value) ? data.value : {}
      const {error:saveError} = await supabase.from('site_settings').upsert({
        key:'contact',value:{...current,logo_url:url}
      },{onConflict:'key'})
      if (saveError) throw saveError
      setLogoUrl(url)
      setLogoFile(null)
      setMessage('Logo updated successfully.')
    } catch (err: any) {
      setError(err.message || 'Could not upload logo.')
    } finally {
      setUploadingLogo(false)
    }
  }

  if (loading) return <section className="admin-panel">Loading store settings…</section>

  return (
    <section className="admin-panel store-settings">
      <h2>Store appearance</h2>
      <div>
        <h3>Store logo</h3>
        {logoUrl && <img src={logoUrl} alt="Current logo" style={{width:120,height:120,objectFit:'contain',display:'block'}} />}
        <label htmlFor="store-logo">Choose a new logo</label>
        <input id="store-logo" type="file" accept="image/jpeg,image/png,image/webp,image/avif"
          onChange={e => setLogoFile(e.target.files?.[0] || null)} />
        <small>JPEG, PNG, WebP or AVIF · Maximum 5 MB.</small>
        <button type="button" onClick={() => void uploadLogo()} disabled={!logoFile || uploadingLogo}>
          {uploadingLogo ? 'Uploading…' : 'Upload and save logo'}
        </button>
      </div>
      <h2>Store contact settings</h2>
      <p>Set the cooperative's WhatsApp number. Customers from any country can contact this number.</p>

      <form onSubmit={save}>
        <label htmlFor="store-whatsapp">Cooperative WhatsApp number</label>
        <input
          id="store-whatsapp"
          type="tel"
          inputMode="tel"
          autoComplete="tel"
          placeholder="+212 6 12 34 56 78"
          value={phone}
          onChange={e => setPhone(e.target.value)}
          required
        />
        <small>Include the country code, for example +212, +33, +44 or +1. Spaces and hyphens are accepted.</small>

        {error && <p className="admin-error">{error}</p>}
        {message && <p className="settings-success">{message}</p>}

        <button type="submit" disabled={saving}>
          {saving ? 'Saving…' : 'Save WhatsApp number'}
        </button>
      </form>
    </section>
  )
}
