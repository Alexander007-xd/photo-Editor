// Pure TS crop maths & geometry transformation for LumaEdit
// Stage 1 of the shader pipeline and editor canvas crop overlay

import { CropState, Aspect } from '../types/edit'

export function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val))
}

export function clampCropBox(crop: CropState): CropState {
  const width = clamp(crop.width, 0.01, 1)
  const height = clamp(crop.height, 0.01, 1)
  const x = clamp(crop.x, 0, 1 - width)
  const y = clamp(crop.y, 0, 1 - height)
  return {
    ...crop,
    x,
    y,
    width,
    height,
  }
}

export function getTargetAspectRatio(
  aspect: Aspect,
  imageWidth: number,
  imageHeight: number
): number | null {
  switch (aspect) {
    case 'free':
      return null
    case 'original':
      return imageWidth / imageHeight
    case '1:1':
      return 1.0
    case '4:5':
      return 4 / 5
    case '3:2':
      return 3 / 2
    case '16:9':
      return 16 / 9
    default:
      return null
  }
}

export function calculateCropForAspect(
  currentCrop: CropState,
  aspect: Aspect,
  imageWidth: number,
  imageHeight: number
): CropState {
  const targetRatio = getTargetAspectRatio(aspect, imageWidth, imageHeight)
  if (!targetRatio) {
    return {
      ...currentCrop,
      aspect: 'free',
    }
  }

  // Current crop pixel center
  const centerX = currentCrop.x + currentCrop.width / 2
  const centerY = currentCrop.y + currentCrop.height / 2

  // Current crop size in normalized units
  let w = currentCrop.width
  let h = currentCrop.height

  // In pixel space: (w * imageWidth) / (h * imageHeight) = targetRatio
  // So w / h = targetRatio * (imageHeight / imageWidth)
  const normTargetRatio = targetRatio * (imageHeight / imageWidth)

  if (w / h > normTargetRatio) {
    // Current is wider than target ratio: shrink width to fit
    w = h * normTargetRatio
  } else {
    // Current is taller than target ratio: shrink height to fit
    h = w / normTargetRatio
  }

  // Ensure w and h don't exceed 1
  if (w > 1) {
    w = 1
    h = w / normTargetRatio
  }
  if (h > 1) {
    h = 1
    w = h * normTargetRatio
  }

  let x = centerX - w / 2
  let y = centerY - h / 2

  // Clamp within 0..1 bounds
  if (x < 0) x = 0
  if (y < 0) y = 0
  if (x + w > 1) x = 1 - w
  if (y + h > 1) y = 1 - h

  return {
    ...currentCrop,
    x: clamp(x, 0, 1),
    y: clamp(y, 0, 1),
    width: clamp(w, 0.01, 1),
    height: clamp(h, 0.01, 1),
    aspect,
  }
}

export function rotateCrop90(
  crop: CropState,
  direction: 'cw' | 'ccw' = 'cw'
): CropState {
  const rotationOrder: (0 | 90 | 180 | 270)[] = [0, 90, 180, 270]
  const currentIndex = rotationOrder.indexOf(crop.rotate90)
  const step = direction === 'cw' ? 1 : -1
  const nextIndex = (currentIndex + step + 4) % 4
  return {
    ...crop,
    rotate90: rotationOrder[nextIndex],
  }
}

export function flipHorizontal(crop: CropState): CropState {
  return {
    ...crop,
    flipH: !crop.flipH,
  }
}

export function flipVertical(crop: CropState): CropState {
  return {
    ...crop,
    flipV: !crop.flipV,
  }
}

export function setStraightenAngle(crop: CropState, angle: number): CropState {
  return {
    ...crop,
    angle: clamp(angle, -45, 45),
  }
}

export function transformTexCoord(
  uv: [number, number],
  crop: CropState
): [number, number] {
  let [u, v] = uv

  // Flips
  if (crop.flipH) {
    u = 1 - u
  }
  if (crop.flipV) {
    v = 1 - v
  }

  // Rotate 90 around center (0.5, 0.5)
  if (crop.rotate90 === 90) {
    const du = u - 0.5
    const dv = v - 0.5
    u = 0.5 + dv
    v = 0.5 - du
  } else if (crop.rotate90 === 180) {
    u = 1 - u
    v = 1 - v
  } else if (crop.rotate90 === 270) {
    const du = u - 0.5
    const dv = v - 0.5
    u = 0.5 - dv
    v = 0.5 + du
  }

  // Straighten angle around center (0.5, 0.5)
  if (crop.angle !== 0) {
    const rad = (crop.angle * Math.PI) / 180
    const cos = Math.cos(rad)
    const sin = Math.sin(rad)
    const du = u - 0.5
    const dv = v - 0.5
    u = 0.5 + (du * cos - dv * sin)
    v = 0.5 + (du * sin + dv * cos)
  }

  // Map to crop box [crop.x, crop.y, crop.width, crop.height]
  const finalU = crop.x + u * crop.width
  const finalV = crop.y + v * crop.height

  return [finalU, finalV]
}
