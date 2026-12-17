import { supabase } from './supabase'

type EventType =
  | 'page_view'
  | 'product_view'
  | 'whatsapp_click'
  | 'search'
  | 'add_to_cart'

function getSessionId() {
  try {
    let id = sessionStorage.getItem('sabil_session')
    if (!id) {
      id = typeof crypto !== 'undefined' && 'randomUUID' in crypto
        ? crypto.randomUUID()
        : `session-${Date.now()}-${Math.random().toString(36).slice(2)}`
      sessionStorage.setItem('sabil_session', id)
    }
    return id
  } catch {
    return `session-${Date.now()}`
  }
}

export async function trackEvent(
  eventType: EventType,
  options: {
    productId?: string | null
    pagePath?: string
    language?: string
    metadata?: Record<string, unknown>
  } = {},
) {
  if (!supabase || typeof window === 'undefined') return

  const userAgent = navigator.userAgent
  const deviceType = /tablet|ipad/i.test(userAgent)
    ? 'tablet'
    : /mobile|android|iphone/i.test(userAgent)
      ? 'mobile'
      : 'desktop'

  try {
    await supabase.from('analytics_events').insert({
      event_type: eventType,
      product_id: options.productId || null,
      page_path: options.pagePath || window.location.pathname,
      language: options.language || 'fr',
      session_id: getSessionId(),
      referrer: document.referrer || null,
      device_type: deviceType,
      metadata: options.metadata || {},
    })
  } catch {
    // Analytics must never interrupt shopping.
  }
}
