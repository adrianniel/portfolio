import { useEffect, useRef, useState } from 'react'
import { projects } from '../data/content'

/** How long each project stays up, in ms. */
const STAY = 6000

/**
 * The home page's "Featured projects": a single paragraph about one project
 * that fades into the next, on its own, in a loop. No controls; it just holds
 * still while you point at it or focus inside it, and while the tab is hidden.
 */
export function FeaturedProjects({ className = '' }: { className?: string }) {
  const [active, setActive] = useState(0)
  const held = useRef(false)

  useEffect(() => {
    const id = window.setInterval(() => {
      if (held.current || document.hidden) return
      setActive((i) => (i + 1) % projects.length)
    }, STAY)
    return () => window.clearInterval(id)
  }, [])

  return (
    <section
      aria-labelledby="featured-title"
      className={className}
      onPointerEnter={(e) => {
        if (e.pointerType === 'mouse') held.current = true
      }}
      onPointerLeave={() => (held.current = false)}
      onFocus={() => (held.current = true)}
      onBlur={() => (held.current = false)}
    >
      <h2
        id="featured-title"
        data-say="Some of Niel's work. Keep watching!"
        data-perch="text"
        className="label"
      >
        Featured projects
      </h2>
      <div className="mt-3 grid">
        {projects.map((p, i) => {
          const on = i === active
          return (
            <p
              key={p.slug}
              aria-hidden={on ? undefined : true}
              className={`feat-item [grid-area:1/1] text-lg leading-relaxed text-ink-soft text-pretty ${on ? 'is-active' : ''}`}
            >
              <span className="text-ink">{p.name}.</span> {p.summary}
            </p>
          )
        })}
      </div>
    </section>
  )
}
