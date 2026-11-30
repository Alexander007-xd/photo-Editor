import { describe, it, expect } from 'vitest'
import { parseCube, applyLut, Lut3D } from '../src/engine/lut'
import { RGB } from '../src/engine/colorMath'
import fs from 'fs'
import path from 'path'

describe('lut.ts .cube parser and evaluator', () => {
  const identityCubeText = fs.readFileSync(
    path.resolve(__dirname, 'fixtures/identity.cube'),
    'utf-8'
  )

  describe('parseCube', () => {
    it('parses identity.cube correctly', () => {
      const lut = parseCube(identityCubeText)
      expect(lut.title).toBe('Identity')
      expect(lut.size).toBe(2)
      expect(lut.data.length).toBe(2 * 2 * 2 * 4) // RGBA data for 3D texture
    })

    it('rejects 1D LUT with clear error', () => {
      const oneDCube = `
TITLE "1D LUT"
LUT_1D_SIZE 2
0.0 0.0 0.0
1.0 1.0 1.0
`
      expect(() => parseCube(oneDCube)).toThrow(/1D/i)
    })

    it('rejects LUT size less than 2', () => {
      const invalidCube = `
LUT_3D_SIZE 1
0.0 0.0 0.0
`
      expect(() => parseCube(invalidCube)).toThrow(/size/i)
    })

    it('rejects LUT size greater than 65', () => {
      const invalidCube = `
LUT_3D_SIZE 66
`
      expect(() => parseCube(invalidCube)).toThrow(/size/i)
    })

    it('ignores comments and empty lines', () => {
      const cubeWithComments = `
# This is a comment
TITLE "Commented"

# Another comment
LUT_3D_SIZE 2
# Data begins
0.0 0.0 0.0
1.0 0.0 0.0
0.0 1.0 0.0
1.0 1.0 0.0
0.0 0.0 1.0
1.0 0.0 1.0
0.0 1.0 1.0
1.0 1.0 1.0
`
      const lut = parseCube(cubeWithComments)
      expect(lut.size).toBe(2)
      expect(lut.title).toBe('Commented')
    })
  })

  describe('applyLut', () => {
    const identityLut: Lut3D = parseCube(identityCubeText)

    it('identity.cube leaves RGB unchanged at 100% intensity', () => {
      const testColors: RGB[] = [
        [0.0, 0.0, 0.0],
        [1.0, 1.0, 1.0],
        [0.5, 0.5, 0.5],
        [0.2, 0.7, 0.4],
      ]

      for (const rgb of testColors) {
        const out = applyLut(rgb, identityLut, 100)
        expect(out[0]).toBeCloseTo(rgb[0], 2)
        expect(out[1]).toBeCloseTo(rgb[1], 2)
        expect(out[2]).toBeCloseTo(rgb[2], 2)
      }
    })

    it('intensity 0 leaves RGB unchanged regardless of LUT', () => {
      const tintLut: Lut3D = {
        title: 'RedTint',
        size: 2,
        // All red output
        data: new Float32Array(2 * 2 * 2 * 4).fill(0),
      }
      for (let i = 0; i < 8; i++) {
        tintLut.data[i * 4] = 1.0 // R=1
        tintLut.data[i * 4 + 3] = 1.0 // A=1
      }

      const original: RGB = [0.2, 0.6, 0.8]
      const out = applyLut(original, tintLut, 0)
      expect(out[0]).toBeCloseTo(0.2)
      expect(out[1]).toBeCloseTo(0.6)
      expect(out[2]).toBeCloseTo(0.8)
    })

    it('intensity mixes correctly between original and LUT', () => {
      // A LUT that maps everything to [1.0, 0.0, 0.0]
      const redLut: Lut3D = {
        title: 'Red',
        size: 2,
        data: new Float32Array(2 * 2 * 2 * 4),
      }
      for (let i = 0; i < 8; i++) {
        redLut.data[i * 4] = 1.0 // R=1
        redLut.data[i * 4 + 1] = 0.0 // G=0
        redLut.data[i * 4 + 2] = 0.0 // B=0
        redLut.data[i * 4 + 3] = 1.0 // A=1
      }

      const original: RGB = [0.0, 1.0, 0.0] // Green
      // At 50% intensity, result should be 50% green + 50% red => [0.5, 0.5, 0.0]
      const out = applyLut(original, redLut, 50)
      expect(out[0]).toBeCloseTo(0.5, 2)
      expect(out[1]).toBeCloseTo(0.5, 2)
      expect(out[2]).toBeCloseTo(0.0, 2)
    })
  })
})
