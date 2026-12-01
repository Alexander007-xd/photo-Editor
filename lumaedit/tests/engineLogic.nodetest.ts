import test from 'node:test'
import assert from 'node:assert/strict'
import { generateMonotoneLookup, evaluateCurve } from '../src/engine/curves'
import {
  computeFitRect,
  computeExportDimensions,
  resizeCropBox,
} from '../src/engine/geometry'
import { createBuiltinLuts } from '../src/engine/lutPresets'
import { parseCube } from '../src/engine/lut'
import { computeAutoBasic } from '../src/engine/autoEnhance'
import { defaults } from '../src/state/defaults'

test('Fritsch-Carlson curve produces smooth S-curve without overshoot', () => {
  const points = [
    { x: 0, y: 0 },
    { x: 0.25, y: 0.18 },
    { x: 0.75, y: 0.85 },
    { x: 1, y: 1 },
  ]
  const lut = generateMonotoneLookup(points)
  assert.equal(lut.length, 256)
  for (let i = 0; i < 255; i++) {
    assert.ok(lut[i + 1] >= lut[i], `Expected monotonic at index ${i}`)
  }
  const mid = evaluateCurve(points, 0.5)
  assert.ok(mid > 0.45 && mid < 0.6, `Expected smooth midpoint ~0.515, got ${mid}`)
})

test('computeFitRect preserves image aspect ratio inside landscape and portrait containers', () => {
  const rect = computeFitRect(1000, 800, 3000, 2000, defaults.crop, 1, 0, 0, 20)
  // Available is 960 x 760. 3:2 image fits width 960 -> height 640
  assert.equal(Math.round(rect.width), 960)
  assert.equal(Math.round(rect.height), 640)
  assert.equal(Math.round(rect.x), 20)
  assert.equal(Math.round(rect.y), 80)

  // Rotated 90 deg swaps aspect ratio to 2:3
  const rotCrop = { ...defaults.crop, rotate90: 90 as const }
  const rotRect = computeFitRect(1000, 800, 3000, 2000, rotCrop, 1, 0, 0, 20)
  assert.equal(Math.round(rotRect.height), 760)
  assert.equal(Math.round(rotRect.width), Math.round((760 * 2) / 3))
})

test('computeExportDimensions respects crop, rotate90, and maxLongEdge', () => {
  const cropped = { ...defaults.crop, width: 0.5, height: 0.5, rotate90: 90 as const }
  const full = computeExportDimensions(4000, 3000, cropped, null)
  assert.deepEqual(full, { width: 1500, height: 2000 })

  const resized = computeExportDimensions(4000, 3000, cropped, 1000)
  assert.deepEqual(resized, { width: 750, height: 1000 })
})

test('resizeCropBox enforces bounds and locked aspect ratio', () => {
  const locked = { ...defaults.crop, x: 0.1, y: 0.1, width: 0.5, height: 0.5, aspect: '1:1' as const }
  const updated = resizeCropBox(locked, 'se', 0.2, 0.05, 1000, 1000)
  assert.ok(updated.x + updated.width <= 1)
  assert.ok(updated.y + updated.height <= 1)
  assert.ok(Math.abs(updated.width - updated.height) < 1e-4)
})

test('all built-in 3D LUTs parse cleanly with parseCube', () => {
  const luts = createBuiltinLuts()
  assert.equal(luts.size, 6)
  for (const [id, content] of luts.entries()) {
    const parsed = parseCube(content)
    assert.equal(parsed.size, 17, `Expected 17^3 size for ${id}`)
    assert.equal(parsed.data.length, 17 * 17 * 17 * 4)
  }
})

test('computeAutoBasic brightens an underexposed dark frame', () => {
  const pixels = new Uint8Array(4 * 100)
  for (let i = 0; i < 100; i++) {
    pixels[i * 4] = 40
    pixels[i * 4 + 1] = 40
    pixels[i * 4 + 2] = 40
    pixels[i * 4 + 3] = 255
  }
  const auto = computeAutoBasic(pixels, 10, 10)
  assert.ok(auto.exposure > 0.5, `Expected positive exposure boost, got ${auto.exposure}`)
})
