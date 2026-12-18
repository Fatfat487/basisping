import { useEffect, useState } from 'react'

/**
 * Base-path + hash aware client router (no react-router dependency).
 *
 * Why hash routing: GitHub Pages is a static host without SPA rewrites, so a direct
 * request to /basisping/app would 404. With hash routes the dashboard lives at
 * <base>#/app, which always loads index.html. Legacy path URLs (/app, /basisping/app)
 * are still understood, and public/404.html redirects them to the hash form.
 *
 * Section anchors on the landing page (#pricing, #calculator, ...) are left alone:
 * only hashes starting with "#/" are treated as routes.
 */

export interface LocationLike {
  pathname: string
  hash: string
}

/** Path of the deployed app root, derived from Vite's base (or the current URL for './'). */
export function basePath(base: string, pathname: string): string {
  if (base && base !== './' && base !== '.') return base.endsWith('/') ? base : base + '/'
  let p = pathname
  if (/\/index\.html$/.test(p)) p = p.slice(0, -'index.html'.length)
  if (!p.endsWith('/')) {
    // Path-style deep link such as /basisping/app -> app root is /basisping/
    p = /\/app$/.test(p) ? p.slice(0, -'app'.length) : p.replace(/\/[^/]*$/, '/')
  }
  return p || '/'
}

/** Normalised in-app route: '/app' for the dashboard, '/' for the landing page. */
export function routeFromLocation(loc: LocationLike, base: string): string {
  const h = loc.hash || ''
  if (h.startsWith('#/')) {
    const r = h.slice(1).split('?')[0]
    return r === '/app' || r.startsWith('/app/') ? '/app' : '/'
  }
  const root = basePath(base, loc.pathname)
  let rest = loc.pathname.startsWith(root) ? loc.pathname.slice(root.length) : loc.pathname.replace(/^\//, '')
  rest = rest.replace(/\/index\.html$/, '')
  return rest === 'app' || rest.startsWith('app/') ? '/app' : '/'
}

/** href for an in-app route, e.g. '/basisping/' or '/basisping/#/app'. */
export function hrefFor(path: string, base: string = import.meta.env.BASE_URL, pathname: string = window.location.pathname): string {
  const root = basePath(base, pathname)
  return path.startsWith('/app') ? root + '#/app' : root
}

export function navigate(path: string) {
  const [target, section] = path.split('#')
  const root = basePath(import.meta.env.BASE_URL, window.location.pathname)
  let url: string
  if ((target || '/').startsWith('/app')) url = root + '#/app'
  else url = root + (section ? '#' + section : '')
  const current = window.location.pathname + window.location.search + window.location.hash
  if (current !== url) window.history.pushState({}, '', url)
  window.dispatchEvent(new PopStateEvent('popstate'))
  if (section && !section.startsWith('/')) document.getElementById(section)?.scrollIntoView({ behavior: 'smooth' })
  else window.scrollTo({ top: 0 })
}

export function usePath(): string {
  const read = () => routeFromLocation(window.location, import.meta.env.BASE_URL)
  const [path, setPath] = useState(read)
  useEffect(() => {
    const on = () => setPath(read())
    window.addEventListener('popstate', on)
    window.addEventListener('hashchange', on)
    return () => {
      window.removeEventListener('popstate', on)
      window.removeEventListener('hashchange', on)
    }
  }, [])
  return path
}
