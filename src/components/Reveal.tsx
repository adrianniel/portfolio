import { Children, useRef } from 'react'
import type { CSSProperties, ElementType, ReactNode } from 'react'
import { useInView } from '../lib/useInView'
import { switching } from '../lib/pageSwitch'

type Props = {
  as?: ElementType
  children: ReactNode
  className?: string
  /** Extra delay before it starts, in ms. */
  delay?: number
  /** Pace: roughly how long each word takes to come in, in ms. */
  stagger?: number
  id?: string
  /** A line for Pako, the guide bird, to say when she perches here. */
  say?: string
}

/** Counts the words in plain-text children (elements count as one). */
function words(children: ReactNode) {
  let n = 0
  Children.forEach(children, (c) => {
    if (typeof c === 'string' || typeof c === 'number') n += String(c).trim().split(/\s+/).filter(Boolean).length
    else if (c) n += 1
  })
  return n
}

/**
 * Text that comes into focus as it scrolls into view: it sharpens from a blur
 * while a soft edge sweeps across it, top-left to bottom-right, the way you
 * read. One animation per block (not one per word), so it stays smooth on
 * slow phones; longer text takes a little longer.
 */
export function Reveal({ as: Tag = 'p', children, className = '', delay = 0, stagger = 22, id, say }: Props) {
  const [ref, inView] = useInView<HTMLElement>()
  // Decided once, when it comes into view: during a page switch it just appears.
  const instant = useRef<boolean | null>(null)
  if (inView && instant.current === null) instant.current = switching()
  const duration = Math.round(Math.min(1500, Math.max(750, 520 + words(children) * stagger * 0.55)))
  const style = { '--d': `${delay}ms`, '--dur': `${duration}ms` } as CSSProperties

  return (
    <Tag
      ref={ref}
      id={id}
      data-say={say}
      data-perch={say ? 'text' : undefined}
      style={style}
      className={`reveal ${inView ? 'is-in' : ''} ${instant.current ? 'is-instant' : ''} ${className}`}
    >
      {children}
    </Tag>
  )
}
