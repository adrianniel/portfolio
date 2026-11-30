import { useEffect, useMemo, useRef, useState } from 'react'
import type { CSSProperties, PointerEvent as ReactPointerEvent } from 'react'
import { profile } from '../data/content'
import { useInView } from '../lib/useInView'

type Day = { date: string; count: number; level: 0 | 1 | 2 | 3 | 4 }
type Data = { total: number; days: Day[] }

/** A year of weeks, as GitHub shows it. */
const YEAR = 53
/** The smallest a square may get before older weeks are left off (narrow screens). */
const MIN_CELL = 10
const GAP = 3

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
const parseDate = (iso: string) => new Date(`${iso}T00:00:00`)
const describe = (d: Day) => {
  const when = parseDate(d.date)
  const date = `${MONTHS[when.getMonth()]} ${when.getDate()}, ${when.getFullYear()}`
  if (!d.count) return `No contributions · ${date}`
  return `${d.count} contribution${d.count === 1 ? '' : 's'} · ${date}`
}

/** Splits the days into Sunday-to-Saturday weeks, the first one padded. */
function toWeeks(days: Day[]) {
  const weeks: (Day | null)[][] = []
  let week: (Day | null)[] = []
  if (days.length) for (let i = parseDate(days[0].date).getDay(); i > 0; i--) week.push(null)
  for (const d of days) {
    week.push(d)
    if (week.length === 7) {
      weeks.push(week)
      week = []
    }
  }
  if (week.length) weeks.push(week)
  return weeks
}

/**
 * Niel's GitHub contribution graph, kept in sync through /api/contributions
 * (GitHub's own calendar, refreshed hourly), drawn in the site's ink instead of
 * GitHub's green. Narrow screens show the most recent weeks that fit.
 */
export function Contributions({ className = '' }: { className?: string }) {
  const [ref, inView] = useInView<HTMLElement>()
  const grid = useRef<HTMLDivElement>(null)
  const [data, setData] = useState<Data | null>(null)
  const [failed, setFailed] = useState(false)
  const [fit, setFit] = useState(YEAR)
  const [tip, setTip] = useState<{ text: string; x: number; y: number; align: 'start' | 'center' | 'end' } | null>(null)

  // Load once it is about to be seen.
  useEffect(() => {
    if (!inView || data) return
    let cancelled = false
    fetch('/api/contributions')
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
      .then((d: Data) => !cancelled && setData(d))
      .catch(() => !cancelled && setFailed(true))
    return () => {
      cancelled = true
    }
  }, [inView, data])

  // How many weeks fit at a readable size.
  useEffect(() => {
    const el = grid.current
    if (!el || typeof ResizeObserver === 'undefined') return
    const ro = new ResizeObserver(([entry]) => {
      const w = entry.contentRect.width
      setFit(Math.max(8, Math.min(YEAR, Math.floor((w + GAP) / (MIN_CELL + GAP)))))
    })
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  const weeks = useMemo(() => {
    if (!data) return Array.from({ length: fit }, () => Array<Day | null>(7).fill(null))
    return toWeeks(data.days).slice(-fit)
  }, [data, fit])

  // A month name over the first week that starts in it (kept apart a little).
  const months = useMemo(() => {
    const out: { col: number; name: string }[] = []
    let last = -1
    weeks.forEach((week, col) => {
      const first = week.find(Boolean)
      if (!first) return
      const m = parseDate(first.date).getMonth()
      if (m !== last) {
        if (col > 0 || week[0]?.date.endsWith('-01')) {
          if (!out.length || col - out[out.length - 1].col >= 3) out.push({ col, name: MONTHS[m] })
        }
        last = m
      }
    })
    return out
  }, [weeks])

  const shown = data ? weeks.flat().reduce((sum, d) => sum + (d?.count ?? 0), 0) : 0
  const partial = data && fit < YEAR

  const point = (e: ReactPointerEvent<HTMLDivElement>) => {
    const cell = (e.target as HTMLElement).closest<HTMLElement>('[data-tip]')
    const box = grid.current?.getBoundingClientRect()
    if (!cell || !box) return setTip(null)
    const r = cell.getBoundingClientRect()
    const x = r.left - box.left + r.width / 2
    // Near either end, the label grows inwards so it is never cut off.
    const align = x < 90 ? 'start' : x > box.width - 90 ? 'end' : 'center'
    setTip({ text: cell.dataset.tip ?? '', x, y: r.top - box.top, align })
  }

  return (
    <section ref={ref} aria-labelledby="github-title" className={className}>
      <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
        <h2
          id="github-title"
          className="label"
          data-say="Niel's GitHub. Every square is a day of code."
          data-perch="text"
        >
          GitHub activity
        </h2>
        <a
          href={profile.github}
          target="_blank"
          rel="noopener"
          className="label transition-colors hover:text-ink"
        >
          {data
            ? `${(partial ? shown : data.total).toLocaleString('en-US')} contributions in the last ${partial ? `${fit} weeks` : 'year'}`
            : failed
              ? 'View on GitHub'
              : 'Loading…'}{' '}
          ↗<span className="sr-only"> (opens GitHub in a new tab)</span>
        </a>
      </div>

      <div className="relative mt-4">
        <div aria-hidden="true" className="contrib-months" style={{ '--weeks': weeks.length } as CSSProperties}>
          {months.map((m) => (
            <span key={`${m.col}-${m.name}`} style={{ gridColumnStart: m.col + 1 }}>
              {m.name}
            </span>
          ))}
        </div>
        <div
          ref={grid}
          role="img"
          aria-label={
            data
              ? `GitHub contributions: ${data.total.toLocaleString('en-US')} in the last year.`
              : 'GitHub contributions, loading.'
          }
          className={`contrib-grid ${data ? 'is-loaded' : ''}`}
          style={{ '--weeks': weeks.length, '--gap': `${GAP}px` } as CSSProperties}
          onPointerMove={point}
          onPointerDown={point}
          onPointerLeave={() => setTip(null)}
        >
          {weeks.map((week, col) =>
            Array.from({ length: 7 }, (_, row) => {
              const d = week[row]
              return (
                <span
                  key={`${col}-${row}`}
                  className="contrib-day"
                  data-level={d ? d.level : undefined}
                  data-tip={d ? describe(d) : undefined}
                  style={{ gridColumn: col + 1, gridRow: row + 1 }}
                />
              )
            }),
          )}
        </div>
        {tip && (
          <span aria-hidden="true" className="contrib-tip" data-align={tip.align} style={{ left: tip.x, top: tip.y }}>
            {tip.text}
          </span>
        )}
      </div>

      <div aria-hidden="true" className="label mt-3 flex items-center justify-end gap-1.5">
        <span className="mr-1">Less</span>
        {[0, 1, 2, 3, 4].map((l) => (
          <span key={l} className="contrib-day contrib-key" data-level={l} />
        ))}
        <span className="ml-1">More</span>
      </div>
    </section>
  )
}
