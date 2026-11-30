import { describe, it, expect } from 'vitest'
import {
  generateMonotoneLookup,
  applyCurveToChannel,
  CurvePoint,
} from '../src/engine/curves'

describe('curves', () => {
  describe('generateMonotoneLookup', () => {
    it('generates a 256-entry identity lookup (straight line)', () => {
      const points: CurvePoint[] = [
        { x: 0, y: 0 },
        { x: 1, y: 1 },
      ]
      const lut = generateMonotoneLookup(points)
      expect(lut.length).toBe(256)
      // Identity: LUT[i] should be close to i/255
      for (let i = 0; i < 256; i++) {
        const expected = i / 255
        expect(lut[i]).toBeCloseTo(expected, 2)
      }
    })

    it('increases brightness (S-curve)', () => {
      const points: CurvePoint[] = [
        { x: 0, y: 0 },
        { x: 0.5, y: 0.6 }, // Lift midtones
        { x: 1, y: 1 },
      ]
      const lut = generateMonotoneLookup(points)
      expect(lut[128]).toBeGreaterThan(0.5) // Midpoint should be > 0.5
    })

    it('decreases brightness (inverse S-curve)', () => {
      const points: CurvePoint[] = [
        { x: 0, y: 0 },
        { x: 0.5, y: 0.4 }, // Drop midtones
        { x: 1, y: 1 },
      ]
      const lut = generateMonotoneLookup(points)
      expect(lut[128]).toBeLessThan(0.5) // Midpoint should be < 0.5
    })

    it('handles more than 2 points', () => {
      const points: CurvePoint[] = [
        { x: 0, y: 0 },
        { x: 0.25, y: 0.3 },
        { x: 0.5, y: 0.5 },
        { x: 0.75, y: 0.7 },
        { x: 1, y: 1 },
      ]
      const lut = generateMonotoneLookup(points)
      expect(lut.length).toBe(256)
      expect(lut[64]).toBeGreaterThan(0.25)
      expect(lut[192]).toBeLessThan(0.75)
    })

    it('handles points at 0 and 1', () => {
      const points: CurvePoint[] = [
        { x: 0, y: 0.1 }, // Lift shadows
        { x: 1, y: 0.9 }, // Drop highlights
      ]
      const lut = generateMonotoneLookup(points)
      expect(lut[0]).toBeCloseTo(0.1, 2)
      expect(lut[255]).toBeCloseTo(0.9, 2)
    })

    it('monotone interpolation is strictly increasing for increasing points', () => {
      const points: CurvePoint[] = [
        { x: 0, y: 0 },
        { x: 0.3, y: 0.2 },
        { x: 0.5, y: 0.5 },
        { x: 0.7, y: 0.8 },
        { x: 1, y: 1 },
      ]
      const lut = generateMonotoneLookup(points)
      // Verify monotonically increasing
      for (let i = 0; i < 255; i++) {
        expect(lut[i + 1]).toBeGreaterThanOrEqual(lut[i])
      }
    })
  })

  describe('applyCurveToChannel', () => {
    it('applies curve to RGB values', () => {
      const points: CurvePoint[] = [
        { x: 0, y: 0 },
        { x: 1, y: 1 },
      ]
      const lut = generateMonotoneLookup(points)
      const rgb = [0.5, 0.5, 0.5]
      const result = applyCurveToChannel(rgb, lut, 'master')
      // Identity curve should return same values
      expect(result[0]).toBeCloseTo(0.5, 2)
      expect(result[1]).toBeCloseTo(0.5, 2)
      expect(result[2]).toBeCloseTo(0.5, 2)
    })

    it('linearly interpolates between lookup entries', () => {
      const lut = generateMonotoneLookup([
        { x: 0, y: 0 },
        { x: 1, y: 1 },
      ])
      const rgb: [number, number, number] = [0.201, 0.5, 0.803]

      const result = applyCurveToChannel(rgb, lut, 'master')
      expect(result[0]).toBeCloseTo(rgb[0], 5)
      expect(result[1]).toBeCloseTo(rgb[1], 5)
      expect(result[2]).toBeCloseTo(rgb[2], 5)
    })
  })
})