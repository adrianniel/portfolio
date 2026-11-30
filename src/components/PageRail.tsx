import { useEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { to } from '../lib/router'
import type { Section } from '../lib/router'
import { switchTo } from '../lib/pageSwitch'
import { warmBoard } from '../lib/preload'

type Page = { name: Section; n: string; label: string; icon: ReactNode }

const PAGES: Page[] = [
  {
    name: 'home',
    n: '00',
    label: 'Home',
    icon: <path d="M4 10.2 12 3.5l8 6.7V19a1.5 1.5 0 0 1-1.5 1.5H15v-6H9v6H5.5A1.5 1.5 0 0 1 4 19z" />,
  },
  {
    name: 'about',
    n: '01',
    label: 'About',
    icon: (
      <>
        <circle cx="12" cy="8" r="4" />
        <path d="M4.5 20.5a7.5 7.5 0 0 1 15 0" />
      </>
    ),
  },
  {
    name: 'work',
    n: '02',
    label: 'Projects',
    icon: (
      <>
        <rect x="3.5" y="7" width="17" height="13" rx="2" />
        <path d="M9 7V5.5A1.5 1.5 0 0 1 10.5 4h3A1.5 1.5 0 0 1 15 5.5V7M3.5 12.5h17" />
      </>
    ),
  },
  {
    name: 'certificates',
    n: '03',
    label: 'Certificates',
    icon: (
      <>
        <circle cx="12" cy="9" r="5.5" />
        <path d="m8.6 13.4-1.4 7.1 4.8-2.6 4.8 2.6-1.4-7.1" />
      </>
    ),
  },
  {
    name: 'contact',
    n: '04',
    label: 'Contact',
    icon: (
      <>
        <rect x="3" y="5.5" width="18" height="13" rx="2" />
        <path d="m3.8 7 8.2 6.2L20.2 7" />
      </>
    ),
  },
  {
    name: 'board',
    n: '05',
    label: 'Pinboard',
    icon: <path d="M9 3.5h6l-.9 5.2 3.4 3.8h-11l3.4-3.8zM12 12.5v8" />,
  },
]

/** How long the pointer rests on an icon before its page comes up, in ms. */
const DWELL = 140

/**
 * A column of page icons on the right edge, like the page dots of the
 * iPhone's Control Center. Point at one (or drag a finger along them) and the
 * page switches with a zoom and a blur; the icon under you swells up.
 */
export function PageRail({ section }: { section: Section }) {
  const [pointed, setPointed] = useState<number | null>(null)
  const listRef = useRef<HTMLOListElement>(null)
  const dwell = useRef(0)
  const scrubbing = useRef(false)
  const activeIndex = PAGES.findIndex((p) => p.name === section)

  const pointedRef = useRef<number | null>(null)

  /** Which icon is at height `y` (closest by centre). */
  const indexAt = (y: number) => {
    const items = listRef.current?.querySelectorAll<HTMLElement>('[data-rail-item]')
    if (!items?.length) return null
    let best = 0
    let bestD = Infinity
    items.forEach((el, i) => {
      const r = el.getBoundingClientRect()
      const d = Math.abs(r.top + r.height / 2 - y)
      if (d < bestD) {
        bestD = d
        best = i
      }
    })
    return best
  }

  const point = (i: number | null, now = false) => {
    if (i === pointedRef.current && !now) return
    pointedRef.current = i
    setPointed(i)
    window.clearTimeout(dwell.current)
    if (i === null) return
    if (PAGES[i].name === 'board') warmBoard()
    const go = () => switchTo(to({ name: PAGES[i].name }))
    if (now) go()
    else dwell.current = window.setTimeout(go, DWELL)
  }

  // The pointer is followed on the window, by position, not by events on the
  // rail: while a switch is playing the browser sends them to the page root.
  useEffect(() => {
    const over = (x: number, y: number) => {
      const r = listRef.current?.getBoundingClientRect()
      return !!r && x >= r.left - 10 && x <= r.right + 10 && y >= r.top - 6 && y <= r.bottom + 6
    }
    const move = (e: PointerEvent) => {
      if (scrubbing.current) {
        const i = indexAt(e.clientY)
        if (i !== pointedRef.current) point(i, true)
        return
      }
      if (e.pointerType !== 'mouse') return
      point(over(e.clientX, e.clientY) ? indexAt(e.clientY) : null)
    }
    const up = () => {
      if (!scrubbing.current) return
      scrubbing.current = false
      window.setTimeout(() => {
        if (!scrubbing.current) point(null)
      }, 500)
    }
    window.addEventListener('pointermove', move, { passive: true })
    window.addEventListener('pointerup', up)
    window.addEventListener('pointercancel', up)
    return () => {
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', up)
      window.removeEventListener('pointercancel', up)
      window.clearTimeout(dwell.current)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- reads refs only
  }, [])

  const focus = pointed ?? activeIndex
  const scaleOf = (i: number) => {
    if (pointed === null) return i === activeIndex ? 1.18 : 1
    const d = Math.abs(i - pointed)
    return d === 0 ? 1.6 : d === 1 ? 1.18 : 1
  }

  return (
    <nav aria-label="Pages" className="page-rail">
      <ol
        ref={listRef}
        className="page-rail-list"
        onPointerDown={(e) => {
          if (e.pointerType === 'mouse') return
          // A finger drags along the rail, switching pages as it goes.
          scrubbing.current = true
          point(indexAt(e.clientY), true)
        }}
      >
        {PAGES.map((p, i) => {
          const current = i === activeIndex
          return (
            <li key={p.name} data-rail-item>
              <a
                href={to({ name: p.name })}
                aria-current={current ? 'page' : undefined}
                aria-label={`${p.n} ${p.label}`}
                onClick={(e) => {
                  e.preventDefault()
                  point(i, true)
                }}
                onFocus={() => {
                  pointedRef.current = i
                  setPointed(i)
                }}
                onBlur={() => {
                  pointedRef.current = null
                  setPointed(null)
                }}
                className={`page-rail-item ${current ? 'is-current' : ''} ${i === focus ? 'is-focus' : ''}`}
                style={{ scale: String(scaleOf(i)) }}
              >
                <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
                  {p.icon}
                </svg>
              </a>
              <span aria-hidden="true" className={`page-rail-label ${pointed === i ? 'is-on' : ''}`}>
                <span className="text-ink-soft">{p.n}</span> {p.label}
              </span>
            </li>
          )
        })}
      </ol>
    </nav>
  )
}
