import { lazy, Suspense } from 'react'

const Admin = lazy(() => import('./Admin'))

export default function AdminRoute() {
  return <Suspense fallback={<div>Loading administration…</div>}><Admin /></Suspense>
}
