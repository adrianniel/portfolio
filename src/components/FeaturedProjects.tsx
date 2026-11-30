import { useEffect, useState } from 'react'
import { projects } from '../data/content'
import { to } from '../lib/router'
import { prefersReducedMotion } from '../lib/useInView'

/** How long each project stays up, in ms. */
const STAY = 6000

/**
 * The home page's "Featured projects": one project at a time, in a loop. Each
 * segment of the bar above is a project; the active one fills up, then the
 * next takes over. It pauses while you point at it, focus it, or press pause
 * (and starts paused for anyone who prefers less motion).
 */
export function FeaturedProjects({ className = '' }: { className?: string }) {
  const [active, setActive] = useState(0)
  const [paused, setPaused] = useState(false)
  const [held, setHeld] = useState(false)

  useEffect(() => {
    if (prefersReducedMotion()) setPaused(true)
  }, [])

  const next = () => setActive((i) => (i + 1) % projects.length)
  const stopped = paused || held

  return (
    <section
      aria-labelledby="featured-title"
      aria-roledescription="carousel"
      className={className}
      onPointerEnter={(e) => e.pointerType === 'mouse' && setHeld(true)}
      onPointerLeave={() => setHeld(false)}
      onFocus={() => setHeld(true)}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setHeld(false)
      }}
    >
      <div className="flex items-center justify-between gap-4">
        <h2
          id="featured-title"
          data-say="Niel's featured work. It changes every few seconds!"
          data-perch="text"
          className="label"
        >
          Featured projects
        </h2>
        <button
          type="button"
          onClick={() => setPaused((p) => !p)}
          className="label rounded-full px-2 py-1 transition-colors hover:text-ink"
          aria-label={paused ? 'Play the featured projects' : 'Pause the featured projects'}
        >
          {paused ? 'Play ▸' : 'Pause ❙❙'}
        </button>
      </div>

      <div className="mt-1.5 flex gap-1.5">
        {projects.map((p, i) => (
          <button
            key={p.slug}
            type="button"
            onClick={() => setActive(i)}
            aria-label={`Show ${p.name}`}
            aria-current={i === active ? 'true' : undefined}
            className="group flex-1 py-[11px]"
          >
            <span className="block h-[2px] overflow-hidden rounded-full bg-ink/15 transition-colors group-hover:bg-ink/30">
              <span
                // A new key restarts the fill whenever this segment becomes active.
                key={i === active ? `on-${active}` : 'off'}
                className={`feat-fill block h-full bg-ink ${i < active ? 'is-past' : ''} ${i === active ? 'is-active' : ''}`}
                style={{ animationDuration: `${STAY}ms`, animationPlayState: stopped ? 'paused' : 'running' }}
                onAnimationEnd={i === active ? next : undefined}
              />
            </span>
          </button>
        ))}
      </div>

      <div className="mt-2.5 grid">
        {projects.map((p, i) => {
          const on = i === active
          return (
            <article
              key={p.slug}
              aria-roledescription="slide"
              aria-label={`${i + 1} of ${projects.length}: ${p.name}`}
              aria-hidden={on ? undefined : true}
              inert={!on}
              className={`feat-item [grid-area:1/1] ${on ? 'is-active' : ''}`}
            >
              <p className="label flex flex-wrap gap-x-2">
                <span className="text-ink">{String(i + 1).padStart(2, '0')}</span>
                <span>{p.kind}</span>
                <span aria-hidden="true">·</span>
                <span>{p.year}</span>
                <span aria-hidden="true">·</span>
                <span className={p.status === 'Live' ? 'text-ember' : ''}>{p.status}</span>
              </p>
              <h3 className="font-display mt-2 text-[1.65rem] leading-tight tracking-[-0.01em]">{p.name}</h3>
              <p className="mt-1.5 text-lg leading-relaxed text-ink-soft text-pretty">{p.short}</p>
              <p className="mt-2 text-sm text-ink-soft">{p.stack.slice(0, 4).join(' · ')}</p>
              <a
                href={to({ name: 'project', slug: p.slug })}
                tabIndex={on ? undefined : -1}
                className="group mt-4 inline-flex items-center gap-2 text-[0.95rem] underline decoration-ink/30 underline-offset-4 hover:decoration-ink"
              >
                See {p.name}
                <span aria-hidden="true" className="transition-transform duration-500 ease-out-expo group-hover:translate-x-1">
                  →
                </span>
              </a>
            </article>
          )
        })}
      </div>
    </section>
  )
}
