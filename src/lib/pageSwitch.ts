/*
 * Page switches in the style of the iPhone's Control Center pages: the page
 * you leave shrinks back and blurs away while the next one zooms up into
 * focus. Used by the rail on the right; ordinary links keep the plain slide.
 *
 * Kept smooth on phones: one switch plays at a time (a quick scrub queues
 * only the last page asked for, instead of cutting the running one short),
 * and while it plays, the page is captured only one screen tall and nothing
 * inside it animates on its own.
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

// Not requestAnimationFrame: rendering is paused while a transition waits for its update.
const nextTask = () => new Promise<void>((r) => setTimeout(r, 0))

const isHere = (href: string) => {
  const here = window.location.hash || '#/'
  return here === href || (href === '#/' && here === '#')
}

/** Goes to `href` (a "#/..." link) with the zoom-and-blur switch. */
export function switchTo(href: string) {
  if (running) {
    queued = href
    return
  }
  if (isHere(href)) return
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  if (reduce || !document.startViewTransition) {
    window.location.hash = href
    return
  }
  running = true
  const root = document.documentElement
  root.classList.add('page-switch')
  const transition = document.startViewTransition(async () => {
    quiet = true
    await new Promise<void>((resolve) => {
      window.addEventListener('hashchange', () => resolve(), { once: true })
      window.location.hash = href
    })
    // Let React render the new view (and scroll to the top) before the snapshot.
    await nextTask()
  })
  transition.finished.finally(() => {
    running = false
    root.classList.remove('page-switch')
    const next = queued
    queued = null
    if (next) switchTo(next)
  })
}
