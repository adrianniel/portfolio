/*
 * Page switches in the style of the iPhone's Control Center pages: the page
 * you leave shrinks back and blurs away, then the next one zooms up into
 * focus. Used by the rail on the right; ordinary links keep the plain slide.
 *
 * The real page is animated (not a View Transition snapshot of it), so there
 * is nothing to swap at the end: no jump when it settles, which a snapshot
 * gave on iPhones. One switch plays at a time; a quick scrub queues only the
 * last page asked for.
 */

let quiet = false
let running = false
let queued: string | null = null

/** True while the view being rendered arrived by a switch (it skips its own entrance). */
export const arrivedBySwitch = () => quiet

/** Called once the new view has rendered. */
export const settleSwitch = () => {
  quiet = false
}

/** True while a switch is playing: things that would animate in should just appear. */
export const switching = () =>
  typeof document !== 'undefined' && document.documentElement.classList.contains('page-switch')

const isHere = (href: string) => {
  const here = window.location.hash || '#/'
  return here === href || (href === '#/' && here === '#')
}

const view = () => document.getElementById('view')

/** Scale around the middle of what is on screen, not the middle of a long page. */
function centre(el: HTMLElement) {
  const top = el.getBoundingClientRect().top
  el.style.transformOrigin = `50% ${Math.round(window.innerHeight * 0.4 - top)}px`
}

/** The keyframes for one end of the switch. Fixed-position pages (the board) only fade. */
function frames(el: HTMLElement, scale: number, blur: number) {
  if (el.dataset.wide !== undefined) return [{ opacity: 1 }, { opacity: 0 }]
  return [
    { opacity: 1, transform: 'none', filter: 'blur(0px)' },
    { opacity: 0, transform: `scale(${scale})`, filter: `blur(${blur}px)` },
  ]
}

/** Goes to `href` (a "#/..." link) with the zoom-and-blur switch. */
export async function switchTo(href: string) {
  if (running) {
    queued = href
    return
  }
  if (isHere(href)) return
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  if (reduce || typeof Element.prototype.animate !== 'function') {
    window.location.hash = href
    return
  }

  running = true
  const root = document.documentElement
  root.classList.add('page-switch')
  // The blur is the costly part on phones: keep it light there.
  const blur = window.matchMedia('(max-width: 1023px)').matches ? 4 : 8

  try {
    // Out: the page sinks back and blurs away.
    const old = view()
    if (old) {
      centre(old)
      await old.animate(frames(old, 0.92, blur), { duration: 180, easing: 'cubic-bezier(0.4, 0, 1, 1)', fill: 'forwards' })
        .finished
    }

    // Swap while nothing is showing, then let React render the new view.
    quiet = true
    await new Promise<void>((resolve) => {
      window.addEventListener('hashchange', () => resolve(), { once: true })
      window.location.hash = href
    })
    await new Promise((r) => setTimeout(r, 0))

    // In: the new page zooms up into focus, ending exactly as it is laid out.
    const next = view()
    if (next) {
      centre(next)
      const zoom = next.animate(frames(next, 0.94, blur).reverse(), { duration: 420, easing: 'cubic-bezier(0.2, 0.8, 0.2, 1)' })
      // It rendered hidden (so it never shows before the zoom); the zoom takes over now.
      next.removeAttribute('data-switch-in')
      await zoom.finished
      next.style.transformOrigin = ''
    }
  } catch {
    // An interrupted animation: just make sure we arrived, and are showing.
    if (!isHere(href)) window.location.hash = href
    view()?.removeAttribute('data-switch-in')
  } finally {
    running = false
    root.classList.remove('page-switch')
    const nextHref = queued
    queued = null
    if (nextHref) void switchTo(nextHref)
  }
}
