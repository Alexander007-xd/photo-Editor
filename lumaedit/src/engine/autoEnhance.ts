import { BasicAdjustments } from '../types/edit'
import { defaults } from '../state/defaults'

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v))
}

function round2(v: number): number {
  return Math.round(v * 100) / 100
}

/**
 * Analyzes rendered RGBA pixel data to compute a balanced Auto Tone & White Balance baseline.
 * Pure function suitable for direct unit testing.
 */
export function computeAutoBasic(
  pixels: Uint8Array,
  width: number,
  height: number
): BasicAdjustments {
  const totalPixels = Math.min(Math.floor(pixels.length / 4), width * height)
  if (totalPixels <= 0) {
    return { ...defaults.basic }
  }

  const lumaHist = new Uint32Array(256)
  let sumR = 0
  let sumG = 0
  let sumB = 0
  let count = 0

  // Sample evenly if very large
  const step = Math.max(1, Math.floor(totalPixels / 16384))
  for (let i = 0; i < totalPixels; i += step) {
    const idx = i * 4
    const a = pixels[idx + 3]
    if (a < 16) continue
    const r = pixels[idx]
    const g = pixels[idx + 1]
    const b = pixels[idx + 2]
    const l = Math.min(255, Math.max(0, Math.round(0.2126 * r + 0.7152 * g + 0.0722 * b)))
    lumaHist[l]++
    sumR += r
    sumG += g
    sumB += b
    count++
  }

  if (count === 0) {
    return { ...defaults.basic }
  }

  const findPercentile = (p: number): number => {
    const target = count * p
    let acc = 0
    for (let i = 0; i < 256; i++) {
      acc += lumaHist[i]
      if (acc >= target) return i / 255
    }
    return 1
  }

  const p02 = findPercentile(0.02)
  const p50 = findPercentile(0.5)
  const p98 = findPercentile(0.98)

  // Target median luminance ~0.46 for balanced natural exposure
  const targetMid = 0.46
  const exposureShift = p50 > 0.02 ? Math.log2(targetMid / Math.max(0.08, p50)) * 0.65 : 0.4
  const exposure = round2(clamp(exposureShift, -1.5, 1.5))

  // Dynamic range spread -> contrast & blacks/whites recovery
  const spread = p98 - p02
  const contrast = Math.round(clamp((0.78 - spread) * 45, -20, 30))
  const highlights = p98 > 0.88 ? Math.round(clamp(-(p98 - 0.82) * 140, -45, 0)) : 0
  const shadows = p02 < 0.08 ? Math.round(clamp((0.12 - p02) * 180, 0, 35)) : 0
  const blacks = p02 > 0.08 ? Math.round(clamp(-(p02 - 0.06) * 120, -25, 0)) : 0
  const whites = p98 < 0.85 ? Math.round(clamp((0.9 - p98) * 110, 0, 25)) : 0

  // Gentle grey-world white balance nudge (dampened to avoid stripping intentional mood)
  const avgR = sumR / count
  const avgG = sumG / count
  const avgB = sumB / count
  const avgMax = Math.max(1, (avgR + avgG + avgB) / 3)
  const rbDiff = (avgB - avgR) / avgMax
  const gDiff = (avgG - (avgR + avgB) / 2) / avgMax

  const temperature = Math.round(clamp(rbDiff * 24, -18, 18))
  const tint = Math.round(clamp(gDiff * 18, -14, 14))

  return {
    ...defaults.basic,
    temperature,
    tint,
    exposure,
    contrast,
    highlights,
    shadows,
    whites,
    blacks,
    saturation: 4,
    vibrance: 14,
  }
}
