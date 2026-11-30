import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { GuideController } from '../lib/guide'
import { useDark } from '../lib/theme'
import type { Section } from '../lib/router'
import { Bird } from './Bird'
import { NestBack, NestFront } from './Nest'

const noop = () => () => {}

/** Evening and night, by the visitor's own clock. */
const lateHour = () => {
  const h = new Date().getHours()
  return h >= 18 || h < 6
}

/**
 * Pako, the guide hummingbird, and her nest. Purely decorative (aria-hidden):
 * every line she says repeats something already on the page. Not part of the
 * prerendered HTML. Layer order: nest back, bird, nest front, speech bubble.
 */
export function Guide({ section, routeKey }: { section: Section; routeKey: string }) {
  const client = useSyncExternalStore(noop, () => true, () => false)
  const bird = useRef<HTMLButtonElement>(null)
  const bubble = useRef<HTMLDivElement>(null)
  const homeBack = useRef<HTMLDivElement>(null)
  const homeFront = useRef<HTMLDivElement>(null)
  const zzz = useRef<HTMLDivElement>(null)
  const guide = useRef<GuideController | null>(null)
  const dark = useDark()
  const [late, setLate] = useState(lateHour)
  // Check the clock now and then, so the nest comes out when evening falls.
  useEffect(() => {
    const id = window.setInterval(() => setLate(lateHour()), 60_000)
    return () => window.clearInterval(id)
  }, [])
  const nestOut = dark || late

  // The latest route and theme, for when the controller starts.
  const latest = useRef({ section, dark, nestOut })
  useEffect(() => {
    latest.current = { section, dark, nestOut }
  }, [section, dark, nestOut])

  // Start Pako once the browser is idle after loading, so measuring the page
  // for her never lands in the middle of the first render.
  useEffect(() => {
    if (!client) return
    let g: GuideController | null = null
    const start = () => {
      if (!bird.current || !bubble.current || !homeBack.current || !homeFront.current || !zzz.current) return
      g = new GuideController(bird.current, bubble.current, [homeBack.current, homeFront.current], zzz.current)
      guide.current = g
      g.setNest(latest.current.nestOut)
      g.setNight(latest.current.dark)
      g.routeChanged(latest.current.section)
    }
    const idle = 'requestIdleCallback' in window
    const id = idle ? window.requestIdleCallback(start, { timeout: 1200 }) : window.setTimeout(start, 400)
    return () => {
      if (idle) window.cancelIdleCallback(id)
      else window.clearTimeout(id)
      g?.destroy()
      guide.current = null
    }
  }, [client])

  useEffect(() => {
    guide.current?.routeChanged(section)
  }, [client, routeKey, section])

  // Night mode: she goes home and sleeps; day: she wakes up.
  useEffect(() => {
    guide.current?.setNest(nestOut)
    guide.current?.setNight(dark)
  }, [client, dark, nestOut])

  if (!client) return null

  return (
    <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-50 overflow-hidden">
      <div ref={homeBack} className="guide-home">
        <NestBack />
        {/* Where her feet go when she is home. */}
        <span data-home-perch className="absolute top-[37px] left-[67px] size-px" />
      </div>
      <button
        ref={bird}
        type="button"
        tabIndex={-1}
        className="guide-bird pointer-events-auto"
        title="Pako"
      >
        <Bird />
      </button>
      <div ref={homeFront} className="guide-home">
        <NestFront />
      </div>
      <div ref={zzz} className="guide-zzz">
        <span>z</span>
        <span>z</span>
        <span>Z</span>
      </div>
      {/* By day, with the nest put away, she waits just past the lower-left edge. */}
      <span data-away-perch className="absolute bottom-24 -left-12 size-px" />
      <div ref={bubble} className="guide-bubble" />
      {/* The little impact mark when she pecks the hand holding her. */}
      <svg className="guide-peck" viewBox="-10 -10 20 20" width="20" height="20">
        <path d="M0-8v4M0 4v4M-8 0h4M4 0h4M-5.6-5.6l2.6 2.6M3 3l2.6 2.6M-5.6 5.6 3-3" />
      </svg>
    </div>
  )
}
