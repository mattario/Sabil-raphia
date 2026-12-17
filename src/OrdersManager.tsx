import { useEffect, useMemo, useState } from 'react'
import { supabase } from './lib/supabase'

type Order = {
  id: string
  order_number: number
  customer_name: string | null
  customer_phone: string | null
  customer_email: string | null
  delivery_address: string | null
  items: any
  subtotal_mad: number
  shipping_mad: number
  total_mad: number
  status: string
  notes: string | null
  source: string
  created_at: string
}

const statuses = [
  'pending', 'confirmed', 'preparing',
  'shipped', 'completed', 'cancelled'
]

const statusLabels: Record<string, string> = {
  pending: 'Pending',
  confirmed: 'Confirmed',
  preparing: 'Preparing',
  shipped: 'Shipped',
  completed: 'Completed',
  cancelled: 'Cancelled'
}

function money(value: number) {
  return `${Number(value || 0).toFixed(2)} MAD`
}

function dateLabel(value: string) {
  return new Date(value).toLocaleString()
}

function itemList(items: any) {
  if (Array.isArray(items)) return items
  if (items && Array.isArray(items.items)) return items.items
  return []
}

export default function OrdersManager() {
  const [orders, setOrders] = useState<Order[]>([])
  const [selected, setSelected] = useState<Order | null>(null)
  const [filter, setFilter] = useState('all')
  const [search, setSearch] = useState('')
  const [newStatus, setNewStatus] = useState('pending')
  const [notes, setNotes] = useState('')
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')

  async function loadOrders() {
    if (!supabase) return
    setLoading(true)

    const { data, error } = await supabase
      .from('orders')
      .select('*')
      .order('created_at', { ascending: false })

    if (error) {
      setError(error.message)
    } else {
      const rows = (data || []) as Order[]
      setOrders(rows)

      if (selected) {
        const updated = rows.find(x => x.id === selected.id)
        if (updated) {
          setSelected(updated)
          setNewStatus(updated.status)
          setNotes(updated.notes || '')
        } else {
          setSelected(null)
        }
      }
    }

    setLoading(false)
  }

  useEffect(() => {
    void loadOrders()
  }, [])

  const filteredOrders = useMemo(() => {
    const term = search.trim().toLowerCase()

    return orders.filter(order => {
      const matchesStatus = filter === 'all' || order.status === filter
      const matchesSearch = !term ||
        String(order.order_number).includes(term) ||
        (order.customer_name || '').toLowerCase().includes(term) ||
        (order.customer_phone || '').toLowerCase().includes(term)

      return matchesStatus && matchesSearch
    })
  }, [orders, filter, search])

  function openOrder(order: Order) {
    setSelected(order)
    setNewStatus(order.status)
    setNotes(order.notes || '')
    setError('')
    setMessage('')
  }

  async function saveOrder() {
    if (!supabase || !selected) return

    setSaving(true)
    setError('')
    setMessage('')

    const { error } = await supabase
      .from('orders')
      .update({
        status: newStatus,
        notes: notes.trim() || null,
        updated_at: new Date().toISOString()
      })
      .eq('id', selected.id)

    if (error) {
      setError(error.message)
    } else {
      setMessage('Order updated successfully.')
      await loadOrders()
    }

    setSaving(false)
  }

  if (!supabase) return <p>Supabase is not configured.</p>

  return (
    <div className="orders-manager">
      <div className="orders-summary">
        <article>
          <span>Total orders</span>
          <strong>{orders.length}</strong>
        </article>
        <article>
          <span>Pending</span>
          <strong>{orders.filter(x => x.status === 'pending').length}</strong>
        </article>
        <article>
          <span>Completed</span>
          <strong>{orders.filter(x => x.status === 'completed').length}</strong>
        </article>
      </div>

      <section className="admin-panel">
        <h2>Customer orders</h2>
        <p>Review orders and manage their progress.</p>

        <input
          className="orders-search"
          value={search}
          onChange={e => setSearch(e.target.value)}
          placeholder="Search by order number, customer or phone..."
        />

        <div className="orders-filters">
          <button className={filter === 'all' ? 'selected' : ''}
            onClick={() => setFilter('all')}>All</button>
          {statuses.map(status => (
            <button key={status}
              className={filter === status ? 'selected' : ''}
              onClick={() => setFilter(status)}>
              {statusLabels[status]}
            </button>
          ))}
        </div>

        {error && <p className="admin-error">{error}</p>}
        {message && <p className="orders-success">{message}</p>}

        {loading ? <p>Loading orders...</p> :
          filteredOrders.length === 0 ? <p>No orders found.</p> :
          filteredOrders.map(order => (
            <button
              type="button"
              className={`order-card ${selected?.id === order.id ? 'active' : ''}`}
              key={order.id}
              onClick={() => openOrder(order)}
            >
              <span>
                <strong>Order #{order.order_number}</strong>
                <small>{order.customer_name || 'Customer not named'}</small>
                <small>{dateLabel(order.created_at)}</small>
              </span>
              <span className="order-card-right">
                <strong>{money(order.total_mad)}</strong>
                <small className={`order-status status-${order.status}`}>
                  {statusLabels[order.status] || order.status}
                </small>
              </span>
            </button>
          ))
        }
      </section>

      {selected && (
        <section className="admin-panel order-details">
          <div className="order-detail-heading">
            <h2>Order #{selected.order_number}</h2>
            <button type="button" onClick={() => setSelected(null)}>
              Close
            </button>
          </div>

          <h3>Customer information</h3>
          <p><strong>Name:</strong> {selected.customer_name || 'Not provided'}</p>
          <p><strong>Phone:</strong> {selected.customer_phone || 'Not provided'}</p>
          <p><strong>Email:</strong> {selected.customer_email || 'Not provided'}</p>
          <p><strong>Address:</strong> {selected.delivery_address || 'Not provided'}</p>
          <p><strong>Source:</strong> {selected.source || 'Unknown'}</p>
          <p><strong>Date:</strong> {dateLabel(selected.created_at)}</p>

          <h3>Ordered products</h3>
          {itemList(selected.items).length === 0 ? (
            <p>No item details available.</p>
          ) : itemList(selected.items).map((item: any, index: number) => (
            <div className="order-product" key={index}>
              <span>
                <strong>{item.name || item.title || item.product_name || 'Product'}</strong>
                <small>Quantity: {item.quantity || item.qty || 1}</small>
              </span>
              <strong>{money(Number(item.price || item.price_mad || 0) *
                Number(item.quantity || item.qty || 1))}</strong>
            </div>
          ))}

          <div className="order-totals">
            <p>Subtotal <strong>{money(selected.subtotal_mad)}</strong></p>
            <p>Shipping <strong>{money(selected.shipping_mad)}</strong></p>
            <p>Total <strong>{money(selected.total_mad)}</strong></p>
          </div>

          <h3>Update order</h3>
          <label>Order status</label>
          <select value={newStatus}
            onChange={e => setNewStatus(e.target.value)}>
            {statuses.map(status => (
              <option key={status} value={status}>
                {statusLabels[status]}
              </option>
            ))}
          </select>

          <label>Internal notes</label>
          <textarea value={notes}
            onChange={e => setNotes(e.target.value)}
            placeholder="Add notes about this order..."
            rows={4}
          />

          {error && <p className="admin-error">{error}</p>}
          {message && <p className="orders-success">{message}</p>}

          <button type="button" disabled={saving} onClick={saveOrder}>
            {saving ? 'Saving...' : 'Save order changes'}
          </button>
        </section>
      )}
    </div>
  )
}
