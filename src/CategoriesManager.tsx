import { useEffect, useState, type FormEvent } from 'react'
import { supabase } from './lib/supabase'

type Category = {
  id: string
  slug: string
  name: Record<string, string>
  description: Record<string, string>
  sort_order: number
  is_active: boolean
}

const emptyForm = {
  fr: '', ar: '', en: '',
  descFr: '', descAr: '', descEn: '',
  slug: '', sort_order: 0, is_active: true
}

export default function CategoriesManager() {
  const [categories, setCategories] = useState<Category[]>([])
  const [form, setForm] = useState(emptyForm)
  const [editing, setEditing] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')

  async function loadCategories() {
    if (!supabase) return
    setLoading(true)
    const { data, error } = await supabase
      .from('categories')
      .select('*')
      .order('sort_order', { ascending: true })
      .order('created_at', { ascending: false })

    if (error) setError(error.message)
    else setCategories((data || []) as Category[])
    setLoading(false)
  }

  useEffect(() => {
    void loadCategories()
  }, [])

  function updateField(field: string, value: string | number | boolean) {
    setForm(old => ({ ...old, [field]: value }))
  }

  function makeSlug(value: string) {
    return value.toLowerCase().trim()
      .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
  }

  function startEdit(category: Category) {
    setEditing(category.id)
    setForm({
      fr: category.name?.fr || '',
      ar: category.name?.ar || '',
      en: category.name?.en || '',
      descFr: category.description?.fr || '',
      descAr: category.description?.ar || '',
      descEn: category.description?.en || '',
      slug: category.slug,
      sort_order: category.sort_order || 0,
      is_active: category.is_active
    })
    setError('')
    setMessage('')
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  function resetForm() {
    setEditing(null)
    setForm(emptyForm)
    setError('')
  }

  async function saveCategory(e: FormEvent) {
    e.preventDefault()
    if (!supabase) return

    const slug = makeSlug(form.slug || form.fr || form.en)
    if (!slug || !form.fr.trim() || !form.en.trim() || !form.ar.trim()) {
      setError('Please enter a name in all three languages.')
      return
    }

    setSaving(true)
    setError('')
    setMessage('')

    const payload = {
      slug,
      name: { fr: form.fr.trim(), ar: form.ar.trim(), en: form.en.trim() },
      description: {
        fr: form.descFr.trim(),
        ar: form.descAr.trim(),
        en: form.descEn.trim()
      },
      sort_order: Number(form.sort_order) || 0,
      is_active: form.is_active
    }

    const result = editing
      ? await supabase.from('categories').update(payload).eq('id', editing)
      : await supabase.from('categories').insert(payload)

    if (result.error) {
      setError(result.error.message)
    } else {
      setMessage(editing ? 'Category updated successfully.' : 'Category created successfully.')
      resetForm()
      await loadCategories()
    }
    setSaving(false)
  }

  async function deleteCategory(category: Category) {
    if (!supabase) return

    const { count, error: countError } = await supabase
      .from('products')
      .select('id', { count: 'exact', head: true })
      .eq('category_id', category.id)

    if (countError) {
      setError(countError.message)
      return
    }

    if ((count || 0) > 0) {
      setError(`Cannot delete this category: ${count} product(s) are assigned to it. Reassign them first.`)
      return
    }

    if (!window.confirm(`Delete "${category.name?.en || category.slug}"?`)) return

    const { error } = await supabase.from('categories').delete().eq('id', category.id)
    if (error) setError(error.message)
    else {
      setMessage('Category deleted.')
      await loadCategories()
    }
  }

  async function toggleActive(category: Category) {
    if (!supabase) return
    const { error } = await supabase.from('categories')
      .update({ is_active: !category.is_active }).eq('id', category.id)

    if (error) setError(error.message)
    else await loadCategories()
  }

  if (!supabase) return <p>Supabase is not configured.</p>

  return (
    <div className="category-manager">
      <section className="admin-panel">
        <h2>{editing ? 'Edit category' : 'Create a category'}</h2>
        <p>Manage your shop categories in French, Arabic and English.</p>

        <form onSubmit={saveCategory} className="category-form">
          <label>French name *</label>
          <input required value={form.fr}
            onChange={e => updateField('fr', e.target.value)}
            placeholder="Sacs en raphia" />

          <label>Arabic name *</label>
          <input required dir="rtl" value={form.ar}
            onChange={e => updateField('ar', e.target.value)}
            placeholder="حقائب الرافيا" />

          <label>English name *</label>
          <input required value={form.en}
            onChange={e => updateField('en', e.target.value)}
            placeholder="Raffia bags" />

          <label>French description</label>
          <textarea value={form.descFr}
            onChange={e => updateField('descFr', e.target.value)} />

          <label>Arabic description</label>
          <textarea dir="rtl" value={form.descAr}
            onChange={e => updateField('descAr', e.target.value)} />

          <label>English description</label>
          <textarea value={form.descEn}
            onChange={e => updateField('descEn', e.target.value)} />

          <label>URL slug (optional)</label>
          <input value={form.slug}
            onChange={e => updateField('slug', e.target.value)}
            placeholder="raffia-bags" />

          <label>Display order</label>
          <input type="number" value={form.sort_order}
            onChange={e => updateField('sort_order', Number(e.target.value))} />

          <label className="category-active">
            <input type="checkbox" checked={form.is_active}
              onChange={e => updateField('is_active', e.target.checked)} />
            Visible in the shop
          </label>

          {error && <p className="admin-error">{error}</p>}
          {message && <p className="category-success">{message}</p>}

          <div className="category-actions">
            <button disabled={saving}>
              {saving ? 'Saving…' : editing ? 'Save changes' : 'Create category'}
            </button>
            {editing && <button type="button" className="category-cancel"
              onClick={resetForm}>Cancel</button>}
          </div>
        </form>
      </section>

      <section className="admin-panel">
        <h2>Categories ({categories.length})</h2>
        {loading ? <p>Loading categories…</p> : categories.length === 0
          ? <p>No categories yet. Create your first category above.</p>
          : categories.map(category => (
            <article className="category-item" key={category.id}>
              <div>
                <strong>{category.name?.fr || category.slug}</strong>
                <p>{category.name?.ar} · {category.name?.en}</p>
                <small>/{category.slug} · Order: {category.sort_order}</small>
                <small className={category.is_active ? 'category-visible' : 'category-hidden'}>
                  {category.is_active ? 'Visible' : 'Hidden'}
                </small>
              </div>
              <div className="category-item-actions">
                <button onClick={() => startEdit(category)}>Edit</button>
                <button onClick={() => void toggleActive(category)}>
                  {category.is_active ? 'Hide' : 'Show'}
                </button>
                <button className="category-delete"
                  onClick={() => void deleteCategory(category)}>Delete</button>
              </div>
            </article>
          ))}
      </section>
    </div>
  )
}
