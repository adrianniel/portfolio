import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { images } from '../data/images'
import type { ImageKey } from '../data/images'
import { fallbackSrc, srcSet } from '../lib/img'
import { prefersReducedMotion, useInView } from '../lib/useInView'
import { buildLayers } from '../lib/xray'

type Props = {
  image: ImageKey
  alt: string
  /** The `sizes` attribute for responsive images. */
  sizes: string
  className?: string
  imgClassName?: string
  /** Load eagerly with high priority (above the fold). */
  priority?: boolean
  /** Roughly how long the build takes, in ms (it is kept quick). */
  duration?: number
  /** CSS aspect-ratio override, e.g. "4 / 5". Defaults to the image's own. */
  aspect?: string
  /** A line for Pako, the guide bird, to say on top of this image. */
  say?: string
}

/** The current theme's colors, read when an animation starts. */
function palette() {
  const css = getComputedStyle(document.documentElement)
  const read = (name: string, fallback: string) => css.getPropertyValue(name).trim() || fallback
  return {
    CREAM: read('--color-cream', '#f2ebdc'),
    CREAM_DEEP: read('--color-cream-deep', '#e9e0cc'),
    INK: read('--color-ink', '#16130f'),
  }
}
const HELPERS = ['niel', 'react', 'rust', 'prisma', 'vite', 'nest', 'expo', 'tailwind']

const clamp01 = (n: number) => (n < 0 ? 0 : n > 1 ? 1 : n)
const easeInOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2)
const smooth = (t: number) => t * t * (3 - 2 * t)

/*
 * The timelapse: four passes, each spreading over the picture like paint
 * soaking into paper (an organic front, not a grid), overlapping a little:
 *   sketch  the picture's structure drawn in line
 *   xray    the same structure as a glowing negative
 *   tones   colour blocked in, soft and unfinished
 *   detail  the photo itself comes through
 * Times are fractions of the whole build.
 */
const STAGES = { sketch: [0, 0.38], xray: [0.18, 0.58], tones: [0.4, 0.8], detail: [0.62, 1] } as const
/** Softness of each front, as a share of the build (wider = more blended). */
const SOFT = 0.22

/** Smooth value noise on a coarse grid, for an organic spread. */
function noiseField(cols: number, rows: number, scale: number) {
  const gw = Math.ceil(cols / scale) + 2
  const gh = Math.ceil(rows / scale) + 2
  const grid = Array.from({ length: gw * gh }, () => Math.random())
  return (x: number, y: number) => {
    const gx = x / scale
    const gy = y / scale
    const x0 = Math.floor(gx)
    const y0 = Math.floor(gy)
    const tx = smooth(gx - x0)
    const ty = smooth(gy - y0)
    const v = (i: number, j: number) => grid[j * gw + i]
    const a = v(x0, y0) + (v(x0 + 1, y0) - v(x0, y0)) * tx
    const b = v(x0, y0 + 1) + (v(x0 + 1, y0 + 1) - v(x0, y0 + 1)) * tx
    return a + (b - a) * ty
  }
}

/** Draws an image the way object-fit: cover places it. */
function drawCover(ctx: CanvasRenderingContext2D, img: HTMLImageElement, w: number, h: number) {
  const [px = '50%', py = '50%'] = getComputedStyle(img).objectPosition.split(' ')
  const frac = (v: string) => (v.endsWith('%') ? parseFloat(v) / 100 : 0.5)
  const fit = Math.max(w / img.naturalWidth, h / img.naturalHeight)
  const dw = img.naturalWidth * fit
  const dh = img.naturalHeight * fit
  ctx.drawImage(img, (w - dw) * frac(px), (h - dh) * frac(py), dw, dh)
}

/**
 * An image that is crafted in front of you when it scrolls into view, like a
 * timelapse: its structure is sketched, X-rayed, its colours are blocked in,
 * then the detail comes through, while a few cursors work along the edge.
 * Cut-outs keep their silhouette the whole time. The real <img> is always in
 * the DOM; the canvas only covers it while it builds, and is skipped entirely
 * with reduced motion.
 */
export function SwarmImage({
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
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const imgRef = useRef<HTMLImageElement>(null)
  const [done, setDone] = useState(false)

  const cutout = 'perchX' in asset

  // Cover the image before the first paint so it never flashes in early.
  // A cut-out is hidden instead (a filled box would show its bounding box).
  useLayoutEffect(() => {
    const canvas = canvasRef.current
    if (!canvas || done || prefersReducedMotion()) return
    if (cutout) {
      const img = imgRef.current
      if (img) img.style.opacity = '0'
      return () => {
        if (img) img.style.opacity = ''
      }
    }
    const ctx = canvas.getContext('2d')
    const rect = canvas.getBoundingClientRect()
    if (!ctx || !rect.width) return
    const dpr = Math.min(window.devicePixelRatio || 1, 2)
    canvas.width = Math.round(rect.width * dpr)
    canvas.height = Math.round(rect.height * dpr)
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    ctx.fillStyle = palette().CREAM_DEEP
    ctx.fillRect(0, 0, rect.width, rect.height)
  }, [done, cutout])

  useEffect(() => {
    if (!inView || done || prefersReducedMotion()) return
    const canvas = canvasRef.current
    const img = imgRef.current
    const ctx = canvas?.getContext('2d')
    if (!canvas || !img || !ctx) return

    let raf = 0
    let cancelled = false

    const run = async () => {
      if (cancelled) return
      const { CREAM, CREAM_DEEP, INK } = palette()
      const W = canvas.clientWidth
      const H = canvas.clientHeight
      // The build is soft and brief, so 1.5x is plenty (and much cheaper on phones).
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5)
      canvas.width = Math.round(W * dpr)
      canvas.height = Math.round(H * dpr)
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      // Keep it covered while the layers are prepared.
      if (!cutout) {
        ctx.fillStyle = CREAM_DEEP
        ctx.fillRect(0, 0, W, H)
      }
      // The canvas fades out with the picture if the picture has a mask.
      const cssMask = getComputedStyle(img).maskImage
      if (cssMask && cssMask !== 'none') {
        canvas.style.maskImage = cssMask
        canvas.style.webkitMaskImage = cssMask
      }

      const layers = await buildLayers(img, W, H, { fill: CREAM_DEEP, line: INK, film: INK, glow: CREAM })
      if (cancelled) return
      img.style.opacity = ''

      const pixelW = canvas.width
      const pixelH = canvas.height
      const offscreen = () => {
        const c = document.createElement('canvas')
        c.width = pixelW
        c.height = pixelH
        const g = c.getContext('2d')!
        g.setTransform(dpr, 0, 0, dpr, 0, 0)
        return { c, g }
      }

      // Each layer, full size (a flat fill if the worker could not build them).
      const fill = (color: string) => {
        const o = offscreen()
        o.g.fillStyle = color
        o.g.fillRect(0, 0, W, H)
        return o.c
      }
      const sized = (src: CanvasImageSource | undefined, fallback: string) => {
        if (!src) return fill(fallback)
        const o = offscreen()
        o.g.drawImage(src, 0, 0, W, H)
        return o.c
      }
      const plain = sized(layers?.plain, CREAM_DEEP)
      const sketch = sized(layers?.blueprint, CREAM_DEEP)
      const xray = sized(layers?.xray, INK)
      // Tones: the photo at a tiny size, scaled back up: soft blocks of colour.
      const tones = (() => {
        const tiny = document.createElement('canvas')
        tiny.width = Math.max(4, Math.round(W / 18))
        tiny.height = Math.max(4, Math.round(H / 18))
        const t = tiny.getContext('2d')!
        drawCover(t, img, tiny.width, tiny.height)
        const o = offscreen()
        o.g.imageSmoothingQuality = 'high'
        o.g.drawImage(tiny, 0, 0, W, H)
        return o.c
      })()

      // The spread: a low-res field of "when this spot gets painted", 0..1,
      // from a random corner with soft, organic variation.
      const mw = Math.max(18, Math.round(W / 9))
      const mh = Math.max(12, Math.round(H / 9))
      const ox = Math.random() < 0.5 ? 0 : mw
      const oy = Math.random() < 0.5 ? 0 : mh
      const far = Math.hypot(mw, mh)
      const coarse = noiseField(mw, mh, Math.max(mw, mh) / 3)
      const fine = noiseField(mw, mh, Math.max(mw, mh) / 9)
      const field = new Float32Array(mw * mh)
      let lo = Infinity
      let hi = -Infinity
      for (let y = 0; y < mh; y++)
        for (let x = 0; x < mw; x++) {
          const v = 0.6 * (Math.hypot(x - ox, y - oy) / far) + 0.28 * coarse(x, y) + 0.12 * fine(x, y)
          field[y * mw + x] = v
          if (v < lo) lo = v
          if (v > hi) hi = v
        }
      for (let i = 0; i < field.length; i++) field[i] = (field[i] - lo) / (hi - lo || 1)

      const maskCanvas = document.createElement('canvas')
      maskCanvas.width = mw
      maskCanvas.height = mh
      const mctx = maskCanvas.getContext('2d')!
      const maskData = mctx.createImageData(mw, mh)
      /** Paints the field as a mask: where the front has passed is solid. */
      const mask = (p: number) => {
        const reach = p * (1 + SOFT)
        const d = maskData.data
        for (let i = 0; i < field.length; i++) d[i * 4 + 3] = clamp01((reach - field[i]) / SOFT) * 255
        mctx.putImageData(maskData, 0, 0)
        return maskCanvas
      }
      const work = offscreen()
      /** Draws `layer` onto the main canvas only where the front has reached. */
      const spread = (layer: HTMLCanvasElement, p: number) => {
        if (p <= 0) return
        if (p >= 1) {
          ctx.drawImage(layer, 0, 0, W, H)
          return
        }
        work.g.globalCompositeOperation = 'copy'
        work.g.drawImage(layer, 0, 0, W, H)
        work.g.globalCompositeOperation = 'destination-in'
        work.g.imageSmoothingEnabled = true
        work.g.drawImage(mask(p), 0, 0, W, H)
        work.g.globalCompositeOperation = 'source-over'
        ctx.drawImage(work.c, 0, 0, W, H)
      }

      // A few cursors working along the edge of the paint.
      const order = Array.from(field.keys()).sort((a, b) => field[a] - field[b])
      const sprites = new Map<string, { canvas: HTMLCanvasElement; w: number; h: number }>()
      const sprite = (label: string) => {
        let s = sprites.get(label)
        if (s) return s
        const c = document.createElement('canvas')
        const g = c.getContext('2d')!
        g.font = '500 10px "Martian Mono Variable", ui-monospace, monospace'
        const w = Math.ceil(g.measureText(label).width) + 26
        const h = 36
        c.width = w * dpr
        c.height = h * dpr
        g.scale(dpr, dpr)
        g.translate(1, 1)
        g.beginPath()
        g.moveTo(0, 0)
        g.lineTo(0, 15)
        g.lineTo(4, 11.4)
        g.lineTo(7, 17.6)
        g.lineTo(9.6, 16.4)
        g.lineTo(6.7, 10.4)
        g.lineTo(11.6, 10.4)
        g.closePath()
        g.fillStyle = INK
        g.strokeStyle = CREAM
        g.lineWidth = 1.25
        g.lineJoin = 'round'
        g.fill()
        g.stroke()
        g.font = '500 10px "Martian Mono Variable", ui-monospace, monospace'
        const tw = g.measureText(label).width
        g.beginPath()
        g.roundRect(10, 17, tw + 12, 17, 3)
        g.fill()
        g.fillStyle = CREAM
        g.fillText(label, 16, 29)
        s = { canvas: c, w, h }
        sprites.set(label, s)
        return s
      }
      const first = Math.floor(Math.random() * HELPERS.length)
      const cursors = [0, 1, 2].map((i) => ({
        label: HELPERS[(first + i) % HELPERS.length],
        x: ox === 0 ? -20 : W + 20,
        y: oy === 0 ? -20 : H + 20,
        // Each works a different stretch of the front.
        lane: (i - 1) * 0.12,
        wobble: Math.random() * 1000,
      }))

      const T = Math.max(1050, Math.min(1500, duration * 0.8))
      const start = performance.now()
      const at = ([a, b]: readonly [number, number], t: number) => easeInOut(clamp01((t - a) / (b - a)))

      const frame = () => {
        if (cancelled) return
        const t = (performance.now() - start) / T
        ctx.globalCompositeOperation = 'source-over'
        ctx.clearRect(0, 0, W, H)

        // Start from the latest finished pass: anything under it is covered.
        const passes: [HTMLCanvasElement, number][] = [
          [plain, 1],
          [sketch, at(STAGES.sketch, t)],
          [xray, at(STAGES.xray, t)],
          [tones, at(STAGES.tones, t)],
        ]
        let from = 0
        for (let i = passes.length - 1; i >= 0; i--)
          if (passes[i][1] >= 1) {
            from = i
            break
          }
        for (let i = from; i < passes.length; i++) spread(passes[i][0], passes[i][1])
        // Detail: rub the canvas away where the front has passed, so the
        // real photo shows through.
        const pd = at(STAGES.detail, t)
        if (pd > 0) {
          ctx.globalCompositeOperation = 'destination-out'
          if (pd >= 1) ctx.fillRect(0, 0, W, H)
          else ctx.drawImage(mask(pd), 0, 0, W, H)
          ctx.globalCompositeOperation = 'source-over'
        }
        // A cut-out stays inside its silhouette.
        if (layers?.cutout) {
          ctx.globalCompositeOperation = 'destination-in'
          ctx.drawImage(plain, 0, 0, W, H)
          ctx.globalCompositeOperation = 'source-over'
        }

        // Cursors: follow the leading front, then leave at the end.
        const front = clamp01(t * 1.05)
        const leave = smooth(clamp01((t - 0.86) / 0.14))
        ctx.globalAlpha = 1 - leave
        for (const c of cursors) {
          const k = Math.min(order.length - 1, Math.max(0, Math.round((clamp01(front + c.lane * (1 - front))) * (order.length - 1))))
          const cell = order[k]
          const tx = ((cell % mw) + 0.5) * (W / mw) + Math.sin((performance.now() + c.wobble) / 160) * 6
          const ty = (Math.floor(cell / mw) + 0.5) * (H / mh) + Math.cos((performance.now() + c.wobble) / 190) * 6
          c.x += (tx - c.x) * 0.16
          c.y += (ty - c.y) * 0.16
          const s = sprite(c.label)
          ctx.drawImage(s.canvas, c.x - 1, c.y - 1, s.w, s.h)
        }
        ctx.globalAlpha = 1

        if (t >= 1.02) {
          setDone(true)
          return
        }
        raf = requestAnimationFrame(frame)
      }
      raf = requestAnimationFrame(frame)
    }

    // Wait for the pixels (and the label font) before building.
    Promise.all([img.decode().catch(() => undefined), document.fonts?.ready]).then(run)

    return () => {
      cancelled = true
      cancelAnimationFrame(raf)
    }
  }, [inView, done, duration, cutout])

  return (
    <div
      ref={ref}
      data-say={say}
      data-perch={say ? 'center' : undefined}
      data-perch-x={say && 'perchX' in asset ? asset.perchX : undefined}
      data-perch-y={say && 'perchY' in asset ? asset.perchY : undefined}
      className={`relative overflow-hidden ${className}`}
      style={{ aspectRatio: aspect ?? `${asset.width} / ${asset.height}` }}
    >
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
      {!done && (
        <canvas
          ref={canvasRef}
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 h-full w-full motion-reduce:hidden"
        />
      )}
    </div>
  )
}
