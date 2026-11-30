import { describe, it, expect } from 'vitest'
import {
  srgbToLinear,
  linearToSrgb,
  applyWhiteBalance,
  applyExposure,
  applyToneAdjustments,
  applyVibranceSaturation,
  applyBasicPipeline,
  applyHsl,
  applyGrading,
  applyVignette,
  HslState,
  GradingState,
  RGB,
} from '../src/engine/colorMath'
import { BasicAdjustments } from '../src/types/edit'
import { defaults } from '../src/state/defaults'

describe('colorMath', () => {
  describe('sRGB / Linear conversions', () => {
    it('roundtrips 0.0, 0.5, 1.0 correctly', () => {
      const values = [0.0, 0.18, 0.5, 1.0]
      for (const v of values) {
        const linear = srgbToLinear(v)
        const srgb = linearToSrgb(linear)
        expect(srgb).toBeCloseTo(v, 4)
      }
    })

    it('0 maps to 0 and 1 maps to 1', () => {
      expect(srgbToLinear(0)).toBe(0)
      expect(srgbToLinear(1)).toBe(1)
      expect(linearToSrgb(0)).toBe(0)
      expect(linearToSrgb(1)).toBe(1)
    })
  })

  describe('Stage 2: White Balance', () => {
    it('defaults (0, 0) leave RGB unchanged', () => {
      const rgb: RGB = [0.5, 0.5, 0.5]
      const out = applyWhiteBalance(rgb, 0, 0)
      expect(out[0]).toBeCloseTo(0.5)
      expect(out[1]).toBeCloseTo(0.5)
      expect(out[2]).toBeCloseTo(0.5)
    })

    it('positive temperature warms (red increases, blue decreases)', () => {
      const rgb: RGB = [0.5, 0.5, 0.5]
      const out = applyWhiteBalance(rgb, 50, 0)
      expect(out[0]).toBeGreaterThan(0.5)
      expect(out[2]).toBeLessThan(0.5)
    })

    it('negative temperature cools (blue increases, red decreases)', () => {
      const rgb: RGB = [0.5, 0.5, 0.5]
      const out = applyWhiteBalance(rgb, -50, 0)
      expect(out[0]).toBeLessThan(0.5)
      expect(out[2]).toBeGreaterThan(0.5)
    })

    it('tint shifts green / magenta', () => {
      const rgb: RGB = [0.5, 0.5, 0.5]
      // Positive tint = magenta (boost red+blue, reduce green)
      const magenta = applyWhiteBalance(rgb, 0, 50)
      expect(magenta[1]).toBeLessThan(0.5)

      // Negative tint = green (boost green, reduce magenta)
      const green = applyWhiteBalance(rgb, 0, -50)
      expect(green[1]).toBeGreaterThan(0.5)
    })
  })

  describe('Stage 3: Exposure', () => {
    it('0 EV leaves RGB unchanged', () => {
      const rgb: RGB = [0.2, 0.4, 0.6]
      const out = applyExposure(rgb, 0)
      expect(out[0]).toBeCloseTo(0.2)
      expect(out[1]).toBeCloseTo(0.4)
      expect(out[2]).toBeCloseTo(0.6)
    })

    it('+1 EV doubles values in linear space', () => {
      const rgb: RGB = [0.25, 0.3, 0.4]
      const out = applyExposure(rgb, 1)
      expect(out[0]).toBeCloseTo(0.5)
      expect(out[1]).toBeCloseTo(0.6)
      expect(out[2]).toBeCloseTo(0.8)
    })

    it('-1 EV halves values in linear space', () => {
      const rgb: RGB = [0.5, 0.6, 0.8]
      const out = applyExposure(rgb, -1)
      expect(out[0]).toBeCloseTo(0.25)
      expect(out[1]).toBeCloseTo(0.3)
      expect(out[2]).toBeCloseTo(0.4)
    })
  })

  describe('Stage 4: Contrast & Tone Regions', () => {
    it('defaults leave RGB unchanged', () => {
      const rgb: RGB = [0.2, 0.5, 0.8]
      const out = applyToneAdjustments(rgb, 0, 0, 0, 0, 0)
      expect(out[0]).toBeCloseTo(0.2)
      expect(out[1]).toBeCloseTo(0.5)
      expect(out[2]).toBeCloseTo(0.8)
    })

    it('positive contrast expands distance from mid-point', () => {
      const dark: RGB = [0.1, 0.1, 0.1]
      const bright: RGB = [0.8, 0.8, 0.8]
      const darkOut = applyToneAdjustments(dark, 50, 0, 0, 0, 0)
      const brightOut = applyToneAdjustments(bright, 50, 0, 0, 0, 0)
      expect(darkOut[0]).toBeLessThan(0.1)
      expect(brightOut[0]).toBeGreaterThan(0.8)
    })

    it('shadows adjust low luminance values more than highlights', () => {
      const dark: RGB = [0.1, 0.1, 0.1]
      const bright: RGB = [0.9, 0.9, 0.9]
      const darkOut = applyToneAdjustments(dark, 0, 0, 50, 0, 0)
      const brightOut = applyToneAdjustments(bright, 0, 0, 50, 0, 0)
      const darkDelta = darkOut[0] - dark[0]
      const brightDelta = brightOut[0] - bright[0]
      expect(darkDelta).toBeGreaterThan(brightDelta)
    })
  })

  describe('Stage 5: Vibrance & Saturation', () => {
    it('defaults leave RGB unchanged', () => {
      const rgb: RGB = [0.8, 0.3, 0.2]
      const out = applyVibranceSaturation(rgb, 0, 0)
      expect(out[0]).toBeCloseTo(0.8)
      expect(out[1]).toBeCloseTo(0.3)
      expect(out[2]).toBeCloseTo(0.2)
    })

    it('-100 saturation gives grayscale (R=G=B)', () => {
      const rgb: RGB = [0.8, 0.2, 0.4]
      const out = applyVibranceSaturation(rgb, 0, -100)
      expect(out[0]).toBeCloseTo(out[1], 4)
      expect(out[1]).toBeCloseTo(out[2], 4)
    })

    it('+50 saturation increases difference from luminance', () => {
      const rgb: RGB = [0.8, 0.2, 0.2]
      const out = applyVibranceSaturation(rgb, 50, 0)
      expect(out[0]).toBeGreaterThan(0.8)
      expect(out[1]).toBeLessThan(0.2)
    })
  })

  describe('applyBasicPipeline (Stages 2-5 integrated)', () => {
    it('at defaults (all zero), output matches input exactly', () => {
      const rgb: RGB = [0.35, 0.52, 0.71]
      const out = applyBasicPipeline(rgb, defaults.basic)
      expect(out[0]).toBeCloseTo(0.35, 4)
      expect(out[1]).toBeCloseTo(0.52, 4)
      expect(out[2]).toBeCloseTo(0.71, 4)
    })
  })

  describe('Stage 6: HSL', () => {
    it('defaults (all zero) leave RGB unchanged', () => {
      const rgb: RGB = [0.5, 0.3, 0.2]
      const hslState = {
        red: { hue: 0, sat: 0, lum: 0 },
        orange: { hue: 0, sat: 0, lum: 0 },
        yellow: { hue: 0, sat: 0, lum: 0 },
        green: { hue: 0, sat: 0, lum: 0 },
        aqua: { hue: 0, sat: 0, lum: 0 },
        blue: { hue: 0, sat: 0, lum: 0 },
        purple: { hue: 0, sat: 0, lum: 0 },
        magenta: { hue: 0, sat: 0, lum: 0 },
      }
      const out = applyHsl(rgb, hslState)
      expect(out[0]).toBeCloseTo(0.5)
      expect(out[1]).toBeCloseTo(0.3)
      expect(out[2]).toBeCloseTo(0.2)
    })

    it('blue saturation only affects blues', () => {
      const rgb: RGB = [0.1, 0.2, 0.8] // Mostly blue
      const hslState = {
        red: { hue: 0, sat: 0, lum: 0 },
        orange: { hue: 0, sat: 0, lum: 0 },
        yellow: { hue: 0, sat: 0, lum: 0 },
        green: { hue: 0, sat: 0, lum: 0 },
        aqua: { hue: 0, sat: 0, lum: 0 },
        blue: { hue: 0, sat: 100, lum: 0 }, // Max saturation for blue
        purple: { hue: 0, sat: 0, lum: 0 },
        magenta: { hue: 0, sat: 0, lum: 0 },
      }
      const out = applyHsl(rgb, hslState)
      // Blue channel should be affected (more saturated)
      expect(out[2]).toBeGreaterThan(0.8)
    })

    it('red hue shift affects reds', () => {
      const rgb: RGB = [0.8, 0.2, 0.2] // Mostly red
      const hslState = {
        red: { hue: 180, sat: 0, lum: 0 }, // 180 deg = cyan (opposite of red)
        orange: { hue: 0, sat: 0, lum: 0 },
        yellow: { hue: 0, sat: 0, lum: 0 },
        green: { hue: 0, sat: 0, lum: 0 },
        aqua: { hue: 0, sat: 0, lum: 0 },
        blue: { hue: 0, sat: 0, lum: 0 },
        purple: { hue: 0, sat: 0, lum: 0 },
        magenta: { hue: 0, sat: 0, lum: 0 },
      }
      const out = applyHsl(rgb, hslState)
      // 180 degree hue shift from red should move toward cyan
      expect(out[0]).toBeLessThan(0.8)
    })
  })

  describe('Stage 8: Grading (3-way color wheels)', () => {
    it('defaults leave RGB unchanged', () => {
      const rgb: RGB = [0.3, 0.5, 0.7]
      const grading = {
        shadows: { hue: 0, sat: 0, lum: 0 },
        midtones: { hue: 0, sat: 0, lum: 0 },
        highlights: { hue: 0, sat: 0, lum: 0 },
        blending: 50,
        balance: 0,
      }
      const out = applyGrading(rgb, grading)
      expect(out[0]).toBeCloseTo(0.3)
      expect(out[1]).toBeCloseTo(0.5)
      expect(out[2]).toBeCloseTo(0.7)
    })

    it('shadows tinting only affects dark areas', () => {
      // Dark pixel - should be affected by shadows wheel
      const dark: RGB = [0.1, 0.1, 0.1]
      const grading = {
        shadows: { hue: 200, sat: 100, lum: 0 }, // Cyan tint
        midtones: { hue: 0, sat: 0, lum: 0 },
        highlights: { hue: 0, sat: 0, lum: 0 },
        blending: 50,
        balance: 0,
      }
      const darkOut = applyGrading(dark, grading)
      // Dark pixel should shift toward cyan
      expect(darkOut[1]).toBeGreaterThan(0.1)
      expect(darkOut[2]).toBeGreaterThan(0.1)

      // Bright pixel - should NOT be affected by shadows wheel
      const bright: RGB = [0.9, 0.9, 0.9]
      const brightOut = applyGrading(bright, grading)
      // Bright pixel should remain mostly unchanged
      expect(brightOut[0]).toBeCloseTo(0.9, 1)
      expect(brightOut[1]).toBeCloseTo(0.9, 1)
      expect(brightOut[2]).toBeCloseTo(0.9, 1)
    })

    it('highlights tinting only affects bright areas', () => {
      // Bright pixel - should be affected by highlights wheel
      const bright: RGB = [0.9, 0.9, 0.9]
      const grading = {
        shadows: { hue: 0, sat: 0, lum: 0 },
        midtones: { hue: 0, sat: 0, lum: 0 },
        highlights: { hue: 60, sat: 100, lum: 0 }, // Yellow tint
        blending: 50,
        balance: 0,
      }
      const brightOut = applyGrading(bright, grading)
      // Bright pixel should shift toward yellow
      expect(brightOut[0]).toBeGreaterThan(0.9)
      expect(brightOut[1]).toBeGreaterThan(0.9)

      // Dark pixel - should NOT be affected by highlights wheel
      const dark: RGB = [0.1, 0.1, 0.1]
      const darkOut = applyGrading(dark, grading)
      // Dark pixel should remain mostly unchanged
      expect(darkOut[0]).toBeCloseTo(0.1, 1)
      expect(darkOut[1]).toBeCloseTo(0.1, 1)
      expect(darkOut[2]).toBeCloseTo(0.1, 1)
    })

    it('midtones tinting affects middle luminance', () => {
      const mid: RGB = [0.5, 0.5, 0.5]
      const grading = {
        shadows: { hue: 0, sat: 0, lum: 0 },
        midtones: { hue: 300, sat: 100, lum: 0 }, // Magenta tint
        highlights: { hue: 0, sat: 0, lum: 0 },
        blending: 50,
        balance: 0,
      }
      const out = applyGrading(mid, grading)
      // Mid pixel should shift toward magenta
      expect(out[0]).toBeGreaterThan(0.5)
      expect(out[2]).toBeGreaterThan(0.5)
    })
  })

  describe('Stage 10: Vignette', () => {
    it('defaults (amount: 0) leave RGB unchanged at corner', () => {
      const rgb: RGB = [0.8, 0.8, 0.8]
      // Corner UV: [1.0, 1.0]
      const out = applyVignette(rgb, [1.0, 1.0], 0, 50)
      expect(out[0]).toBeCloseTo(0.8)
      expect(out[1]).toBeCloseTo(0.8)
      expect(out[2]).toBeCloseTo(0.8)
    })

    it('center pixel (0.5, 0.5) is unaffected by vignette', () => {
      const rgb: RGB = [0.8, 0.8, 0.8]
      const out = applyVignette(rgb, [0.5, 0.5], 100, 50)
      expect(out[0]).toBeCloseTo(0.8)
      expect(out[1]).toBeCloseTo(0.8)
      expect(out[2]).toBeCloseTo(0.8)
    })

    it('positive amount darkens the corners', () => {
      const rgb: RGB = [0.8, 0.8, 0.8]
      const out = applyVignette(rgb, [1.0, 1.0], 50, 50)
      expect(out[0]).toBeLessThan(0.8)
      expect(out[1]).toBeLessThan(0.8)
      expect(out[2]).toBeLessThan(0.8)
    })

    it('negative amount brightens the corners', () => {
      const rgb: RGB = [0.5, 0.5, 0.5]
      const out = applyVignette(rgb, [1.0, 1.0], -50, 50)
      expect(out[0]).toBeGreaterThan(0.5)
      expect(out[1]).toBeGreaterThan(0.5)
      expect(out[2]).toBeGreaterThan(0.5)
    })
  })
})
