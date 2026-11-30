export interface HistogramData {
  r: Uint32Array
  g: Uint32Array
  b: Uint32Array
  l: Uint32Array
  max: number
}

export function computeHistogram(
  pixels: Uint8Array | Uint8ClampedArray,
  width: number,
  height: number
): HistogramData {
  const r = new Uint32Array(256)
  const g = new Uint32Array(256)
  const b = new Uint32Array(256)
  const l = new Uint32Array(256)
  let max = 0

  const totalPixels = width * height
  const pixelCount = Math.min(totalPixels, Math.floor(pixels.length / 4))

  for (let i = 0; i < pixelCount; i++) {
    const offset = i * 4
    const red = pixels[offset]
    const green = pixels[offset + 1]
    const blue = pixels[offset + 2]
    // Rec. 709 luminance: 0.2126 R + 0.7152 G + 0.0722 B
    const lum = Math.round(0.2126 * red + 0.7152 * green + 0.0722 * blue)
    const clampedLum = Math.max(0, Math.min(255, lum))

    r[red]++
    g[green]++
    b[blue]++
    l[clampedLum]++
  }

  for (let i = 0; i < 256; i++) {
    if (r[i] > max) max = r[i]
    if (g[i] > max) max = g[i]
    if (b[i] > max) max = b[i]
    if (l[i] > max) max = l[i]
  }

  return { r, g, b, l, max }
}
