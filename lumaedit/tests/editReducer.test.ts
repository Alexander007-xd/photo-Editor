import { describe, it, expect } from 'vitest'
import { editReducer, EditAction } from '../src/state/editReducer'
import { defaults } from '../src/state/defaults'
import { EditState, Preset } from '../src/types/edit'

describe('editReducer', () => {
  const initialState: EditState = {
    ...defaults,
    sourcePath: '/path/to/image.jpg',
  }

  describe('Basic adjustments', () => {
    it('sets valid basic adjustment value', () => {
      const state = editReducer(initialState, {
        type: 'SET_BASIC',
        field: 'exposure',
        value: 1.5,
      })
      expect(state.basic.exposure).toBe(1.5)
    })

    it('clamps exposure to -5..5', () => {
      let state = editReducer(initialState, {
        type: 'SET_BASIC',
        field: 'exposure',
        value: 10,
      })
      expect(state.basic.exposure).toBe(5)

      state = editReducer(initialState, {
        type: 'SET_BASIC',
        field: 'exposure',
        value: -10,
      })
      expect(state.basic.exposure).toBe(-5)
    })

    it('clamps temperature to -100..100', () => {
      let state = editReducer(initialState, {
        type: 'SET_BASIC',
        field: 'temperature',
        value: 150,
      })
      expect(state.basic.temperature).toBe(100)

      state = editReducer(initialState, {
        type: 'SET_BASIC',
        field: 'temperature',
        value: -200,
      })
      expect(state.basic.temperature).toBe(-100)
    })

    it('clamps contrast and saturation to -100..100', () => {
      const state = editReducer(initialState, {
        type: 'SET_BASIC',
        field: 'contrast',
        value: 120,
      })
      expect(state.basic.contrast).toBe(100)
    })
  })

  describe('HSL adjustments', () => {
    it('sets and clamps HSL values to -100..100', () => {
      let state = editReducer(initialState, {
        type: 'SET_HSL',
        band: 'blue',
        field: 'sat',
        value: 50,
      })
      expect(state.hsl.blue.sat).toBe(50)

      state = editReducer(initialState, {
        type: 'SET_HSL',
        band: 'red',
        field: 'hue',
        value: 150,
      })
      expect(state.hsl.red.hue).toBe(100)
    })
  })

  describe('Grading adjustments', () => {
    it('sets wheel values and clamps hue 0..360, sat 0..100, lum -100..100', () => {
      let state = editReducer(initialState, {
        type: 'SET_GRADING_WHEEL',
        wheel: 'shadows',
        field: 'hue',
        value: 400,
      })
      expect(state.grading.shadows.hue).toBe(360)

      state = editReducer(initialState, {
        type: 'SET_GRADING_WHEEL',
        wheel: 'midtones',
        field: 'sat',
        value: -10,
      })
      expect(state.grading.midtones.sat).toBe(0)

      state = editReducer(initialState, {
        type: 'SET_GRADING_WHEEL',
        wheel: 'highlights',
        field: 'lum',
        value: -120,
      })
      expect(state.grading.highlights.lum).toBe(-100)
    })

    it('clamps blending 0..100 and balance -100..100', () => {
      let state = editReducer(initialState, {
        type: 'SET_GRADING_PARAM',
        param: 'blending',
        value: 150,
      })
      expect(state.grading.blending).toBe(100)

      state = editReducer(initialState, {
        type: 'SET_GRADING_PARAM',
        param: 'balance',
        value: -150,
      })
      expect(state.grading.balance).toBe(-100)
    })
  })

  describe('LUT adjustments', () => {
    it('sets lutId and clamps intensity to 0..100', () => {
      let state = editReducer(initialState, {
        type: 'SET_LUT',
        lutId: 'vintage.cube',
        intensity: 80,
      })
      expect(state.lut.lutId).toBe('vintage.cube')
      expect(state.lut.intensity).toBe(80)

      state = editReducer(state, {
        type: 'SET_LUT',
        intensity: 150,
      })
      expect(state.lut.intensity).toBe(100)
    })
  })

  describe('Crop adjustments', () => {
    it('clamps angle to -45..45 degrees', () => {
      let state = editReducer(initialState, {
        type: 'SET_CROP',
        crop: { angle: 60 },
      })
      expect(state.crop.angle).toBe(45)

      state = editReducer(initialState, {
        type: 'SET_CROP',
        crop: { angle: -60 },
      })
      expect(state.crop.angle).toBe(-45)
    })

    it('clamps crop coordinates to 0..1', () => {
      const state = editReducer(initialState, {
        type: 'SET_CROP',
        crop: { x: -0.5, y: 1.5, width: 2.0, height: -1.0 },
      })
      expect(state.crop.x).toBe(0)
      expect(state.crop.y).toBe(1)
      expect(state.crop.width).toBe(1)
      expect(state.crop.height).toBe(0)
    })
  })

  describe('Effects adjustments', () => {
    it('clamps vignette amount -100..100 and midpoint 0..100', () => {
      let state = editReducer(initialState, {
        type: 'SET_EFFECTS',
        effects: { vignetteAmount: -150, vignetteMidpoint: 120 },
      })
      expect(state.effects.vignetteAmount).toBe(-100)
      expect(state.effects.vignetteMidpoint).toBe(100)
    })
  })

  describe('Curves adjustments', () => {
    it('sets curve points clamped to 0..1 and sorted', () => {
      const points = [
        { x: 0, y: 0 },
        { x: 0.8, y: 0.9 },
        { x: 0.3, y: 0.2 },
        { x: 1, y: 1 },
      ]
      const state = editReducer(initialState, {
        type: 'SET_CURVE_POINTS',
        channel: 'master',
        points,
      })
      expect(state.curves.master).toEqual([
        { x: 0, y: 0 },
        { x: 0.3, y: 0.2 },
        { x: 0.8, y: 0.9 },
        { x: 1, y: 1 },
      ])
    })
  })

  describe('Resets', () => {
    it('resets a single section to defaults', () => {
      let state = editReducer(initialState, {
        type: 'SET_BASIC',
        field: 'exposure',
        value: 2.0,
      })
      state = editReducer(state, {
        type: 'SET_EFFECTS',
        effects: { vignetteAmount: 50 },
      })

      state = editReducer(state, {
        type: 'RESET_SECTION',
        section: 'basic',
      })
      expect(state.basic.exposure).toBe(0)
      expect(state.effects.vignetteAmount).toBe(50)
    })

    it('resets all to defaults while keeping sourcePath', () => {
      let state = editReducer(initialState, {
        type: 'SET_BASIC',
        field: 'exposure',
        value: 2.0,
      })
      state = editReducer(state, {
        type: 'SET_EFFECTS',
        effects: { vignetteAmount: 50 },
      })

      state = editReducer(state, { type: 'RESET_ALL' })
      expect(state.basic.exposure).toBe(0)
      expect(state.effects.vignetteAmount).toBe(0)
      expect(state.sourcePath).toBe('/path/to/image.jpg')
    })
  })

  describe('Presets', () => {
    it('applying a preset updates color/effects but never alters crop or ai', () => {
      // Modify crop and ai on state
      const stateWithCropAndAi: EditState = {
        ...initialState,
        crop: {
          ...initialState.crop,
          x: 0.2,
          y: 0.3,
          width: 0.5,
          height: 0.6,
          angle: 15,
          rotate90: 90,
          flipH: true,
          flipV: true,
          aspect: '16:9',
        },
        ai: {
          backgroundMaskFile: 'test.mask.png',
          useMask: true,
        },
      }

      const preset: Preset = {
        id: 'clean-boost',
        name: 'Clean Boost',
        builtin: true,
        data: {
          basic: { ...defaults.basic, exposure: 0.8, contrast: 25 },
          curves: defaults.curves,
          hsl: defaults.hsl,
          grading: defaults.grading,
          lut: { lutId: 'film.cube', intensity: 75 },
          effects: { vignetteAmount: -30, vignetteMidpoint: 40 },
        },
      }

      const next = editReducer(stateWithCropAndAi, {
        type: 'APPLY_PRESET',
        preset,
      })

      // Verify preset data applied
      expect(next.basic.exposure).toBe(0.8)
      expect(next.basic.contrast).toBe(25)
      expect(next.lut.lutId).toBe('film.cube')
      expect(next.lut.intensity).toBe(75)
      expect(next.effects.vignetteAmount).toBe(-30)

      // Verify crop and ai were completely untouched
      expect(next.crop).toEqual(stateWithCropAndAi.crop)
      expect(next.ai).toEqual(stateWithCropAndAi.ai)
    })
  })
})
