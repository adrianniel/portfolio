import { useEffect, useRef, useState } from 'react'
import { images } from '../data/images'
import type { ImageKey } from '../data/images'
import { fallbackSrc, srcSet } from '../lib/img'
import { prefersReducedMotion, useInView } from '../lib/useInView'
import { switching } from '../lib/pageSwitch'

type Props = {
  image: ImageKey
  alt: string
  /** The `sizes` attribute for responsive images. */
  sizes: string
  className?: string
  imgClassName?: string
  /** Load eagerly with high priority (above the fold). */
  priority?: boolean
  /** Roughly how long the whole thing takes, in ms. */
  duration?: number
  /** CSS aspect-ratio override, e.g. "4 / 5". Defaults to the image's own. */
  aspect?: string
  /** A line for Pako, the guide bird, to say on top of this image. */
  say?: string
}

const clamp01 = (n: number) => (n < 0 ? 0 : n > 1 ? 1 : n)
const easeInOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2)

/** The eight handles a freshly drawn box shows: corners and edge midpoints. */
const HANDLES = [
  [0, 0],
  [50, 0],
  [100, 0],
  [100, 50],
  [100, 100],
  [50, 100],
  [0, 100],
  [0, 50],
]

/*
 * The timeline, in ms: the cursor shows up at the top-left corner, presses,
 * drags the box out to the bottom-right (the picture shows inside it as it
 * grows), lets go, the box shows its handles for a beat, then it all fades.
 */
const APPEAR = 220
const PRESS = 90
const HOLD = 360
const LEAVE = 320

/**
 * An image that is drawn out like a text box in a word processor: a crosshair
 * drags a box from the top-left corner to the bottom-right, and the picture
 * is there inside it. The real <img> is always in the DOM; with reduced motion
 * it is simply shown.
 */
export function DrawImage({
  image,
  alt,
  sizes,
  className = '',
  imgClassName = '',
  priority = false,
  duration = 1500,
  aspect,
  say,
}: Props) {
  const asset = images[image]
  const [ref, inView] = useInView<HTMLDivElement>()
  const paperRef = useRef<HTMLDivElement>(null)
  const layerRef = useRef<HTMLDivElement>(null)
  const boxRef = useRef<HTMLDivElement>(null)
  const cursorRef = useRef<SVGSVGElement>(null)
  const imgRef = useRef<HTMLImageElement>(null)
  const [done, setDone] = useState(false)

  useEffect(() => {
    if (done) return
    if (prefersReducedMotion()) {
      setDone(true)
      return
    }
    if (!inView) return
    // Arriving with a page switch: the zoom is its entrance.
    if (switching()) {
      setDone(true)
      return
    }
    const outer = ref.current
    const paper = paperRef.current
    const layer = layerRef.current
    const box = boxRef.current
    const cursor = cursorRef.current
    const img = imgRef.current
    if (!outer || !paper || !layer || !box || !cursor || !img) return

    let raf = 0
    let cancelled = false
    const DRAG = Math.round(Math.max(700, Math.min(950, duration * 0.55)))

    /** Puts the dragged corner at (fx, fy), as fractions of the picture. */
    const place = (fx: number, fy: number) => {
      const x = fx * 100
      const y = fy * 100
      paper.style.clipPath = `inset(0 ${Math.max(0, 100 - x)}% ${Math.max(0, 100 - y)}% 0)`
      box.style.width = `${x}%`
      box.style.height = `${y}%`
      cursor.style.left = `${x}%`
      cursor.style.top = `${y}%`
    }

    const run = () => {
      if (cancelled) return
      const W = outer.clientWidth || 1
      const H = outer.clientHeight || 1
      // A hand overshoots by a few pixels and eases back, so do that too.
      const overX = 7 / W
      const overY = 5 / H
      place(0, 0)
      layer.classList.add('is-on')
      const start = performance.now()
      let stage = 0

      const frame = () => {
        if (cancelled) return
        const t = performance.now() - start
        const u = clamp01((t - APPEAR - PRESS) / DRAG)

        if (stage === 0 && t >= APPEAR) {
          stage = 1
          layer.classList.add('is-pressed')
        }
        if (stage >= 1 && u > 0) {
          // x leads a touch, so the path bows like a real drag.
          const ux = easeInOut(u)
          const uy = easeInOut(clamp01((u - 0.05) / 0.95))
          const bump = (v: number) => Math.sin(Math.PI * clamp01((v - 0.55) / 0.45))
          place(ux + overX * bump(u), uy + overY * bump(u))
        }
        if (stage === 1 && u >= 1) {
          stage = 2
          place(1, 1)
          paper.style.clipPath = ''
          outer.classList.remove('draw-pending')
          layer.classList.remove('is-pressed')
          layer.classList.add('is-released')
        }
        const end = APPEAR + PRESS + DRAG
        if (stage === 2 && t >= end + HOLD) {
          stage = 3
          layer.classList.add('is-leaving')
        }
        if (stage === 3 && t >= end + HOLD + LEAVE) {
          setDone(true)
          return
        }
        raf = requestAnimationFrame(frame)
      }
      raf = requestAnimationFrame(frame)
    }

    // Start once the picture can actually be shown.
    img.decode().catch(() => undefined).then(run)

    return () => {
      cancelled = true
      cancelAnimationFrame(raf)
    }
  }, [inView, done, duration])

  return (
    <div
      ref={ref}
      data-say={say}
      data-perch={say ? 'center' : undefined}
      data-perch-x={say && 'perchX' in asset ? asset.perchX : undefined}
      data-perch-y={say && 'perchY' in asset ? asset.perchY : undefined}
      className={`relative ${done ? '' : 'draw-pending'} ${className}`}
      style={{ aspectRatio: aspect ?? `${asset.width} / ${asset.height}` }}
    >
      <div ref={paperRef} className="draw-paper h-full w-full overflow-hidden rounded-[inherit]">
        <picture>
          <source type="image/avif" srcSet={srcSet(image, 'avif')} sizes={sizes} />
          <source type="image/webp" srcSet={srcSet(image, 'webp')} sizes={sizes} />
          <img
            ref={imgRef}
            src={fallbackSrc(image)}
            alt={alt}
            width={asset.width}
            height={asset.height}
            loading={priority ? 'eager' : 'lazy'}
            fetchPriority={priority ? 'high' : 'auto'}
            decoding="async"
            className={`block h-full w-full object-cover ${imgClassName}`}
          />
        </picture>
      </div>
      {!done && (
        <div ref={layerRef} aria-hidden="true" className="draw-layer motion-reduce:hidden">
          <div ref={boxRef} className="draw-box">
            {HANDLES.map(([x, y]) => (
              <span key={`${x}-${y}`} className="draw-handle" style={{ left: `${x}%`, top: `${y}%` }} />
            ))}
          </div>
          <svg ref={cursorRef} className="draw-cursor" viewBox="0 0 21 21" width="21" height="21">
            <path d="M10.5 0v21M0 10.5h21" className="draw-cursor-halo" />
            <path d="M10.5 0v21M0 10.5h21" className="draw-cursor-line" />
          </svg>
        </div>
      )}
    </div>
  )
}
