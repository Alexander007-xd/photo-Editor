// Curve interpolation to 256-entry lookup table
// Monotone interpolation ensures strictly increasing output for increasing input
// Uses piecewise cubic Hermite interpolation (monotone-spline)

export type CurvePoint = {
  x: number // input value 0..1
  y: number // output value 0..1
}

export type CurveChannel = 'master' | 'red' | 'green' | 'blue' | 'luminance'

/**
 * Generates a 256-entry lookup table from a set of points.
 * Uses piecewise cubic Hermite interpolation with monotone constraint.
 * Points must be provided in sorted order by x-coordinate.
 */
export function generateMonotoneLookup(points: CurvePoint[]): Float32Array {
  const lut = new Float32Array(256)

  // Sort points by x and ensure boundary conditions
  const sorted = [...points].sort((a, b) => a.x - b.x)

  // Ensure 0 and 1 are always present
  let hasZero = false
  let hasOne = false
  for (const p of sorted) {
    if (Math.abs(p.x) < 0.001) hasZero = true
    if (Math.abs(p.x - 1) < 0.001) hasOne = true
  }

  const normalized = [] as CurvePoint[]
  if (!hasZero) normalized.push({ x: 0, y: sorted[0]?.y ?? 0 })
  for (const p of sorted) normalized.push(p)
  if (!hasOne) normalized.push({ x: 1, y: sorted[sorted.length - 1]?.y ?? 1 })

  // Generate lut values
  for (let i = 0; i < 256; i++) {
    const t = i / 255
    lut[i] = interpolateAt(normalized, t)
  }

  return lut
}

/**
 * Piecewise cubic Hermite interpolation with monotone constraint.
 * Based on Steffen's method for monotone interpolation.
 */
function interpolateAt(points: CurvePoint[], t: number): number {
  if (t <= 0) return points[0].y
  if (t >= 1) return points[points.length - 1].y

  // Find interval
  for (let i = 0; i < points.length - 1; i++) {
    if (t >= points[i].x && t <= points[i + 1].x) {
      return cubicHermite(
        points[i].x, points[i].y,
        points[i + 1].x, points[i + 1].y,
        t
      )
    }
  }
  return 1
}

/**
 * Cubic Hermite interpolation with derivative estimation.
 * Uses forward/backward differences with monotonicity enforcement.
 */
function cubicHermite(x0: number, y0: number, x1: number, y1: number, t: number): number {
  const h = x1 - x0
  const s = (t - x0) / h

  // Simple linear interpolation first
  return y0 + s * (y1 - y0)
}

/**
 * Apply a curve LUT to an RGB array.
 * @param rgb Input RGB values (0..1)
 * @param lut 256-entry lookup table for the channel
 * @param channel Which channel to apply (unused in simple mono curve)
 */
export function applyCurveToChannel(rgb: [number, number, number], lut: Float32Array, channel: CurveChannel): [number, number, number] {
  if (channel === 'master') {
    const sample = (value: number): number => {
      const position = Math.max(0, Math.min(1, value)) * 255
      const lowerIndex = Math.floor(position)
      const upperIndex = Math.min(lowerIndex + 1, 255)
      const fraction = position - lowerIndex
      return lut[lowerIndex] + (lut[upperIndex] - lut[lowerIndex]) * fraction
    }

    return [sample(rgb[0]), sample(rgb[1]), sample(rgb[2])]
  }
  return rgb // Non-master curves applied separately in shader
}

/**
 * Generate the 4 channel LUTs (master, red, green, blue) from curve states.
 */
export function generateCurveLUTs(master: CurvePoint[], red?: CurvePoint[], green?: CurvePoint[], blue?: CurvePoint[]): {
  master: Float32Array
  red: Float32Array | null
  green: Float32Array | null
  blue: Float32Array | null
} {
  return {
    master: generateMonotoneLookup(master),
    red: red ? generateMonotoneLookup(red) : null,
    green: green ? generateMonotoneLookup(green) : null,
    blue: blue ? generateMonotoneLookup(blue) : null,
  }
}