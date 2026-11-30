import { RGB } from './colorMath'

export type Lut3D = {
  title: string
  size: number
  data: Float32Array // size * size * size * 4 (RGBA)
}

export function parseCube(content: string): Lut3D {
  const lines = content.split('\n')
  let title = 'Untitled'
  let size = 0
  const dataPoints: number[] = []

  for (const rawLine of lines) {
    const line = rawLine.trim()
    if (!line || line.startsWith('#')) continue

    if (line.toUpperCase().startsWith('TITLE')) {
      const match = line.match(/TITLE\s+"?([^"]+)"?/i)
      if (match) title = match[1]
      continue
    }

    if (line.toUpperCase().startsWith('LUT_1D_SIZE')) {
      throw new Error('1D LUTs are not supported. Use 3D LUT (.cube with LUT_3D_SIZE).')
    }

    if (line.toUpperCase().startsWith('LUT_3D_SIZE')) {
      const parts = line.split(/\s+/)
      size = parseInt(parts[1], 10)
      if (isNaN(size) || size < 2 || size > 65) {
        throw new Error(`Invalid LUT 3D size: ${parts[1]}. Must be between 2 and 65.`)
      }
      continue
    }

    // Data line: R G B
    const parts = line.split(/\s+/)
    if (parts.length >= 3) {
      const r = parseFloat(parts[0])
      const g = parseFloat(parts[1])
      const b = parseFloat(parts[2])
      if (!isNaN(r) && !isNaN(g) && !isNaN(b)) {
        dataPoints.push(r, g, b, 1.0)
      }
    }
  }

  if (size === 0) {
    throw new Error('Missing LUT_3D_SIZE in .cube file.')
  }

  const expectedPoints = size * size * size
  if (dataPoints.length / 4 !== expectedPoints) {
    throw new Error(
      `Expected ${expectedPoints} data points for size ${size}, got ${dataPoints.length / 4}`
    )
  }

  return {
    title,
    size,
    data: new Float32Array(dataPoints),
  }
}

export function applyLut(rgb: RGB, lut: Lut3D, intensity: number): RGB {
  if (intensity === 0) return rgb

  const [r, g, b] = rgb
  const size = lut.size
  const maxIdx = size - 1

  const fx = Math.max(0, Math.min(1, r)) * maxIdx
  const fy = Math.max(0, Math.min(1, g)) * maxIdx
  const fz = Math.max(0, Math.min(1, b)) * maxIdx

  const x0 = Math.floor(fx)
  const y0 = Math.floor(fy)
  const z0 = Math.floor(fz)

  const x1 = Math.min(x0 + 1, maxIdx)
  const y1 = Math.min(y0 + 1, maxIdx)
  const z1 = Math.min(z0 + 1, maxIdx)

  const xd = fx - x0
  const yd = fy - y0
  const zd = fz - z0

  const getSample = (x: number, y: number, z: number): RGB => {
    const idx = (z * size * size + y * size + x) * 4
    return [lut.data[idx], lut.data[idx + 1], lut.data[idx + 2]]
  }

  const c000 = getSample(x0, y0, z0)
  const c100 = getSample(x1, y0, z0)
  const c010 = getSample(x0, y1, z0)
  const c110 = getSample(x1, y1, z0)
  const c001 = getSample(x0, y0, z1)
  const c101 = getSample(x1, y0, z1)
  const c011 = getSample(x0, y1, z1)
  const c111 = getSample(x1, y1, z1)

  const lerp = (a: number, b: number, t: number) => a * (1 - t) + b * t
  const lerpVec = (v0: RGB, v1: RGB, t: number): RGB => [
    lerp(v0[0], v1[0], t),
    lerp(v0[1], v1[1], t),
    lerp(v0[2], v1[2], t),
  ]

  const c00 = lerpVec(c000, c100, xd)
  const c01 = lerpVec(c001, c101, xd)
  const c10 = lerpVec(c010, c110, xd)
  const c11 = lerpVec(c011, c111, xd)

  const c0 = lerpVec(c00, c10, yd)
  const c1 = lerpVec(c01, c11, yd)

  const lutResult = lerpVec(c0, c1, zd)

  const factor = intensity / 100
  return [
    r * (1 - factor) + lutResult[0] * factor,
    g * (1 - factor) + lutResult[1] * factor,
    b * (1 - factor) + lutResult[2] * factor,
  ]
}
