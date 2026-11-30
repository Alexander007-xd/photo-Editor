import { describe, it, expect } from 'vitest'
import {
  calculateCropForAspect,
  transformTexCoord,
  rotateCrop90,
  flipHorizontal,
  flipVertical,
  setStraightenAngle,
  clampCropBox,
} from '../src/engine/cropMath'
import { CropState } from '../src/types/edit'
import { defaults } from '../src/state/defaults'

describe('cropMath', () => {
  describe('calculateCropForAspect', () => {
    const imgWidth = 4000
    const imgHeight = 3000 // 4:3 image

    it('free aspect does not modify box dimensions', () => {
      const crop: CropState = { ...defaults.crop, x: 0.1, y: 0.1, width: 0.8, height: 0.6 }
      const res = calculateCropForAspect(crop, 'free', imgWidth, imgHeight)
      expect(res.aspect).toBe('free')
      expect(res.width).toBe(0.8)
      expect(res.height).toBe(0.6)
    })

    it('original aspect matches source image aspect ratio (4:3)', () => {
      const crop: CropState = { ...defaults.crop }
      const res = calculateCropForAspect(crop, 'original', imgWidth, imgHeight)
      expect(res.aspect).toBe('original')
      const pixelW = res.width * imgWidth
      const pixelH = res.height * imgHeight
      expect(pixelW / pixelH).toBeCloseTo(4 / 3, 3)
      expect(res.x).toBeGreaterThanOrEqual(0)
      expect(res.y).toBeGreaterThanOrEqual(0)
      expect(res.x + res.width).toBeLessThanOrEqual(1.0001)
      expect(res.y + res.height).toBeLessThanOrEqual(1.0001)
    })

    it('1:1 aspect yields a square in pixel space', () => {
      const crop: CropState = { ...defaults.crop }
      const res = calculateCropForAspect(crop, '1:1', imgWidth, imgHeight)
      expect(res.aspect).toBe('1:1')
      const pixelW = res.width * imgWidth
      const pixelH = res.height * imgHeight
      expect(pixelW / pixelH).toBeCloseTo(1.0, 3)
    })

    it('16:9 aspect yields 16:9 ratio in pixel space', () => {
      const crop: CropState = { ...defaults.crop }
      const res = calculateCropForAspect(crop, '16:9', imgWidth, imgHeight)
      expect(res.aspect).toBe('16:9')
      const pixelW = res.width * imgWidth
      const pixelH = res.height * imgHeight
      expect(pixelW / pixelH).toBeCloseTo(16 / 9, 3)
    })

    it('4:5 and 3:2 aspect presets constrain dimensions correctly', () => {
      const crop: CropState = { ...defaults.crop }
      const res45 = calculateCropForAspect(crop, '4:5', imgWidth, imgHeight)
      expect((res45.width * imgWidth) / (res45.height * imgHeight)).toBeCloseTo(4 / 5, 3)

      const res32 = calculateCropForAspect(crop, '3:2', imgWidth, imgHeight)
      expect((res32.width * imgWidth) / (res32.height * imgHeight)).toBeCloseTo(3 / 2, 3)
    })
  })

  describe('transformTexCoord', () => {
    it('default crop returns identity coordinates', () => {
      const crop = defaults.crop
      expect(transformTexCoord([0, 0], crop)).toEqual([0, 0])
      expect(transformTexCoord([0.5, 0.5], crop)).toEqual([0.5, 0.5])
      expect(transformTexCoord([1, 1], crop)).toEqual([1, 1])
    })

    it('translates and scales within crop box', () => {
      const crop: CropState = { ...defaults.crop, x: 0.2, y: 0.1, width: 0.5, height: 0.4 }
      const center = transformTexCoord([0.5, 0.5], crop)
      expect(center[0]).toBeCloseTo(0.2 + 0.5 * 0.5) // 0.45
      expect(center[1]).toBeCloseTo(0.1 + 0.5 * 0.4) // 0.30

      const origin = transformTexCoord([0, 0], crop)
      expect(origin[0]).toBeCloseTo(0.2)
      expect(origin[1]).toBeCloseTo(0.1)
    })

    it('flipH mirrors X coordinate', () => {
      const crop: CropState = { ...defaults.crop, flipH: true }
      expect(transformTexCoord([0, 0], crop)[0]).toBeCloseTo(1)
      expect(transformTexCoord([1, 0], crop)[0]).toBeCloseTo(0)
    })

    it('flipV mirrors Y coordinate', () => {
      const crop: CropState = { ...defaults.crop, flipV: true }
      expect(transformTexCoord([0, 0], crop)[1]).toBeCloseTo(1)
      expect(transformTexCoord([0, 1], crop)[1]).toBeCloseTo(0)
    })

    it('rotate90 rotates coordinates around center of crop box', () => {
      const crop90: CropState = { ...defaults.crop, rotate90: 90 }
      const center = transformTexCoord([0.5, 0.5], crop90)
      expect(center[0]).toBeCloseTo(0.5)
      expect(center[1]).toBeCloseTo(0.5)

      const corner = transformTexCoord([0, 0], crop90)
      expect(corner[0]).toBeCloseTo(0)
      expect(corner[1]).toBeCloseTo(1)
    })

    it('straighten angle rotates coordinates around center', () => {
      const crop: CropState = { ...defaults.crop, angle: 10 }
      const center = transformTexCoord([0.5, 0.5], crop)
      expect(center[0]).toBeCloseTo(0.5)
      expect(center[1]).toBeCloseTo(0.5)
    })
  })

  describe('rotation & flips & angle helpers', () => {
    it('rotateCrop90 cycles through 0 -> 90 -> 180 -> 270 -> 0', () => {
      let crop = defaults.crop
      crop = rotateCrop90(crop, 'cw')
      expect(crop.rotate90).toBe(90)
      crop = rotateCrop90(crop, 'cw')
      expect(crop.rotate90).toBe(180)
      crop = rotateCrop90(crop, 'cw')
      expect(crop.rotate90).toBe(270)
      crop = rotateCrop90(crop, 'cw')
      expect(crop.rotate90).toBe(0)

      crop = rotateCrop90(crop, 'ccw')
      expect(crop.rotate90).toBe(270)
    })

    it('flipHorizontal and flipVertical toggle boolean flags', () => {
      let crop = defaults.crop
      crop = flipHorizontal(crop)
      expect(crop.flipH).toBe(true)
      crop = flipHorizontal(crop)
      expect(crop.flipH).toBe(false)

      crop = flipVertical(crop)
      expect(crop.flipV).toBe(true)
      crop = flipVertical(crop)
      expect(crop.flipV).toBe(false)
    })

    it('setStraightenAngle clamps to -45..45', () => {
      expect(setStraightenAngle(defaults.crop, 50).angle).toBe(45)
      expect(setStraightenAngle(defaults.crop, -50).angle).toBe(-45)
      expect(setStraightenAngle(defaults.crop, 12).angle).toBe(12)
    })

    it('clampCropBox ensures bounds within 0..1', () => {
      const invalid: CropState = {
        ...defaults.crop,
        x: -0.2,
        y: 0.8,
        width: 0.5,
        height: 0.5,
      }
      const clamped = clampCropBox(invalid)
      expect(clamped.x).toBe(0)
      expect(clamped.y + clamped.height).toBeLessThanOrEqual(1)
    })
  })
})
