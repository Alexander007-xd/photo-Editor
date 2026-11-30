import {
  EditState,
  BasicAdjustments,
  CropState,
  CurveChannel,
  CurvePoint,
  HslBandName,
  HslBand,
  GradeWheel,
  EffectsState,
  AiState,
  Preset,
} from '../types/edit'
import { defaults } from './defaults'

export type EditAction =
  | {
      type: 'SET_BASIC'
      field: keyof BasicAdjustments
      value: number
    }
  | {
      type: 'SET_CROP'
      crop: Partial<CropState>
    }
  | {
      type: 'SET_CURVE_POINTS'
      channel: CurveChannel
      points: CurvePoint[]
    }
  | {
      type: 'SET_HSL'
      band: HslBandName
      field: keyof HslBand
      value: number
    }
  | {
      type: 'SET_GRADING_WHEEL'
      wheel: 'shadows' | 'midtones' | 'highlights'
      field: keyof GradeWheel
      value: number
    }
  | {
      type: 'SET_GRADING_PARAM'
      param: 'blending' | 'balance'
      value: number
    }
  | {
      type: 'SET_LUT'
      lutId?: string | null
      intensity?: number
    }
  | {
      type: 'SET_EFFECTS'
      effects: Partial<EffectsState>
    }
  | {
      type: 'SET_AI'
      ai: Partial<AiState>
    }
  | {
      type: 'SET_SOURCE_PATH'
      sourcePath: string
    }
  | {
      type: 'RESET_SECTION'
      section: keyof Omit<EditState, 'version' | 'sourcePath'>
    }
  | {
      type: 'RESET_ALL'
    }
  | {
      type: 'LOAD_STATE'
      state: EditState
    }
  | {
      type: 'APPLY_PRESET'
      preset: Preset
    }

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value))
}

const BASIC_RANGES: Record<keyof BasicAdjustments, [number, number]> = {
  temperature: [-100, 100],
  tint: [-100, 100],
  exposure: [-5, 5],
  contrast: [-100, 100],
  highlights: [-100, 100],
  shadows: [-100, 100],
  whites: [-100, 100],
  blacks: [-100, 100],
  saturation: [-100, 100],
  vibrance: [-100, 100],
}

export function editReducer(state: EditState, action: EditAction): EditState {
  switch (action.type) {
    case 'SET_BASIC': {
      const [min, max] = BASIC_RANGES[action.field]
      const clampedValue = clamp(action.value, min, max)
      return {
        ...state,
        basic: {
          ...state.basic,
          [action.field]: clampedValue,
        },
      }
    }

    case 'SET_CROP': {
      const current = state.crop
      const updated = { ...current }

      if (action.crop.x !== undefined) updated.x = clamp(action.crop.x, 0, 1)
      if (action.crop.y !== undefined) updated.y = clamp(action.crop.y, 0, 1)
      if (action.crop.width !== undefined) updated.width = clamp(action.crop.width, 0, 1)
      if (action.crop.height !== undefined) updated.height = clamp(action.crop.height, 0, 1)
      if (action.crop.angle !== undefined) updated.angle = clamp(action.crop.angle, -45, 45)
      if (action.crop.rotate90 !== undefined) updated.rotate90 = action.crop.rotate90
      if (action.crop.flipH !== undefined) updated.flipH = action.crop.flipH
      if (action.crop.flipV !== undefined) updated.flipV = action.crop.flipV
      if (action.crop.aspect !== undefined) updated.aspect = action.crop.aspect

      return {
        ...state,
        crop: updated,
      }
    }

    case 'SET_CURVE_POINTS': {
      // Points sorted by x, coordinates 0..1, max 16 points
      const sortedPoints = [...action.points]
        .map((p) => ({
          x: clamp(p.x, 0, 1),
          y: clamp(p.y, 0, 1),
        }))
        .sort((a, b) => a.x - b.x)
        .slice(0, 16)

      return {
        ...state,
        curves: {
          ...state.curves,
          [action.channel]: sortedPoints,
        },
      }
    }

    case 'SET_HSL': {
      const clamped = clamp(action.value, -100, 100)
      return {
        ...state,
        hsl: {
          ...state.hsl,
          [action.band]: {
            ...state.hsl[action.band],
            [action.field]: clamped,
          },
        },
      }
    }

    case 'SET_GRADING_WHEEL': {
      let clamped = action.value
      if (action.field === 'hue') clamped = clamp(action.value, 0, 360)
      else if (action.field === 'sat') clamped = clamp(action.value, 0, 100)
      else if (action.field === 'lum') clamped = clamp(action.value, -100, 100)

      return {
        ...state,
        grading: {
          ...state.grading,
          [action.wheel]: {
            ...state.grading[action.wheel],
            [action.field]: clamped,
          },
        },
      }
    }

    case 'SET_GRADING_PARAM': {
      if (action.param === 'blending') {
        return {
          ...state,
          grading: {
            ...state.grading,
            blending: clamp(action.value, 0, 100),
          },
        }
      } else {
        return {
          ...state,
          grading: {
            ...state.grading,
            balance: clamp(action.value, -100, 100),
          },
        }
      }
    }

    case 'SET_LUT': {
      return {
        ...state,
        lut: {
          lutId: action.lutId !== undefined ? action.lutId : state.lut.lutId,
          intensity:
            action.intensity !== undefined
              ? clamp(action.intensity, 0, 100)
              : state.lut.intensity,
        },
      }
    }

    case 'SET_EFFECTS': {
      return {
        ...state,
        effects: {
          vignetteAmount:
            action.effects.vignetteAmount !== undefined
              ? clamp(action.effects.vignetteAmount, -100, 100)
              : state.effects.vignetteAmount,
          vignetteMidpoint:
            action.effects.vignetteMidpoint !== undefined
              ? clamp(action.effects.vignetteMidpoint, 0, 100)
              : state.effects.vignetteMidpoint,
        },
      }
    }

    case 'SET_AI': {
      return {
        ...state,
        ai: {
          ...state.ai,
          ...action.ai,
        },
      }
    }

    case 'SET_SOURCE_PATH': {
      return {
        ...state,
        sourcePath: action.sourcePath,
      }
    }

    case 'RESET_SECTION': {
      return {
        ...state,
        [action.section]: defaults[action.section],
      }
    }

    case 'RESET_ALL': {
      return {
        ...defaults,
        sourcePath: state.sourcePath,
      }
    }

    case 'LOAD_STATE': {
      return { ...action.state }
    }

    case 'APPLY_PRESET': {
      return {
        ...state,
        basic: { ...action.preset.data.basic },
        curves: {
          master: [...action.preset.data.curves.master],
          red: [...action.preset.data.curves.red],
          green: [...action.preset.data.curves.green],
          blue: [...action.preset.data.curves.blue],
        },
        hsl: JSON.parse(JSON.stringify(action.preset.data.hsl)),
        grading: {
          shadows: { ...action.preset.data.grading.shadows },
          midtones: { ...action.preset.data.grading.midtones },
          highlights: { ...action.preset.data.grading.highlights },
          blending: action.preset.data.grading.blending,
          balance: action.preset.data.grading.balance,
        },
        lut: { ...action.preset.data.lut },
        effects: { ...action.preset.data.effects },
        // Crucial requirement: applying a preset never changes crop or ai
      }
    }

    default:
      return state
  }
}
