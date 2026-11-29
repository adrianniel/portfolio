import { useEffect } from 'react'
import type { RefObject } from 'react'
import { prefersReducedMotion } from './useInView'

/*
 * Wind for things that hang from a pin. A gust gives the hanging piece a
 * push; it then swings around the pin on a damped spring (a few smaller and
 * smaller swings) while the paper flutters a little towards and away from
 * the board. Pako sends a gust whenever she flies past.
 */

export const GUST = 'pako:gust'
export type Gust = {
  /** Which way the air moves: +1 to the right, -1 to the left. */
  dir: number
  /** 0..1: a close, fast pass is a strong gust. */
  strength: number
}

/** Sends a gust to an element that sways (anything using useWindSway). */
export function gust(el: Element, detail: Gust) {
  el.dispatchEvent(new CustomEvent<Gust>(GUST, { detail }))
}

const STIFFNESS = 58 // spring pulling it back to rest
const DAMPING = 3.1 // air and friction slowing it down
const MAX_DEG = 9

/**
 * Makes `target` swing when `source` receives a gust. Writes --sway (rotation
 * around the pin) and --flutter (a tilt towards the board) on `target`.
 */
export function useWindSway(source: RefObject<HTMLElement | null>, target: RefObject<HTMLElement | null>) {
  useEffect(() => {
    const from = source.current
    const el = target.current
    if (!from || !el) return

    let angle = 0
    let velocity = 0
    let flutter = 0
    let flutterAt = 0
    let last = 0
    let raf = 0

    const step = (now: number) => {
      const dt = Math.min(0.032, (now - last) / 1000)
      last = now
      velocity += (-STIFFNESS * angle - DAMPING * velocity) * dt
      angle = Math.max(-MAX_DEG, Math.min(MAX_DEG, angle + velocity * dt))
      const ft = (now - flutterAt) / 1000
      const f = flutter * Math.exp(-ft / 0.5) * Math.sin(ft * Math.PI * 2 * 3.1)
      el.style.setProperty('--sway', `${angle.toFixed(3)}deg`)
      el.style.setProperty('--flutter', `${f.toFixed(3)}deg`)
      // Sleep once it has settled.
      if (Math.abs(angle) < 0.02 && Math.abs(velocity) < 0.05 && ft > 1.5) {
        el.style.setProperty('--sway', '0deg')
        el.style.setProperty('--flutter', '0deg')
        raf = 0
        return
      }
      raf = requestAnimationFrame(step)
    }

    const onGust = (e: Event) => {
      if (prefersReducedMotion()) return
      const { dir, strength } = (e as CustomEvent<Gust>).detail
      // Hanging from the top-right pin: air pushing right swings the bottom
      // right, which is a turn to the left (negative degrees).
      velocity += -dir * (18 + 42 * strength)
      flutter = 4 + 6 * strength
      flutterAt = performance.now()
      if (!raf) {
        last = performance.now()
        raf = requestAnimationFrame(step)
      }
    }

    from.addEventListener(GUST, onGust)
    return () => {
      from.removeEventListener(GUST, onGust)
      cancelAnimationFrame(raf)
    }
  }, [source, target])
}
