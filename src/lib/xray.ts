import { computeLayers } from './xray-core'
import type { Rgb } from './xray-core'

/*
 * The layers behind the image rebuild: the picture's own structure (its
 * edges) drawn as a blueprint, and an X-ray of it. Built from the real pixels,
 * exactly as the <img> is fitted on screen (object-fit: cover), in a worker
 * when the browser allows, so the main thread never stalls.
 */

export type XrayLayers = {
  plain: CanvasImageSource
  blueprint: CanvasImageSource
  xray: CanvasImageSource
  /** Resolution of the layers relative to CSS pixels. */
  scale: number
  /** True when the picture has transparency (a cut-out). */
  cutout: boolean
}

/** Upper bound on analysed pixels: plenty for line art, cheap to compute. */
const MAX_PIXELS = 180_000

const hex = (c: string): Rgb => {
  const m = c.trim().match(/^#?([0-9a-f]{6})$/i)
  if (!m) return [233, 224, 204]
  const n = parseInt(m[1], 16)
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
}

/** Where object-position puts the picture: 0..1 on each axis. */
function objectPosition(img: HTMLImageElement) {
  const [px = '50%', py = '50%'] = getComputedStyle(img).objectPosition.split(' ')
  const frac = (v: string) => (v.endsWith('%') ? parseFloat(v) / 100 : 0.5)
  return { x: frac(px), y: frac(py) }
}

let worker: Worker | null | undefined
let nextId = 0
const pending = new Map<number, (layers: Omit<XrayLayers, 'scale'> | null) => void>()

function getWorker() {
  if (worker !== undefined) return worker
  try {
    if (typeof OffscreenCanvas === 'undefined' || typeof createImageBitmap === 'undefined') throw new Error('unsupported')
    worker = new Worker(new URL('./xray.worker.ts', import.meta.url), { type: 'module' })
    worker.onmessage = (e) => {
      const { id, ...layers } = e.data
      pending.get(id)?.(layers)
      pending.delete(id)
    }
    worker.onerror = () => {
      // Fall back to the main thread for everything still waiting.
      worker = null
      pending.forEach((resolve) => resolve(null))
      pending.clear()
    }
  } catch {
    worker = null
  }
  return worker
}

function onMainThread(source: HTMLCanvasElement, fill: Rgb, line: Rgb, film: Rgb, glow: Rgb) {
  const { width: w, height: h } = source
  const data = source.getContext('2d', { willReadFrequently: true })!.getImageData(0, 0, w, h).data
  const px = computeLayers(data, w, h, fill, line, film, glow)
  const paint = (pixels: Uint8ClampedArray) => {
    const c = document.createElement('canvas')
    c.width = w
    c.height = h
    c.getContext('2d')!.putImageData(new ImageData(pixels as Uint8ClampedArray<ArrayBuffer>, w, h), 0, 0)
    return c
  }
  return { plain: paint(px.plain), blueprint: paint(px.blueprint), xray: paint(px.xray), cutout: px.cutout }
}

export async function buildLayers(
  img: HTMLImageElement,
  W: number,
  H: number,
  colors: { fill: string; line: string; film: string; glow: string },
): Promise<XrayLayers | null> {
  if (!img.naturalWidth || !W || !H) return null
  const t0 = performance.now()
  const scale = Math.min(Math.min(window.devicePixelRatio || 1, 1.5), Math.sqrt(MAX_PIXELS / (W * H)))
  const w = Math.max(1, Math.round(W * scale))
  const h = Math.max(1, Math.round(H * scale))

  // The picture as it sits on screen (a GPU draw; cheap).
  const source = document.createElement('canvas')
  source.width = w
  source.height = h
  const sctx = source.getContext('2d', { willReadFrequently: true })
  if (!sctx) return null
  const fit = Math.max(w / img.naturalWidth, h / img.naturalHeight)
  const dw = img.naturalWidth * fit
  const dh = img.naturalHeight * fit
  const pos = objectPosition(img)
  sctx.drawImage(img, (w - dw) * pos.x, (h - dh) * pos.y, dw, dh)
  const fill = hex(colors.fill)
  const line = hex(colors.line)
  const film = hex(colors.film)
  const glow = hex(colors.glow)

  let layers: Omit<XrayLayers, 'scale'> | null = null
  const wk = getWorker()
  if (wk) {
    const bitmap = await createImageBitmap(source)
    const id = nextId++
    layers = await new Promise((resolve) => {
      pending.set(id, resolve)
      wk.postMessage({ id, bitmap, fill, line, film, glow }, [bitmap])
    })
  }
  try {
    layers ??= onMainThread(source, fill, line, film, glow)
  } catch {
    return null // e.g. a cross-origin picture would taint the canvas
  }
  performance.measure(`xray-layers ${w}x${h}`, { start: t0 })
  return { ...layers, scale }
}
