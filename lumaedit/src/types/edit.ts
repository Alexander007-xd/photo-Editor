// Types from Schema.md — exact field names and ranges
// This file is LOCKED — change Schema.md first, then code.

export type Aspect =
  | 'free'
  | 'original'
  | '1:1'
  | '4:5'
  | '3:2'
  | '16:9'

export type CurveChannel = 'master' | 'red' | 'green' | 'blue'

export type CurvePoint = {
  x: number // 0..1
  y: number // 0..1
}

export type CurvesState = Record<CurveChannel, CurvePoint[]>

export type HslBandName =
  | 'red'
  | 'orange'
  | 'yellow'
  | 'green'
  | 'aqua'
  | 'blue'
  | 'purple'
  | 'magenta'

export type HslBand = {
  hue: number // -100..100
  sat: number // -100..100
  lum: number // -100..100
}

export type HslState = Record<HslBandName, HslBand>

export type GradeWheel = {
  hue: number // 0..360
  sat: number // 0..100
  lum: number // -100..100
}

export type GradingState = {
  shadows: GradeWheel
  midtones: GradeWheel
  highlights: GradeWheel
  blending: number // 0..100, default 50
  balance: number // -100..100, default 0
}

export type LutState = {
  lutId: string | null
  intensity: number // 0..100
}

export type CropState = {
  x: number // normalized 0..1
  y: number // normalized 0..1
  width: number // normalized 0..1
  height: number // normalized 0..1
  angle: number // -45..45 degrees
  rotate90: 0 | 90 | 180 | 270
  flipH: boolean
  flipV: boolean
  aspect: Aspect
}

export type BasicAdjustments = {
  temperature: number // -100..100
  tint: number // -100..100
  exposure: number // -5..5 (EV)
  contrast: number // -100..100
  highlights: number // -100..100
  shadows: number // -100..100
  whites: number // -100..100
  blacks: number // -100..100
  saturation: number // -100..100
  vibrance: number // -100..100
}

export type EffectsState = {
  vignetteAmount: number // -100..100
  vignetteMidpoint: number // 0..100
}

export type AiState = {
  backgroundMaskFile: string | null
  useMask: boolean
}

export type EditState = {
  version: 1
  sourcePath: string
  crop: CropState
  basic: BasicAdjustments
  curves: CurvesState
  hsl: HslState
  grading: GradingState
  lut: LutState
  effects: EffectsState
  ai: AiState
}

export type Preset = {
  id: string
  name: string
  builtin: boolean
  data: Pick<EditState, 'basic' | 'curves' | 'hsl' | 'grading' | 'lut' | 'effects'>
}

export type ModelManifest = {
  id: string
  name: string
  task: 'segmentation' | 'upscale'
  file: string
  inputName: string
  outputName: string
  inputSize: [number, number] | null
  mean: [number, number, number]
  std: [number, number, number]
  inputRange: '0-1' | '0-255'
  scale: number
  tileSize: number
  layout: 'NCHW'
}

export type AppSettings = {
  modelsDir: string
  lutsDir: string
  useGpu: boolean
  recentFiles: string[]
}