import { useEffect, useState } from 'react'
import type { RefObject } from 'react'
import { useInView } from '../lib/useInView'

type Typing = {
  url: string
  best: { seconds: number; wpm: number; acc: number; date: string | null }[]
  testsCompleted: number
  secondsTyping: number
}

const PROFILE = 'https://monkeytype.com/profile/adrianniel'

const duration = (s: number) => {
  const h = Math.floor(s / 3600)
  const m = Math.round((s % 3600) / 60)
  return h ? `${h}h ${m}m` : `${m}m`
}

/** Shared by both places: loads /api/typing once the card is about to be seen. */
function useTyping() {
  const [ref, inView] = useInView<HTMLElement>()
  const [data, setData] = useState<Typing | null>(null)
  const [failed, setFailed] = useState(false)
  useEffect(() => {
    if (!inView || data) return
    let cancelled = false
    fetch('/api/typing')
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
      .then((d: Typing) => !cancelled && setData(d))
      .catch(() => !cancelled && setFailed(true))
    return () => {
      cancelled = true
    }
  }, [inView, data])
  return { ref, data, failed }
}

/**
 * Niel's typing speed, synced from his public Monkeytype profile.
 *  - "row" (home): every test length with its best speed and accuracy.
 *  - "compact" (about): one line for the side column.
 */
export function TypingStats({ variant = 'row', className = '' }: { variant?: 'row' | 'compact'; className?: string }) {
  const { ref, data, failed } = useTyping()
  const top = data?.best.reduce((a, b) => (b.wpm > a.wpm ? b : a), data.best[0])
  const thirty = data?.best.find((b) => b.seconds === 30) ?? top

  if (variant === 'compact') {
    return (
      <div ref={ref as RefObject<HTMLDivElement>} className={className} data-say="He types fast. I peck faster." data-perch="text">
        {/* Sits in the About page's stack list, so it is a dt/dd pair. */}
        <dt className="label mb-1.5">Typing speed</dt>
        <dd className="text-[0.95rem] leading-snug">
          {thirty ? `${thirty.wpm} wpm · ${thirty.acc}% accuracy` : failed ? 'See Monkeytype' : '…'}
          <a href={data?.url ?? PROFILE} target="_blank" rel="noopener" className="mt-0.5 block text-sm text-ink-soft underline decoration-ink/25 underline-offset-4 hover:decoration-ink">
            Monkeytype ↗<span className="sr-only"> (opens in a new tab)</span>
          </a>
        </dd>
      </div>
    )
  }

  return (
    <section ref={ref} aria-labelledby="typing-title" className={className}>
      <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
        <h2 id="typing-title" className="label" data-say="Typing speed, straight from Monkeytype." data-perch="text">
          Typing speed
        </h2>
        <a href={data?.url ?? PROFILE} target="_blank" rel="noopener" className="label transition-colors hover:text-ink">
          {data ? `${data.testsCompleted} tests · ${duration(data.secondsTyping)} on Monkeytype` : failed ? 'View on Monkeytype' : 'Loading…'} ↗
          <span className="sr-only"> (opens Monkeytype in a new tab)</span>
        </a>
      </div>
      <dl className="mt-5 grid grid-cols-2 gap-y-6 sm:grid-cols-4">
        {(data?.best ?? [15, 30, 60, 120].map((seconds) => ({ seconds, wpm: 0, acc: 0, date: null }))).map((b) => (
          <div key={b.seconds}>
            <dt className="label">{b.seconds} seconds</dt>
            <dd className="mt-2 flex items-baseline gap-2">
              <span className="font-dot text-4xl leading-none font-black">{data ? b.wpm : '–'}</span>
              <span className="label">wpm</span>
            </dd>
            <dd className="mt-1.5 text-sm text-ink-soft">{data ? `${b.acc}% accuracy` : ' '}</dd>
          </div>
        ))}
      </dl>
    </section>
  )
}
