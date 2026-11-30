import { EditState } from '../types/edit'

export const defaults: EditState = {
  version: 1,

  sourcePath: '',

  crop: {
    x: 0,
    y: 0,
    width: 1,
    height: 1,
    angle: 0,
    rotate90: 0,
    flipH: false,
    flipV: false,
    aspect: 'free',
  },

  basic: {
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
  },

  curves: {
    master: [{ x: 0, y: 0 }, { x: 1, y: 1 }],
    red: [{ x: 0, y: 0 }, { x: 1, y: 1 }],
    green: [{ x: 0, y: 0 }, { x: 1, y: 1 }],
    blue: [{ x: 0, y: 0 }, { x: 1, y: 1 }],
  },

  hsl: {
    red: { hue: 0, sat: 0, lum: 0 },
    orange: { hue: 0, sat: 0, lum: 0 },
    yellow: { hue: 0, sat: 0, lum: 0 },
    green: { hue: 0, sat: 0, lum: 0 },
    aqua: { hue: 0, sat: 0, lum: 0 },
    blue: { hue: 0, sat: 0, lum: 0 },
    purple: { hue: 0, sat: 0, lum: 0 },
    magenta: { hue: 0, sat: 0, lum: 0 },
  },

  grading: {
    shadows: { hue: 0, sat: 0, lum: 0 },
    midtones: { hue: 0, sat: 0, lum: 0 },
    highlights: { hue: 0, sat: 0, lum: 0 },
    blending: 50,
    balance: 0,
  },

  lut: {
    lutId: null,
    intensity: 100,
  },

  effects: {
    vignetteAmount: 0,
    vignetteMidpoint: 50,
  },

  ai: {
    backgroundMaskFile: null,
    useMask: false,
  },
}
