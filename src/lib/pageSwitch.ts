/*
 * Page switches in the style of the iPhone's Control Center pages: the page
 * you leave shrinks back and blurs away while the next one zooms up into
 * focus. Used by the rail on the right; ordinary links keep the plain slide.
 */

let quiet = false
let running: ViewTransition | null = null
let pending: string | null = null

/** True while the view being rendered arrived by a switch (it skips its own entrance). */
export const arrivedBySwitch = () => quiet

/** Called once the new view has rendered. */
export const settleSwitch = () => {
  quiet = false
}

// Not requestAnimationFrame: rendering is paused while a transition waits for its update.
const nextTask = () => new Promise<void>((r) => setTimeout(r, 0))

/** Goes to `href` (a "#/..." link) with the zoom-and-blur switch. */
export function switchTo(href: string) {
  const here = window.location.hash || '#/'
  if (href === pending || (pending === null && (here === href || (href === '#/' && here === '#')))) return
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  if (reduce || !document.startViewTransition) {
    window.location.hash = href
    return
  }
  // Scrubbing quickly: finish the previous switch at once and start the next.
  running?.skipTransition()
  pending = href
  const root = document.documentElement
  root.classList.add('page-switch')
  const transition = document.startViewTransition(async () => {
    quiet = true
    if ((window.location.hash || '#/') !== href) {
      await new Promise<void>((resolve) => {
        window.addEventListener('hashchange', () => resolve(), { once: true })
        window.location.hash = href
      })
    }
    // Let React render the new view (and scroll to the top) before the snapshot.
    await nextTask()
  })
  running = transition
  transition.finished.finally(() => {
    if (running !== transition) return
    running = null
    pending = null
    root.classList.remove('page-switch')
  })
}
