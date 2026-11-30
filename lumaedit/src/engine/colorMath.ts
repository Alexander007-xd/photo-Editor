// Pure TypeScript colour math for GPU shader stages 2-6
// Each function here MUST be mirrored exactly in GLSL (main.frag.glsl)
// No GPU calls - pure math only.

export type RGB = [number, number, number]

// sRGB <-> Linear conversions (standard sRGB transfer function)
export function srgbToLinear(c: number): number {
  if (c <= 0) return 0
  if (c >= 1) return 1
  if (c <= 0.04045) return c / 12.92
  return Math.pow((c + 0.055) / 1.055, 2.4)
}

export function linearToSrgb(c: number): number {
  if (c <= 0) return 0
  if (c >= 1) return 1
  if (c <= 0.0031308) return 12.92 * c
  return 1.055 * Math.pow(c, 1 / 2.4) - 0.055
}

export function srgbToLinearVec(rgb: RGB): RGB {
  return [srgbToLinear(rgb[0]), srgbToLinear(rgb[1]), srgbToLinear(rgb[2])]
}

export function linearToSrgbVec(rgb: RGB): RGB {
  return [linearToSrgb(rgb[0]), linearToSrgb(rgb[1]), linearToSrgb(rgb[2])]
}

// Stage 2: White Balance (temperature & tint)
// temperature: -100..100, tint: -100..100
// temp > 0 => warmer (more red, less blue)
// temp < 0 => cooler (more blue, less red)
// tint > 0 => magenta (more red+blue, less green)
// tint < 0 => green (more green, less red+blue)
export function applyWhiteBalance(rgb: RGB, temperature: number, tint: number): RGB {
  if (temperature === 0 && tint === 0) return rgb

  const tempGain = Math.exp(temperature * 0.034657)
  const tintGain = Math.exp(tint * 0.034657)

  let [r, g, b] = rgb

  // Temperature: red and blue gain in opposite directions
  r *= tempGain
  b /= tempGain

  // Tint: green in opposite direction to red+blue
  const magentaGain = tintGain
  r *= magentaGain
  b *= magentaGain
  g /= tintGain

  return [r, g, b]
}

// Stage 3: Exposure (EV: -5..5)
// Multiply linear RGB by 2^EV
export function applyExposure(rgb: RGB, ev: number): RGB {
  if (ev === 0) return rgb
  const factor = Math.pow(2, ev)
  return [rgb[0] * factor, rgb[1] * factor, rgb[2] * factor]
}

// Stage 4: Contrast, Highlights, Shadows, Whites, Blacks
// Contrast: power curve around mid-grey (0.18 linear)
// Tone regions use luminance-based masks:
// Y = 0.2126*R + 0.7152*G + 0.0722*B
export function luminance(rgb: RGB): number {
  return 0.2126 * rgb[0] + 0.7152 * rgb[1] + 0.0722 * rgb[2]
}

export function applyContrast(rgb: RGB, contrast: number): RGB {
  if (contrast === 0) return rgb
  const factor = Math.pow(2, contrast / 100)
  const mid = 0.18 // mid-grey in linear
  return [
    mid + (rgb[0] - mid) * factor,
    mid + (rgb[1] - mid) * factor,
    mid + (rgb[2] - mid) * factor,
  ]
}

// Tone region masks (smoothstep)
function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)))
  return t * t * (3 - 2 * t)
}

function toneMask(y: number, region: 'blacks' | 'shadows' | 'highlights' | 'whites'): number {
  switch (region) {
    case 'blacks':
      return 1 - smoothstep(0.05, 0.25, y)
    case 'shadows':
      return smoothstep(0.05, 0.25, y) * (1 - smoothstep(0.4, 0.6, y))
    case 'highlights':
      return smoothstep(0.4, 0.6, y) * (1 - smoothstep(0.75, 0.95, y))
    case 'whites':
      return smoothstep(0.75, 0.95, y)
    default:
      return 0
  }
}

export function applyToneAdjustments(
  rgb: RGB,
  contrast: number,
  highlights: number,
  shadows: number,
  whites: number,
  blacks: number,
): RGB {
  let [r, g, b] = rgb
  const y = luminance([r, g, b])

  // Contrast first
  if (contrast !== 0) {
    const [cr, cg, cb] = applyContrast([r, g, b], contrast)
    r = cr; g = cg; b = cb
  }

  // Then each tone region (additive blending)
  if (blacks !== 0) {
    const mask = toneMask(y, 'blacks')
    const factor = 1 + (blacks / 100) * mask
    r *= factor; g *= factor; b *= factor
  }
  if (shadows !== 0) {
    const mask = toneMask(y, 'shadows')
    const factor = 1 + (shadows / 100) * mask
    r *= factor; g *= factor; b *= factor
  }
  if (highlights !== 0) {
    const mask = toneMask(y, 'highlights')
    const factor = 1 + (highlights / 100) * mask
    r *= factor; g *= factor; b *= factor
  }
  if (whites !== 0) {
    const mask = toneMask(y, 'whites')
    const factor = 1 + (whites / 100) * mask
    r *= factor; g *= factor; b *= factor
  }

  return [r, g, b]
}

// Stage 5: Vibrance & Saturation
// Saturation: scale distance from luminance Y uniformly
// Vibrance: protect already-saturated pixels, boost less-saturated ones
export function applyVibranceSaturation(rgb: RGB, vibrance: number, saturation: number): RGB {
  if (vibrance === 0 && saturation === 0) return rgb

  const y = luminance(rgb)
  let [r, g, b] = rgb

  if (saturation !== 0) {
    const factor = 1 + saturation / 100
    r = y + (r - y) * factor
    g = y + (g - y) * factor
    b = y + (b - y) * factor
  }

  if (vibrance !== 0) {
    const sat = Math.max(Math.abs(r - y), Math.abs(g - y), Math.abs(b - y))
    const boost = vibrance / 100 * (1 - sat)
    if (boost !== 0) {
      r = y + (r - y) * (1 + boost)
      g = y + (g - y) * (1 + boost)
      b = y + (b - y) * (1 + boost)
    }
  }

  return [r, g, b]
}

// Stage 6: HSL
// HSL: Hue (0-360), Saturation (0-100), Lightness (0-100)
// Works in linear RGB space
export type HslState = {
  red: { hue: number; sat: number; lum: number }
  orange: { hue: number; sat: number; lum: number }
  yellow: { hue: number; sat: number; lum: number }
  green: { hue: number; sat: number; lum: number }
  aqua: { hue: number; sat: number; lum: number }
  blue: { hue: number; sat: number; lum: number }
  purple: { hue: number; sat: number; lum: number }
  magenta: { hue: number; sat: number; lum: number }
}

export function applyHsl(rgb: RGB, hsl: HslState): RGB {
  // Check if any band has non-zero values
  const hasChanges =
    hsl.red.hue !== 0 || hsl.red.sat !== 0 || hsl.red.lum !== 0 ||
    hsl.orange.hue !== 0 || hsl.orange.sat !== 0 || hsl.orange.lum !== 0 ||
    hsl.yellow.hue !== 0 || hsl.yellow.sat !== 0 || hsl.yellow.lum !== 0 ||
    hsl.green.hue !== 0 || hsl.green.sat !== 0 || hsl.green.lum !== 0 ||
    hsl.aqua.hue !== 0 || hsl.aqua.sat !== 0 || hsl.aqua.lum !== 0 ||
    hsl.blue.hue !== 0 || hsl.blue.sat !== 0 || hsl.blue.lum !== 0 ||
    hsl.purple.hue !== 0 || hsl.purple.sat !== 0 || hsl.purple.lum !== 0 ||
    hsl.magenta.hue !== 0 || hsl.magenta.sat !== 0 || hsl.magenta.lum !== 0

  if (!hasChanges) return rgb

  // Convert linear RGB to HSL
  const [h, s, l] = rgbToHsl(rgb)

  // Apply each band's adjustments
  let newH = h
  let newS = s
  let newL = l

  // Band definitions: each band has a center hue and range
  const bands = [
    { name: 'red', center: 0, range: 60, state: hsl.red },
    { name: 'orange', center: 30, range: 60, state: hsl.orange },
    { name: 'yellow', center: 60, range: 60, state: hsl.yellow },
    { name: 'green', center: 120, range: 60, state: hsl.green },
    { name: 'aqua', center: 180, range: 60, state: hsl.aqua },
    { name: 'blue', center: 240, range: 60, state: hsl.blue },
    { name: 'purple', center: 270, range: 60, state: hsl.purple },
    { name: 'magenta', center: 300, range: 60, state: hsl.magenta },
  ]

  for (const band of bands) {
    const diff = Math.abs(((newH * 360 - band.center + 180) % 360) - 180)
    const inRange = diff <= band.range / 2
    const weight = inRange ? Math.cos(diff / band.range * Math.PI / 2) : 0
    if (weight > 0) {
      // Apply saturation
      newS = s * (1 - weight) + Math.min(1, s + band.state.sat / 100) * weight
      // Apply lightness
      newL = l * (1 - weight) + Math.min(1, l + band.state.lum / 100) * weight
      // Apply hue shift
      const hueShift = band.state.hue / 360
      newH = (newH + hueShift * weight) % 1
    }
  }

  // Convert back to RGB
  return hslToRgb(newH, newS, newL)
}

function rgbToHsl(rgb: RGB): [number, number, number] {
  const r = rgb[0]
  const g = rgb[1]
  const b = rgb[2]

  const max = Math.max(r, g, b)
  const min = Math.min(r, g, b)
  const delta = max - min

  let h = 0
  if (delta !== 0) {
    if (max === r) h = ((g - b) / delta) % 6
    else if (max === g) h = (b - r) / delta + 2
    else h = (r - g) / delta + 4
    h = (h / 6) % 1
  }

  const l = (max + min) / 2
  const s = delta === 0 ? 0 : delta / (1 - Math.abs(2 * l - 1))

  return [h, s, l]
}

function hslToRgb(h: number, s: number, l: number): RGB {
  const c = (1 - Math.abs(2 * l - 1)) * s
  const x = c * (1 - Math.abs((h * 6) % 2 - 1))
  const m = l - c / 2

  let r = 0, g = 0, b = 0

  if (h * 6 < 1) { r = c; g = x; }
  else if (h * 6 < 2) { r = x; g = c; }
  else if (h * 6 < 3) { g = c; b = x; }
  else if (h * 6 < 4) { g = x; b = c; }
  else if (h * 6 < 5) { r = x; b = c; }
  else { r = c; b = x; }

  return [r + m, g + m, b + m]
}

// Stage 8: Grading (3-way color wheels)
// Each wheel has hue (0-360), saturation (0-100), luminance (-100..100)
// blending (0-100): how wide each range is
// balance (-100..100): shifts the shadow/midtone/highlight boundaries
export type GradeWheel = { hue: number; sat: number; lum: number }

export type GradingState = {
  shadows: GradeWheel
  midtones: GradeWheel
  highlights: GradeWheel
  blending: number // 0..100, default 50
  balance: number // -100..100, default 0
}

export function applyGrading(rgb: RGB, grading: GradingState): RGB {
  // Check if any wheel has non-zero values
  const hasChanges =
    grading.shadows.hue !== 0 || grading.shadows.sat !== 0 || grading.shadows.lum !== 0 ||
    grading.midtones.hue !== 0 || grading.midtones.sat !== 0 || grading.midtones.lum !== 0 ||
    grading.highlights.hue !== 0 || grading.highlights.sat !== 0 || grading.highlights.lum !== 0

  if (!hasChanges) return rgb

  const [r, g, b] = rgb
  const y = luminance([r, g, b])

  // Compute range boundaries based on blending and balance
  // blending: 0 = narrow (hard), 100 = wide (soft)
  // balance: shifts shadows toward midtones or highlights
  const blend = grading.blending / 100
  const bal = grading.balance / 100

  // Shadow range: luminance 0 to 0.3 + balance
  const shadowMax = 0.3 + bal * 0.3
  // Highlight range: luminance 0.7 + balance to 1.0
  const highlightMin = 0.7 + bal * 0.3

  // Smoothstep for soft transitions
  const shadowWeight = blend > 0 ? (1 - smoothstep(0, shadowMax, y)) : (y < shadowMax ? 1 : 0)
  const highlightWeight = blend > 0 ? smoothstep(highlightMin, 1, y) : (y > highlightMin ? 1 : 0)
  // Midtones are what's left
  const midtoneWeight = Math.max(0, 1 - shadowWeight - highlightWeight)

  let outR = r
  let outG = g
  let outB = b

  // Apply shadows wheel
  if (shadowWeight > 0 && (grading.shadows.hue !== 0 || grading.shadows.sat !== 0 || grading.shadows.lum !== 0)) {
    const [sr, sg, sb] = applyWheel(rgb, grading.shadows, y)
    outR = outR * (1 - shadowWeight) + sr * shadowWeight
    outG = outG * (1 - shadowWeight) + sg * shadowWeight
    outB = outB * (1 - shadowWeight) + sb * shadowWeight
  }

  // Apply midtones wheel
  if (midtoneWeight > 0 && (grading.midtones.hue !== 0 || grading.midtones.sat !== 0 || grading.midtones.lum !== 0)) {
    const [mr, mg, mb] = applyWheel(rgb, grading.midtones, y)
    outR = outR * (1 - midtoneWeight) + mr * midtoneWeight
    outG = outG * (1 - midtoneWeight) + mg * midtoneWeight
    outB = outB * (1 - midtoneWeight) + mb * midtoneWeight
  }

  // Apply highlights wheel
  if (highlightWeight > 0 && (grading.highlights.hue !== 0 || grading.highlights.sat !== 0 || grading.highlights.lum !== 0)) {
    const [hr, hg, hb] = applyWheel(rgb, grading.highlights, y)
    outR = outR * (1 - highlightWeight) + hr * highlightWeight
    outG = outG * (1 - highlightWeight) + hg * highlightWeight
    outB = outB * (1 - highlightWeight) + hb * highlightWeight
  }

  return [outR, outG, outB]
}

function applyWheel(rgb: RGB, wheel: GradeWheel, _y: number): RGB {
  const [r, g, b] = rgb

  // Convert wheel hue/sat to a tint color using full saturation
  const hue = wheel.hue / 360
  const sat = wheel.sat / 100
  // Use a neutral luminance (0.5) for the tint base
  const [tR, tG, tB] = hslToRgb(hue, 1, 0.5)

  // Blend original pixel toward the tint based on wheel saturation
  const outR = r * (1 - sat) + tR * sat
  const outG = g * (1 - sat) + tG * sat
  const outB = b * (1 - sat) + tB * sat

  // Apply luminance adjustment (can be positive or negative)
  const lumAdj = wheel.lum / 100
  return [outR + lumAdj, outG + lumAdj, outB + lumAdj]
}

// Full pipeline for stages 2-6 (after sRGB->Linear, before Linear->sRGB)
export interface BasicPipelineAdjustments {
  temperature: number
  tint: number
  exposure: number
  contrast: number
  highlights: number
  shadows: number
  whites: number
  blacks: number
  saturation: number
  vibrance: number
}

export function applyBasicPipeline(rgb: RGB, adj: BasicPipelineAdjustments): RGB {
  let [r, g, b] = rgb

  // Stage 2: White Balance
  ;[r, g, b] = applyWhiteBalance([r, g, b], adj.temperature, adj.tint)

  // Stage 3: Exposure
  ;[r, g, b] = applyExposure([r, g, b], adj.exposure)

  // Stage 4: Contrast & Tone Regions
  ;[r, g, b] = applyToneAdjustments(
    [r, g, b],
    adj.contrast,
    adj.highlights,
    adj.shadows,
    adj.whites,
    adj.blacks,
  )

  // Stage 5: Vibrance & Saturation
  ;[r, g, b] = applyVibranceSaturation([r, g, b], adj.vibrance, adj.saturation)

  return [r, g, b]
}

// Stage 10: Vignette
export function applyVignette(
  rgb: RGB,
  uv: [number, number],
  amount: number,
  midpoint: number
): RGB {
  if (amount === 0) return rgb

  const dx = uv[0] - 0.5
  const dy = uv[1] - 0.5
  const dist = Math.sqrt(dx * dx + dy * dy) * Math.SQRT2

  const mid = (midpoint / 100) * 0.75 + 0.1
  const val = smoothstep(mid, mid + 0.5, dist)
  const factor = 1 - (amount / 100) * val

  return [
    Math.max(0, Math.min(1, rgb[0] * factor)),
    Math.max(0, Math.min(1, rgb[1] * factor)),
    Math.max(0, Math.min(1, rgb[2] * factor)),
  ]
}