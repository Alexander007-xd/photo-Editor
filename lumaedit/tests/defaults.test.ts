import { describe, it, expect } from 'vitest'
import { defaults, EditState, CropState, BasicAdjustments, CurvesState, HslState, GradingState, LutState, EffectsState, AiState, Aspect, CurveChannel, HslBandName, GradeWheel } from '../src/state/defaults'

describe('defaults', () => {
  describe('EditState defaults', () => {
    it('version is 1', () => {
      expect(defaults.version).toBe(1)
    })

    it('basic adjustments are all zero', () => {
      const basic = defaults.basic
      const expected: BasicAdjustments = {
        temperature: 0,
        tint: 0,
        exposure: 0,
        contrast: 0,
        highlights: 0,
        shadows: 0,
        whites: 0,
        blacks: 0,
        saturation: 0,
        vibrance: 0,
      }
      expect(basic).toEqual(expected)
    })

    it('crop defaults to full frame', () => {
      const crop = defaults.crop
      const expected: CropState = {
        x: 0,
        y: 0,
        width: 1,
        height: 1,
        angle: 0,
        rotate90: 0,
        flipH: false,
        flipV: false,
        aspect: 'free',
      }
      expect(crop).toEqual(expected)
    })

    it('curves are identity', () => {
      const curves = defaults.curves
      const identityCurve = [{ x: 0, y: 0 }, { x: 1, y: 1 }]
      const expected: CurvesState = {
        master: identityCurve,
        red: identityCurve,
        green: identityCurve,
        blue: identityCurve,
      }
      expect(curves).toEqual(expected)
    })

    it('hsl is all zeros', () => {
      const hsl = defaults.hsl
      const bands: HslBandName[] = ['red', 'orange', 'yellow', 'green', 'aqua', 'blue', 'purple', 'magenta']
      bands.forEach(band => {
        expect(hsl[band]).toEqual({
          hue: 0,
          sat: 0,
          lum: 0,
        })
      })
    })

    it('grading is all zeros', () => {
      const grading = defaults.grading
      const zeroWheel: GradeWheel = { hue: 0, sat: 0, lum: 0 }
      expect(grading.shadows).toEqual(zeroWheel)
      expect(grading.midtones).toEqual(zeroWheel)
      expect(grading.highlights).toEqual(zeroWheel)
      expect(grading.blending).toBe(50)
      expect(grading.balance).toBe(0)
    })

    it('lut defaults', () => {
      const lut = defaults.lut
      expect(lut.lutId).toBeNull()
      expect(lut.intensity).toBe(100)
    })

    it('effects defaults', () => {
      const effects = defaults.effects
      expect(effects.vignetteAmount).toBe(0)
      expect(effects.vignetteMidpoint).toBe(50)
    })

    it('ai defaults', () => {
      const ai = defaults.ai
      expect(ai.backgroundMaskFile).toBeNull()
      expect(ai.useMask).toBe(false)
    })
  })
})