import { useCallback, useEffect, useMemo, useState } from 'react'
import { supabase } from './lib/supabase'
import {
  ResponsiveContainer, LineChart, Line, XAxis, YAxis,
  Tooltip, CartesianGrid, BarChart, Bar
} from 'recharts'

type Period = '7' | '30' | '90' | 'all'
type EventRow = {
  id: number
  event_type: string
  product_id: string | null
  page_path: string | null
  language: string | null
  session_id: string | null
  referrer: string | null
  device_type: string | null
  country_code: string | null
  created_at: string
  products?: { name?: Record<string, string> | string } | { name?: Record<string, string> | string }[] | null
}
type OrderRow = {
  id: string
  total_mad: number
  status: string
  created_at: string
}

const number = (n: number) => new Intl.NumberFormat('fr-MA').format(n)
const money = (n: number) => `${number(n)} MAD`

function productName(row: EventRow) {
  const relation = Array.isArray(row.products) ? row.products[0] : row.products
  const name = relation?.name
  if (typeof name === 'string') return name
  return name?.fr || name?.en || name?.ar || 'Produit supprimé'
}

function sourceName(referrer: string | null) {
  if (!referrer) return 'Direct'
  try {
    const host = new URL(referrer).hostname.replace(/^www\./, '')
    if (host.includes('instagram')) return 'Instagram'
    if (host.includes('facebook')) return 'Facebook'
    if (host.includes('google')) return 'Google'
    if (host.includes('tiktok')) return 'TikTok'
    return host || 'Direct'
  } catch {
    return 'Autre'
  }
}

export default function AnalyticsManager() {
  const [period, setPeriod] = useState<Period>('30')
  const [events, setEvents] = useState<EventRow[]>([])
  const [orders, setOrders] = useState<OrderRow[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [updated, setUpdated] = useState('')

  const load = useCallback(async () => {
    if (!supabase) {
      setError('Supabase is not configured.')
      setLoading(false)
      return
    }

    setLoading(true)
    setError('')

    try {
      let eventQuery = supabase.from('analytics_events')
        .select('id,event_type,product_id,page_path,language,session_id,referrer,device_type,country_code,created_at,products(name)')
        .order('created_at', { ascending: false })
        .limit(5000)

      let orderQuery = supabase.from('orders')
        .select('id,total_mad,status,created_at')
        .order('created_at', { ascending: false })
        .limit(2000)

      if (period !== 'all') {
        const start = new Date()
        start.setDate(start.getDate() - Number(period))
        const iso = start.toISOString()
        eventQuery = eventQuery.gte('created_at', iso)
        orderQuery = orderQuery.gte('created_at', iso)
      }

      const [eventResult, orderResult] = await Promise.all([
        eventQuery,
        orderQuery
      ])

      if (eventResult.error) throw eventResult.error
      if (orderResult.error) throw orderResult.error

      setEvents((eventResult.data || []) as unknown as EventRow[])
      setOrders((orderResult.data || []) as OrderRow[])
      setUpdated(new Date().toLocaleTimeString())
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load analytics.')
    } finally {
      setLoading(false)
    }
  }, [period])

  useEffect(() => {
    void load()
  }, [load])

  const stats = useMemo(() => {
    const sessions = new Set(events.map(e => e.session_id).filter(Boolean))
    const count = (type: string) => events.filter(e => e.event_type === type).length
    const completedOrders = orders.filter(o => o.status !== 'cancelled')
    return {
      visitors: sessions.size,
      pageViews: count('page_view'),
      productViews: count('product_view'),
      whatsapp: count('whatsapp_click'),
      carts: count('add_to_cart'),
      orders: orders.length,
      revenue: completedOrders.reduce((sum, o) => sum + Number(o.total_mad || 0), 0),
      conversion: count('page_view') ? count('whatsapp_click') / count('page_view') * 100 : 0
    }
  }, [events, orders])

  const daily = useMemo(() => {
    const days = new Map<string, { date: string; pageViews: number; productViews: number; whatsapp: number }>()
    for (const event of events) {
      const key = new Date(event.created_at).toLocaleDateString('en-CA')
      if (!days.has(key)) days.set(key, { date: key, pageViews: 0, productViews: 0, whatsapp: 0 })
      const item = days.get(key)!
      if (event.event_type === 'page_view') item.pageViews++
      if (event.event_type === 'product_view') item.productViews++
      if (event.event_type === 'whatsapp_click') item.whatsapp++
    }
    return [...days.values()].sort((a, b) => a.date.localeCompare(b.date))
  }, [events])

  const topProducts = useMemo(() => {
    const counts = new Map<string, { name: string; views: number }>()
    events.filter(e => e.event_type === 'product_view' && e.product_id).forEach(e => {
      const id = e.product_id!
      const current = counts.get(id) || { name: productName(e), views: 0 }
      current.views++
      counts.set(id, current)
    })
    return [...counts.values()].sort((a, b) => b.views - a.views).slice(0, 7)
  }, [events])

  const breakdown = useMemo(() => {
    const make = (key: 'device_type' | 'language' | 'country_code' | 'referrer') => {
      const counts = new Map<string, number>()
      events.forEach(e => {
        const raw = key === 'referrer' ? sourceName(e.referrer) : e[key]
        const value = raw || (key === 'country_code' ? 'Not collected' : 'Unknown')
        counts.set(value, (counts.get(value) || 0) + 1)
      })
      return [...counts.entries()].map(([name, total]) => ({ name, total }))
        .sort((a, b) => b.total - a.total).slice(0, 6)
    }
    return {
      devices: make('device_type'),
      languages: make('language'),
      countries: make('country_code'),
      sources: make('referrer')
    }
  }, [events])

  const cards = [
    ['Visitor sessions', stats.visitors],
    ['Page views', stats.pageViews],
    ['Product views', stats.productViews],
    ['WhatsApp clicks', stats.whatsapp],
    ['Add to cart', stats.carts],
    ['Orders', stats.orders]
  ] as const

  return (
    <div className="analytics-dashboard">
      <div className="analytics-toolbar">
        <div>
          <p>Live data from your cooperative database.</p>
          <small>{updated ? `Last updated ${updated}` : 'Waiting for data'}</small>
        </div>
        <div className="analytics-controls">
          <select value={period} onChange={e => setPeriod(e.target.value as Period)}>
            <option value="7">Last 7 days</option>
            <option value="30">Last 30 days</option>
            <option value="90">Last 90 days</option>
            <option value="all">All time</option>
          </select>
          <button onClick={() => void load()} disabled={loading}>
            {loading ? 'Loading…' : 'Refresh'}
          </button>
        </div>
      </div>

      {error && <div className="analytics-error">{error}</div>}

      {loading ? <div className="analytics-empty">Loading analytics…</div> : <>
        <div className="analytics-cards">
          {cards.map(([label, value]) => (
            <article key={label}>
              <span>{label}</span>
              <strong>{number(value)}</strong>
            </article>
          ))}
        </div>

        <div className="analytics-cards analytics-sales">
          <article><span>Recorded sales value (excluding cancelled)</span><strong>{money(stats.revenue)}</strong></article>
          <article><span>WhatsApp clicks / page views</span><strong>{stats.conversion.toFixed(1)}%</strong></article>
        </div>

        <section className="analytics-panel">
          <h2>Store activity</h2>
          <p>Daily page views, product views and WhatsApp clicks.</p>
          {daily.length ? <div className="analytics-chart">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={daily}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="date" tick={{ fontSize: 10 }} />
                <YAxis allowDecimals={false} />
                <Tooltip />
                <Line type="monotone" dataKey="pageViews" name="Page views" stroke="#9b7446" strokeWidth={2} />
                <Line type="monotone" dataKey="productViews" name="Product views" stroke="#66764c" strokeWidth={2} />
                <Line type="monotone" dataKey="whatsapp" name="WhatsApp" stroke="#b87555" strokeWidth={2} />
              </LineChart>
            </ResponsiveContainer>
          </div> : <div className="analytics-empty">No activity in this period yet.</div>}
        </section>

        <div className="analytics-grid">
          <section className="analytics-panel">
            <h2>Most viewed products</h2>
            {topProducts.length ? <div className="analytics-chart">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={topProducts} layout="vertical" margin={{ left: 10, right: 20 }}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis type="number" allowDecimals={false} />
                  <YAxis type="category" dataKey="name" width={110} tick={{ fontSize: 10 }} />
                  <Tooltip />
                  <Bar dataKey="views" name="Views" fill="#8a7658" radius={[0, 4, 4, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div> : <div className="analytics-empty">No product views recorded yet.</div>}
          </section>

          <section className="analytics-panel">
            <h2>Traffic sources</h2>
            <div className="analytics-breakdown">
              {breakdown.sources.length ? breakdown.sources.map(x => (
                <div key={x.name}><span>{x.name}</span><strong>{x.total}</strong></div>
              )) : <p>No source data yet.</p>}
            </div>
          </section>

          <section className="analytics-panel">
            <h2>Devices</h2>
            <div className="analytics-breakdown">
              {breakdown.devices.length ? breakdown.devices.map(x => (
                <div key={x.name}><span>{x.name}</span><strong>{x.total}</strong></div>
              )) : <p>No device data yet.</p>}
            </div>
          </section>

          <section className="analytics-panel">
            <h2>Languages</h2>
            <div className="analytics-breakdown">
              {breakdown.languages.length ? breakdown.languages.map(x => (
                <div key={x.name}><span>{x.name.toUpperCase()}</span><strong>{x.total}</strong></div>
              )) : <p>No language data yet.</p>}
            </div>
          </section>

          <section className="analytics-panel">
            <h2>Countries</h2>
            {events.some(e => e.country_code) ? (
              <div className="analytics-breakdown">
                {breakdown.countries.map(x => <div key={x.name}><span>{x.name}</span><strong>{x.total}</strong></div>)}
              </div>
            ) : <div className="analytics-empty">Country tracking is not configured yet. No locations are being inferred.</div>}
          </section>

          <section className="analytics-panel">
            <h2>Tracking coverage</h2>
            <div className="analytics-breakdown">
              <div><span>Events loaded</span><strong>{number(events.length)}</strong></div>
              <div><span>Unique sessions</span><strong>{number(stats.visitors)}</strong></div>
              <div><span>Orders in period</span><strong>{number(stats.orders)}</strong></div>
            </div>
            <p className="analytics-note">Data is limited to the latest 5,000 events and 2,000 orders.</p>
          </section>
        </div>
      </>}
    </div>
  )
}
