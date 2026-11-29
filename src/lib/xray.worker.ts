/// <reference lib="webworker" />
import { computeLayers } from './xray-core'
import type { Rgb } from './xray-core'

/*
 * Builds the X-ray layers off the main thread, so the page keeps scrolling
 * and animating smoothly while the pictures are analysed.
 */

type Request = { id: number; bitmap: ImageBitmap; fill: Rgb; line: Rgb; film: Rgb; glow: Rgb }

const toBitmap = (pixels: Uint8ClampedArray, w: number, h: number) => {
  const c = new OffscreenCanvas(w, h)
  c.getContext('2d')!.putImageData(new ImageData(pixels as Uint8ClampedArray<ArrayBuffer>, w, h), 0, 0)
  return c.transferToImageBitmap()
}

self.onmessage = (e: MessageEvent<Request>) => {
  const { id, bitmap, fill, line, film, glow } = e.data
  const { width: w, height: h } = bitmap
  const canvas = new OffscreenCanvas(w, h)
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!
  ctx.drawImage(bitmap, 0, 0)
  bitmap.close()
  const data = ctx.getImageData(0, 0, w, h).data
  const layers = computeLayers(data, w, h, fill, line, film, glow)
  const plain = toBitmap(layers.plain, w, h)
  const blueprint = toBitmap(layers.blueprint, w, h)
  const xray = toBitmap(layers.xray, w, h)
  self.postMessage({ id, plain, blueprint, xray, cutout: layers.cutout }, [plain, blueprint, xray])
}
