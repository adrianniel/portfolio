/*
 * The pixel work behind the X-ray rebuild, shared by the worker and the
 * main-thread fallback. Given the picture's pixels it returns three layers:
 *   plain      the fill colour in the picture's shape
 *   blueprint  the fill with the picture's structure (Sobel edges) drawn in
 *   xray       a negative: film in the page's ink with edges glowing in its cream
 */

export type Rgb = [number, number, number]
export type LayerPixels = { plain: Uint8ClampedArray; blueprint: Uint8ClampedArray; xray: Uint8ClampedArray; cutout: boolean }

export function computeLayers(
  data: Uint8ClampedArray,
  w: number,
  h: number,
  fill: Rgb,
  line: Rgb,
  film: Rgb,
  glow: Rgb,
): LayerPixels {
  const n = w * h
  const lum = new Float32Array(n)
  let cutout = false
  for (let i = 0, j = 0; i < n; i++, j += 4) {
    lum[i] = (0.299 * data[j] + 0.587 * data[j + 1] + 0.114 * data[j + 2]) / 255
    if (data[j + 3] < 250) cutout = true
  }

  const plain = new Uint8ClampedArray(n * 4)
  const blueprint = new Uint8ClampedArray(n * 4)
  const xray = new Uint8ClampedArray(n * 4)
  const [fr, fg, fb] = fill
  const lr = line[0] - fr
  const lg = line[1] - fg
  const lb = line[2] - fb
  const gr = glow[0] - film[0]
  const gg = glow[1] - film[1]
  const gb = glow[2] - film[2]

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = y * w + x
      const j = i * 4
      let e = 0
      if (x > 0 && y > 0 && x < w - 1 && y < h - 1) {
        const a = lum[i - w - 1]
        const b = lum[i - w]
        const c = lum[i - w + 1]
        const d = lum[i - 1]
        const f = lum[i + 1]
        const g = lum[i + w - 1]
        const k = lum[i + w]
        const m = lum[i + w + 1]
        const gx = c + 2 * f + m - a - 2 * d - g
        const gy = g + 2 * k + m - a - 2 * b - c
        // Alpha edges count too, so a cut-out gets its outline.
        const ax = (data[j + 7] - data[j - 1]) / 255
        const ay = (data[j + w * 4 + 3] - data[j - w * 4 + 3]) / 255
        const s = Math.sqrt(gx * gx + gy * gy) * (data[j + 3] / 255) + Math.sqrt(ax * ax + ay * ay) * 1.5
        e = s <= 0.12 ? 0 : s >= 0.62 ? 1 : (s - 0.12) / 0.5
      }
      const alpha = data[j + 3]
      const bl = e * 0.6
      let xv = (1 - lum[i]) * 0.32 + e * 0.95
      if (xv > 1) xv = 1

      plain[j] = fr
      plain[j + 1] = fg
      plain[j + 2] = fb
      plain[j + 3] = alpha
      blueprint[j] = fr + lr * bl
      blueprint[j + 1] = fg + lg * bl
      blueprint[j + 2] = fb + lb * bl
      blueprint[j + 3] = alpha
      xray[j] = film[0] + gr * xv
      xray[j + 1] = film[1] + gg * xv
      xray[j + 2] = film[2] + gb * xv
      xray[j + 3] = alpha
    }
  }
  return { plain, blueprint, xray, cutout }
}
