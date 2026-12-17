import { useEffect, useState, type FormEvent } from 'react'
import { supabase } from './lib/supabase'

type Category = {
  id: string
  name: Record<string, string> | null
}

type Product = {
  id: string
  category_id: string | null
  slug: string
  name: Record<string, string>
  description: Record<string, string>
  price_mad: number
  compare_at_price_mad: number | null
  stock_quantity: number
  sku: string | null
  image_urls: string[]
  is_featured: boolean
  is_active: boolean
}

const emptyForm = {
  id: '',
  category_id: '',
  name_fr: '',
  name_ar: '',
  name_en: '',
  desc_fr: '',
  desc_ar: '',
  desc_en: '',
  price: '',
  compare: '',
  stock: '0',
  sku: '',
  featured: false,
  active: true,
  image: null as File | null,
  currentImage: ''
}

function slugify(value: string) {
  return value.normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
}

export default function ProductsManager() {
  const client = supabase
  const [products, setProducts] = useState<Product[]>([])
  const [categories, setCategories] = useState<Category[]>([])
  const [form, setForm] = useState(emptyForm)
  const [editing, setEditing] = useState(false)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [search, setSearch] = useState('')

  async function loadData() {
    if (!client) return
    setLoading(true)
    setError('')

    const [p, c] = await Promise.all([
      client.from('products')
        .select('id,category_id,slug,name,description,price_mad,compare_at_price_mad,stock_quantity,sku,image_urls,is_featured,is_active')
        .order('created_at', { ascending: false }),
      client.from('categories')
        .select('id,name')
        .eq('is_active', true)
        .order('sort_order')
    ])

    if (p.error) setError(p.error.message)
    else setProducts((p.data || []) as Product[])

    if (c.error) setError(c.error.message)
    else setCategories((c.data || []) as Category[])

    setLoading(false)
  }

  useEffect(() => {
    void loadData()
  }, [])

  function startEdit(p: Product) {
    setForm({
      id: p.id,
      category_id: p.category_id || '',
      name_fr: p.name?.fr || '',
      name_ar: p.name?.ar || '',
      name_en: p.name?.en || '',
      desc_fr: p.description?.fr || '',
      desc_ar: p.description?.ar || '',
      desc_en: p.description?.en || '',
      price: String(p.price_mad),
      compare: p.compare_at_price_mad == null ? '' : String(p.compare_at_price_mad),
      stock: String(p.stock_quantity),
      sku: p.sku || '',
      featured: p.is_featured,
      active: p.is_active,
      image: null,
      currentImage: p.image_urls?.[0] || ''
    })
    setEditing(true)
    setError('')
    setNotice('')
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  function resetForm() {
    setForm(emptyForm)
    setEditing(false)
    setError('')
    setNotice('')
  }

  async function saveProduct(e: FormEvent) {
    e.preventDefault()
    if (!client) return

    const price = Number(form.price)
    const stock = Number(form.stock)
    const compare = form.compare.trim() ? Number(form.compare) : null

    if (!form.name_fr.trim() && !form.name_ar.trim() && !form.name_en.trim()) {
      setError('Enter a product name in at least one language.')
      return
    }
    if (!Number.isFinite(price) || price < 0 ||
        !Number.isInteger(stock) || stock < 0 ||
        (compare !== null && (!Number.isFinite(compare) || compare < 0))) {
      setError('Check the price, discount price and stock values.')
      return
    }
    if (form.image && (!['image/jpeg', 'image/png', 'image/webp', 'image/avif'].includes(form.image.type) || form.image.size > 10 * 1024 * 1024)) {
      setError('Use a JPEG, PNG, WebP or AVIF image smaller than 10 MB.')
      return
    }

    setSaving(true)
    setError('')
    setNotice('')

    try {
      let imageUrl = form.currentImage

      if (form.image) {
        const extension = form.image.name.split('.').pop()?.toLowerCase() || 'jpg'
        const path = `products/${Date.now()}-${Math.random().toString(36).slice(2)}.${extension}`

        const upload = await client.storage
          .from('product-images')
          .upload(path, form.image, {
            contentType: form.image.type,
            cacheControl: '3600',
            upsert: false
          })

        if (upload.error) throw upload.error

        imageUrl = client.storage.from('product-images').getPublicUrl(path).data.publicUrl
      }

      const name = {
        fr: form.name_fr.trim(),
        ar: form.name_ar.trim(),
        en: form.name_en.trim()
      }
      const description = {
        fr: form.desc_fr.trim(),
        ar: form.desc_ar.trim(),
        en: form.desc_en.trim()
      }

      const payload = {
        category_id: form.category_id || null,
        slug: slugify(form.name_en || form.name_fr || form.name_ar) || `product-${Date.now()}`,
        name,
        description,
        price_mad: price,
        compare_at_price_mad: compare,
        stock_quantity: stock,
        sku: form.sku.trim() || null,
        image_urls: imageUrl ? [imageUrl] : [],
        is_featured: form.featured,
        is_active: form.active,
        updated_at: new Date().toISOString()
      }

      const result = editing
        ? await client.from('products').update(payload).eq('id', form.id)
        : await client.from('products').insert(payload)

      if (result.error) throw result.error

      setNotice(editing ? 'Product updated successfully.' : 'Product added successfully.')
      setForm(emptyForm)
      setEditing(false)
      await loadData()
    } catch (err: any) {
      setError(err?.message || 'Could not save the product.')
    } finally {
      setSaving(false)
    }
  }

  async function deleteProduct(p: Product) {
    if (!client || !window.confirm(`Delete "${p.name?.en || p.name?.fr || p.slug}" permanently?`)) return

    setError('')
    setNotice('')

    const { error } = await client.from('products').delete().eq('id', p.id)
    if (error) setError(error.message)
    else {
      if (form.id === p.id) resetForm()
      setNotice('Product deleted.')
      await loadData()
    }
  }

  const visibleProducts = products.filter(p => {
    const term = search.toLowerCase()
    return !term ||
      Object.values(p.name || {}).some(v => v?.toLowerCase().includes(term)) ||
      (p.sku || '').toLowerCase().includes(term)
  })

  return (
    <div className="pm">
      <div className="pm-heading">
        <div>
          <h2>Product catalogue</h2>
          <p>Manage the products displayed in your Sabil Raphia shop.</p>
        </div>
        <button type="button" className="pm-secondary" onClick={loadData}>Refresh</button>
      </div>

      {error && <div className="pm-error">{error}</div>}
      {notice && <div className="pm-notice">{notice}</div>}

      <form className="pm-form" onSubmit={saveProduct}>
        <h3>{editing ? 'Edit product' : 'Add a new product'}</h3>

        <div className="pm-grid">
          <label>French name
            <input value={form.name_fr} onChange={e => setForm({...form,name_fr:e.target.value})} />
          </label>
          <label>Arabic name
            <input dir="rtl" value={form.name_ar} onChange={e => setForm({...form,name_ar:e.target.value})} />
          </label>
          <label>English name
            <input value={form.name_en} onChange={e => setForm({...form,name_en:e.target.value})} />
          </label>
        </div>

        <div className="pm-grid">
          <label>French description
            <textarea value={form.desc_fr} onChange={e => setForm({...form,desc_fr:e.target.value})} />
          </label>
          <label>Arabic description
            <textarea dir="rtl" value={form.desc_ar} onChange={e => setForm({...form,desc_ar:e.target.value})} />
          </label>
          <label>English description
            <textarea value={form.desc_en} onChange={e => setForm({...form,desc_en:e.target.value})} />
          </label>
        </div>

        <div className="pm-grid pm-numbers">
          <label>Price (MAD) *
            <input type="number" min="0" step="0.01" required value={form.price} onChange={e => setForm({...form,price:e.target.value})} />
          </label>
          <label>Previous price / discount
            <input type="number" min="0" step="0.01" value={form.compare} onChange={e => setForm({...form,compare:e.target.value})} />
          </label>
          <label>Stock quantity *
            <input type="number" min="0" step="1" required value={form.stock} onChange={e => setForm({...form,stock:e.target.value})} />
          </label>
          <label>SKU
            <input value={form.sku} onChange={e => setForm({...form,sku:e.target.value})} />
          </label>
          <label>Category
            <select value={form.category_id} onChange={e => setForm({...form,category_id:e.target.value})}>
              <option value="">No category</option>
              {categories.map(c => <option key={c.id} value={c.id}>{c.name?.fr || c.name?.en || c.name?.ar || 'Category'}</option>)}
            </select>
          </label>
        </div>

        <label className="pm-upload">Product photo (JPEG, PNG, WebP or AVIF · max 10 MB)
          <input type="file" accept="image/jpeg,image/png,image/webp,image/avif" onChange={e => setForm({...form,image:e.target.files?.[0] || null})} />
        </label>

        {form.currentImage && !form.image && <img className="pm-preview" src={form.currentImage} alt="Current product" />}
        {form.image && <p className="pm-hint">Selected: {form.image.name}</p>}

        <div className="pm-checks">
          <label><input type="checkbox" checked={form.featured} onChange={e => setForm({...form,featured:e.target.checked})} /> Featured product</label>
          <label><input type="checkbox" checked={form.active} onChange={e => setForm({...form,active:e.target.checked})} /> Visible in shop</label>
        </div>

        <div className="pm-actions">
          <button type="submit" disabled={saving}>{saving ? 'Saving…' : editing ? 'Save changes' : 'Add product'}</button>
          {editing && <button type="button" className="pm-secondary" onClick={resetForm}>Cancel editing</button>}
        </div>
      </form>

      <div className="pm-list-heading">
        <h3>Products ({products.length})</h3>
        <input placeholder="Search products or SKU…" value={search} onChange={e => setSearch(e.target.value)} />
      </div>

      {loading ? <p>Loading products…</p> :
        visibleProducts.length === 0 ? <div className="pm-empty">No products found. Add your first product above.</div> :
        <div className="pm-products">
          {visibleProducts.map(p => (
            <article className="pm-product" key={p.id}>
              {p.image_urls?.[0]
                ? <img src={p.image_urls[0]} alt="" />
                : <div className="pm-no-image">No photo</div>}
              <div className="pm-product-info">
                <strong>{p.name?.fr || p.name?.en || p.name?.ar || p.slug}</strong>
                <span>{Number(p.price_mad).toFixed(2)} MAD · Stock: {p.stock_quantity}</span>
                <small>{p.is_active ? 'Visible' : 'Hidden'}{p.is_featured ? ' · Featured' : ''}</small>
              </div>
              <div className="pm-product-actions">
                <button type="button" onClick={() => startEdit(p)}>Edit</button>
                <button type="button" className="pm-delete" onClick={() => void deleteProduct(p)}>Delete</button>
              </div>
            </article>
          ))}
        </div>
      }
    </div>
  )
}
