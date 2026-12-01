// Curve interpolation to 256-entry lookup table
// Uses Fritsch-Carlson monotone piecewise cubic Hermite interpolation
// so S-curves are smooth without overshooting monotonic control points.

export type CurvePoint = {
  x: number // input value 0..1
  y: number // output value 0..1
}

export type CurveChannel = 'master' | 'red' | 'green' | 'blue' | 'luminance'

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v))
}

/**
 * Computes Fritsch-Carlson monotone cubic Hermite tangents for sorted points.
 */
function computeMonotoneTangents(points: CurvePoint[]): number[] {
  const n = points.length
  const tangents = new Array<number>(n).fill(0)
  if (n < 2) return tangents

  const slopes: number[] = []
  const dx: number[] = []
  for (let i = 0; i < n - 1; i++) {
    const h = Math.max(1e-6, points[i + 1].x - points[i].x)
    dx.push(h)
    slopes.push((points[i + 1].y - points[i].y) / h)
  }

  tangents[0] = slopes[0]
  tangents[n - 1] = slopes[n - 2]

  for (let i = 1; i < n - 1; i++) {
    const m0 = slopes[i - 1]
    const m1 = slopes[i]
    if (m0 * m1 <= 0) {
      tangents[i] = 0
    } else {
      const w1 = 2 * dx[i] + dx[i - 1]
      const w2 = dx[i] + 2 * dx[i - 1]
      tangents[i] = (w1 + w2) / (w1 / m0 + w2 / m1)
    }
  }

  // Enforce strict monotonicity (Fritsch-Carlson alpha/beta <= 3)
  for (let i = 0; i < n - 1; i++) {
    const m = slopes[i]
    if (Math.abs(m) < 1e-8) {
      tangents[i] = 0
      tangents[i + 1] = 0
      continue
    }
    const alpha = tangents[i] / m
    const beta = tangents[i + 1] / m
    const distSq = alpha * alpha + beta * beta
    if (distSq > 9) {
      const tau = 3 / Math.sqrt(distSq)
      tangents[i] = tau * alpha * m
      tangents[i + 1] = tau * beta * m
    }
  }

  return tangents
}

function normalizePoints(points: CurvePoint[]): CurvePoint[] {
  const sorted = [...points]
    .map((p) => ({ x: clamp01(p.x), y: clamp01(p.y) }))
    .sort((a, b) => a.x - b.x)

  // Deduplicate points with virtually identical x (keep latest)
  const deduped: CurvePoint[] = []
  for (const p of sorted) {
    if (deduped.length > 0 && Math.abs(p.x - deduped[deduped.length - 1].x) < 1e-4) {
      deduped[deduped.length - 1] = p
    } else {
      deduped.push(p)
    }
  }

  const normalized: CurvePoint[] = []
  if (deduped.length === 0) {
    return [
      { x: 0, y: 0 },
      { x: 1, y: 1 },
    ]
  }
  if (deduped[0].x > 0.001) {
    normalized.push({ x: 0, y: deduped[0].y })
  }
  for (const p of deduped) {
    normalized.push(p)
  }
  if (normalized[normalized.length - 1].x < 0.999) {
    normalized.push({ x: 1, y: normalized[normalized.length - 1].y })
  }
  return normalized
}

export function evaluateCurve(points: CurvePoint[], x: number): number {
  const normalized = normalizePoints(points)
  const tangents = computeMonotoneTangents(normalized)
  return evaluateNormalizedCurve(normalized, tangents, x)
}

function evaluateNormalizedCurve(
  normalized: CurvePoint[],
  tangents: number[],
  t: number
): number {
  if (t <= normalized[0].x) return normalized[0].y
  if (t >= normalized[normalized.length - 1].x) {
    return normalized[normalized.length - 1].y
  }

  for (let i = 0; i < normalized.length - 1; i++) {
    const p0 = normalized[i]
    const p1 = normalized[i + 1]
    if (t >= p0.x && t <= p1.x) {
      const h = Math.max(1e-6, p1.x - p0.x)
      const s = (t - p0.x) / h
      const s2 = s * s
      const s3 = s2 * s

      const h00 = 2 * s3 - 3 * s2 + 1
      const h10 = s3 - 2 * s2 + s
      const h01 = -2 * s3 + 3 * s2
      const h11 = s3 - s2

      const val =
        h00 * p0.y +
        h10 * h * tangents[i] +
        h01 * p1.y +
        h11 * h * tangents[i + 1]
      return clamp01(val)
    }
  }

  return 1
}

/**
 * Generates a 256-entry lookup table from a set of points.
 * Uses Fritsch-Carlson monotone piecewise cubic Hermite interpolation.
 */
export function generateMonotoneLookup(points: CurvePoint[]): Float32Array {
  const lut = new Float32Array(256)
  const normalized = normalizePoints(points)
  const tangents = computeMonotoneTangents(normalized)

  for (let i = 0; i < 256; i++) {
    const t = i / 255
    lut[i] = evaluateNormalizedCurve(normalized, tangents, t)
  }

  return lut
}

/**
 * Apply a curve LUT to an RGB array.
 */
export function applyCurveToChannel(
  rgb: [number, number, number],
  lut: Float32Array,
  channel: CurveChannel
): [number, number, number] {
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
  return rgb
}

/**
 * Generate the 4 channel LUTs (master, red, green, blue) from curve states.
 */
export function generateCurveLUTs(
  master: CurvePoint[],
  red?: CurvePoint[],
  green?: CurvePoint[],
  blue?: CurvePoint[]
): {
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