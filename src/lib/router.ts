import { useEffect, useState } from 'react'

export type Route =
  | { name: 'market' }
  | { name: 'watchlist' }
  | { name: 'coin'; coinId: string }
  | { name: 'redirect-market' }
  | { name: 'not-found'; path: string }

export function matchRoute(pathname: string): Route {
  const clean = pathname.replace(/\/+$/, '') || '/'
  if (clean === '/') return { name: 'market' }
  if (clean === '/coins') return { name: 'redirect-market' }
  if (clean === '/watchlist') return { name: 'watchlist' }

  const coinMatch = /^\/coin\/([^/]+)$/.exec(clean)
  if (coinMatch?.[1]) {
    try {
      const decoded = decodeURIComponent(coinMatch[1]).trim()
      if (decoded.length > 0) {
        return { name: 'coin', coinId: decoded }
      }
    } catch {
      return { name: 'not-found', path: pathname }
    }
  }

  return { name: 'not-found', path: pathname }
}

const navListeners = new Set<() => void>()

function emitNavigation() {
  for (const listener of navListeners) {
    listener()
  }
}

export function navigate(to: string, options?: { replace?: boolean }): void {
  if (typeof window === 'undefined') return
  const current = window.location.pathname + window.location.search
  if (current === to) return

  if (options?.replace) {
    window.history.replaceState(null, '', to)
  } else {
    window.history.pushState(null, '', to)
    window.scrollTo({ top: 0, behavior: 'auto' })
  }
  emitNavigation()
}

export function useRoute(): Route {
  const [pathname, setPathname] = useState<string>(() =>
    typeof window !== 'undefined' ? window.location.pathname : '/',
  )

  useEffect(() => {
    const sync = () => setPathname(window.location.pathname)
    navListeners.add(sync)
    window.addEventListener('popstate', sync)
    return () => {
      navListeners.delete(sync)
      window.removeEventListener('popstate', sync)
    }
  }, [])

  const route = matchRoute(pathname)

  useEffect(() => {
    if (route.name === 'redirect-market') {
      navigate('/', { replace: true })
    }
  }, [route.name])

  return route.name === 'redirect-market' ? { name: 'market' } : route
}
