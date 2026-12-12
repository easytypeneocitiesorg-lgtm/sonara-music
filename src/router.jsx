/**
 * Minimal hash-based router.
 *
 * Hash routing is used deliberately: the production build is a static bundle
 * deployed to GitHub + Tencent EdgeOne Pages (and previewed inside an iframe),
 * where path-based routing needs server rewrites. Hash routes survive direct
 * loads, refreshes and deep links on every static host with zero configuration.
 */
import { useCallback, useEffect, useMemo, useState } from 'react'

function readHash() {
  const raw = window.location.hash.replace(/^#/, '')
  if (!raw || raw === '/') return '/'
  return raw.startsWith('/') ? raw : `/${raw}`
}

export function navigate(path, { replace = false } = {}) {
  const target = `#${path.startsWith('/') ? path : `/${path}`}`
  if (replace) {
    window.history.replaceState(null, '', target)
    window.dispatchEvent(new HashChangeEvent('hashchange'))
  } else if (window.location.hash !== target) {
    window.location.hash = target
  } else {
    window.dispatchEvent(new HashChangeEvent('hashchange'))
  }
}

export function useRoute() {
  const [path, setPath] = useState(() => readHash())

  useEffect(() => {
    const onChange = () => setPath(readHash())
    window.addEventListener('hashchange', onChange)
    return () => window.removeEventListener('hashchange', onChange)
  }, [])

  useEffect(() => {
    // Keep the document scrolled to the top on route change, like a page load.
    const main = document.querySelector('.main-scroll')
    if (main) main.scrollTo({ top: 0 })
  }, [path])

  const route = useMemo(() => {
    const [pathname, queryString = ''] = path.split('?')
    const segments = pathname.split('/').filter(Boolean)
    const query = new URLSearchParams(queryString)
    return { path: pathname, segments, query }
  }, [path])

  return route
}

export function useNavigate() {
  return useCallback((to, options) => navigate(to, options), [])
}

/** Build an app-safe href for anchors. */
export function href(path) {
  return `#${path.startsWith('/') ? path : `/${path}`}`
}

/** Anchor that navigates through the hash router without a full reload. */
export function Link({ to, children, className, onClick, ...rest }) {
  return (
    <a
      href={href(to)}
      className={className}
      onClick={(event) => {
        onClick?.(event)
        if (event.defaultPrevented) return
        if (event.metaKey || event.ctrlKey || event.shiftKey || event.button !== 0) return
        event.preventDefault()
        navigate(to)
      }}
      {...rest}
    >
      {children}
    </a>
  )
}
