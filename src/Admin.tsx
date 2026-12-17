import { lazy, Suspense, useEffect, useState, type FormEvent } from 'react'
import { supabase } from './lib/supabase'
import './admin.css'
import OrdersManager from './OrdersManager'
import CategoriesManager from './CategoriesManager'
import ProductsManager from './ProductsManager'
import StoreSettings from './StoreSettings'
const AnalyticsManager = lazy(() => import('./AnalyticsManager'))

export default function Admin() {
  const [user, setUser] = useState<any>(null)
  const [checking, setChecking] = useState(true)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [section, setSection] = useState('Overview')
  const [stats, setStats] = useState([0, 0, 0, 0])

  async function verifyAdmin(authUser: any) {
    if (!supabase) return
    const { data, error: accessError } = await supabase.from('admin_users')
      .select('user_id').eq('user_id', authUser.id).maybeSingle()

    if (accessError || !data) {
      await supabase.auth.signOut()
      setUser(null)
      setError(accessError
        ? 'Unable to verify administrator access. Please sign in again.'
        : 'This account is not authorized as an administrator.')
    } else {
      setUser(authUser)
      setError('')
      const results = await Promise.all([
        supabase.from('products').select('*', { count: 'exact', head: true }),
        supabase.from('categories').select('*', { count: 'exact', head: true }),
        supabase.from('orders').select('*', { count: 'exact', head: true }),
        supabase.from('analytics_events').select('*', { count: 'exact', head: true }).eq('event_type', 'page_view')
      ])
      setStats(results.map(x => x.count || 0))
    }
    setChecking(false)
  }

  useEffect(() => {
    if (!supabase) {
      setError('Supabase is not configured.')
      setChecking(false)
      return
    }

    let active = true

    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      (_event, session) => {
        Promise.resolve().then(async () => {
          if (!active) return

          if (session?.user) {
            await verifyAdmin(session.user)
          } else {
            setUser(null)
            setStats([0, 0, 0, 0])
            setChecking(false)
          }
        })
      }
    )

    return () => {
      active = false
      subscription.unsubscribe()
    }
  }, [])

  async function signIn(e: FormEvent) {
    e.preventDefault()
    if (!supabase) return
    setBusy(true)
    setError('')
    const { error } = await supabase.auth.signInWithPassword({
      email: email.trim(), password
    })
    if (error) setError(error.message)
    setPassword('')
    setBusy(false)
  }

  async function signOut() {
    if (supabase) await supabase.auth.signOut()
    setUser(null)
    setSection('Overview')
  }

  if (checking) return <div className="admin-screen">Checking secure access…</div>

  if (!user) return (
    <div className="admin-screen">
      <form className="admin-login" onSubmit={signIn}>
        <div className="admin-mark">س</div>
        <small>SABIL RAPHIA · MANAGEMENT</small>
        <h1>Administrator login</h1>
        <p>Sign in with your authorized cooperative account.</p>
        <label>Email address</label>
        <input type="email" required value={email}
          onChange={e => setEmail(e.target.value)} />
        <label>Password</label>
        <input type="password" required value={password}
          onChange={e => setPassword(e.target.value)} />
        {error && <p className="admin-error">{error}</p>}
        <button disabled={busy}>{busy ? 'Signing in…' : 'Sign in securely'}</button>
        <a href="/">← Back to shop</a>
      </form>
    </div>
  )

  const sections = ['Overview', 'Products', 'Categories', 'Orders', 'Analytics', 'Store settings']

  return (
    <div className="admin-layout">
      <aside className="admin-sidebar">
        <a href="/" className="admin-logo">س <span>SABIL RAPHIA<small>ADMINISTRATION</small></span></a>
        <nav>
          {sections.map(name =>
            <button key={name} className={section === name ? 'active' : ''}
              onClick={() => setSection(name)}>{name}</button>
          )}
        </nav>
        <div className="admin-account">
          <small>{user.email}</small>
          <button onClick={signOut}>Sign out</button>
          <a href="/">View storefront ↗</a>
        </div>
      </aside>
      <main className="admin-main">
        <header><small>SABIL RAPHIA / ADMIN</small><h1>{section}</h1></header>
        {section === 'Orders' ? <OrdersManager /> : section === 'Categories' ? <CategoriesManager /> : section === 'Products' ? <ProductsManager /> : section === 'Overview' ? <>
          <h2>Welcome back</h2>
          <p>Your cooperative store at a glance.</p>
          <div className="admin-stats">
            {['Products', 'Categories', 'Orders', 'Page views'].map((name, i) =>
              <article key={name}><span>{name}</span><strong>{stats[i]}</strong></article>
            )}
          </div>
          <section className="admin-panel">
            <h2>Management workspace</h2>
            <p>Manage your catalogue, orders, analytics and store information from here.</p>
          </section>
        </> : section === 'Products' ? <ProductsManager /> : section === 'Analytics' ? <Suspense fallback={<p>Loading analytics…</p>}><AnalyticsManager /></Suspense> : section === 'Store settings' ? <StoreSettings /> : <section className="admin-panel">
          <h2>{section}</h2>
          <p>This management module will be connected to the live database in the next stage.</p>
        </section>}
      </main>
    </div>
  )
}
