import { useEffect, useState, type FormEvent } from 'react'
import { supabase } from './lib/supabase'

export default function StoreSettings() {
  const [phone, setPhone] = useState('')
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

  if (loading) return <section className="admin-panel">Loading store settings…</section>

  return (
    <section className="admin-panel store-settings">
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
