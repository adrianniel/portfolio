import { useSyncExternalStore } from 'react'

/**
 * A tiny path router: one view at a time, clean shareable links
 * (/projects/tumbli), and working back/forward buttons. Vercel serves the
 * same page for every path (see vercel.json), and clicks on internal links
 * are caught here, so moving around never reloads the page.
 * Old links from the hash days (#/projects/tumbli, #/work) still work: they
 * are turned into the clean path on load.
 */

export type Route =
  | { name: 'home' }
  | { name: 'about' }
  | { name: 'work' }
  | { name: 'project'; slug: string }
  | { name: 'certificates' }
  | { name: 'contact' }
  | { name: 'board' }

export type RouteName = Route['name']

const HOME: Route = { name: 'home' }

function parse(pathname: string): Route {
  const [first, second] = pathname
    .replace(/^\/+|\/+$/g, '')
    .split('/')
    .map((part) => {
      try {
        return decodeURIComponent(part)
      } catch {
        return part
      }
    })
  switch (first) {
    case 'about':
    case 'certificates':
    case 'contact':
    case 'board':
      return { name: first }
    // The section is called Projects; old /work links still land there.
    case 'projects':
    case 'work':
      return second ? { name: 'project', slug: second } : { name: 'work' }
    default:
      return HOME
  }
}

/** Builds a link to a route. */
export function to(route: Route): string {
  switch (route.name) {
    case 'home':
      return '/'
    case 'project':
      return `/projects/${encodeURIComponent(route.slug)}`
    case 'work':
      return '/projects'
    default:
      return `/${route.name}`
  }
}

// --- the current route --------------------------------------------------------------

const listeners = new Set<() => void>()
const notify = () => listeners.forEach((l) => l())

// Cached by path so useSyncExternalStore gets a stable snapshot.
let lastPath: string | null = null
let current: Route = HOME

function getRoute(): Route {
  const path = window.location.pathname
  if (path !== lastPath) {
    lastPath = path
    current = parse(path)
  }
  return current
}

/** The path a route lives at now, as a string ("/projects/iqueue"). */
export const currentPath = () => window.location.pathname

/** True when `href` is the page already showing. */
export const isCurrent = (href: string) => to(parse(href)) === to(getRoute())

/** Goes to an internal path without reloading the page. */
export function navigate(href: string, { replace = false } = {}) {
  const url = new URL(href, window.location.href)
  if (url.pathname === window.location.pathname && url.search === window.location.search) return
  if (replace) history.replaceState(null, '', url.pathname + url.search)
  else history.pushState(null, '', url.pathname + url.search)
  notify()
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  window.addEventListener('popstate', listener)
  return () => {
    listeners.delete(listener)
    window.removeEventListener('popstate', listener)
  }
}

/** The current route. The prerendered HTML is always the home view. */
export function useRoute(): Route {
  return useSyncExternalStore(subscribe, getRoute, () => HOME)
}

/** The top-level section a route belongs to (a project belongs to Projects). */
export type Section = Exclude<RouteName, 'project'>
export const sectionOf = (route: Route): Section => (route.name === 'project' ? 'work' : route.name)

/** A stable key for a route, used to replay the view transition. */
export const keyOf = (route: Route) => (route.name === 'project' ? `project:${route.slug}` : route.name)

// --- start-up: old hash links, and catching clicks on internal links ------------------

if (typeof window !== 'undefined') {
  // #/projects/tumbli (or #/work) from before: show it at its clean path instead.
  const hash = window.location.hash
  if (hash.startsWith('#/')) history.replaceState(null, '', to(parse(hash.slice(1))) + window.location.search)

  document.addEventListener('click', (e) => {
    // Leave alone anything already handled, or meant for a new tab or a download.
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
    const a = (e.target as Element | null)?.closest?.('a')
    if (!a || (a.target && a.target !== '_self') || a.hasAttribute('download')) return
    const href = a.getAttribute('href')
    // Only paths on this site; "#main" and other in-page anchors keep their own behaviour.
    if (!href || !href.startsWith('/') || href.startsWith('//')) return
    const url = new URL(href, window.location.href)
    if (url.origin !== window.location.origin || url.pathname.startsWith('/api/')) return
    e.preventDefault()
    navigate(url.pathname + url.search)
  })
}
