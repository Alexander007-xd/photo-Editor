import { CropState } from '../types/edit'
import { clamp, getTargetAspectRatio } from './cropMath'

export interface FitRect {
  x: number
  y: number
  width: number
  height: number
  fitScale: number
  effectiveScale: number
}

export type CropHandle =
  | 'nw'
  | 'n'
  | 'ne'
  | 'e'
  | 'se'
  | 's'
  | 'sw'
  | 'w'
  | 'move'

/**
 * Computes effective display aspect ratio of the cropped & rotated image.
 */
export function getEffectiveImageDimensions(
  imageWidth: number,
  imageHeight: number,
  crop: CropState
): { width: number; height: number } {
  const safeW = Math.max(1, imageWidth)
  const safeH = Math.max(1, imageHeight)
  const rotated = crop.rotate90 === 90 || crop.rotate90 === 270
  const baseW = rotated ? safeH : safeW
  const baseH = rotated ? safeW : safeH
  return {
    width: Math.max(1, baseW * Math.max(0.01, crop.width)),
    height: Math.max(1, baseH * Math.max(0.01, crop.height)),
  }
}

/**
 * Computes the fitted image display rectangle inside a viewport container,
 * preserving aspect ratio and applying zoom (1 = fit, >1 = zoomed) + pan.
 */
export function computeFitRect(
  containerWidth: number,
  containerHeight: number,
  imageWidth: number,
  imageHeight: number,
  crop: CropState,
  zoomMultiplier = 1,
  panX = 0,
  panY = 0,
  padding = 24
): FitRect {
  const availW = Math.max(1, containerWidth - padding * 2)
  const availH = Math.max(1, containerHeight - padding * 2)

  const effective = getEffectiveImageDimensions(imageWidth, imageHeight, crop)
  const fitScale = Math.min(availW / effective.width, availH / effective.height)
  const effectiveScale = fitScale * Math.max(0.1, zoomMultiplier)

  const width = effective.width * effectiveScale
  const height = effective.height * effectiveScale
  const x = (containerWidth - width) / 2 + panX
  const y = (containerHeight - height) / 2 + panY

  return {
    x,
    y,
    width,
    height,
    fitScale,
    effectiveScale,
  }
}

/**
 * Computes the uncropped image rect inside the viewport (used when interactive CropOverlay is open
 * so the user sees the full image and can drag the crop frame over it).
 */
export function computeUncroppedFitRect(
  containerWidth: number,
  containerHeight: number,
  imageWidth: number,
  imageHeight: number,
  rotate90: 0 | 90 | 180 | 270,
  padding = 28
): FitRect {
  const availW = Math.max(1, containerWidth - padding * 2)
  const availH = Math.max(1, containerHeight - padding * 2)
  const rotated = rotate90 === 90 || rotate90 === 270
  const baseW = Math.max(1, rotated ? imageHeight : imageWidth)
  const baseH = Math.max(1, rotated ? imageWidth : imageHeight)
  const fitScale = Math.min(availW / baseW, availH / baseH)
  const width = baseW * fitScale
  const height = baseH * fitScale
  return {
    x: (containerWidth - width) / 2,
    y: (containerHeight - height) / 2,
    width,
    height,
    fitScale,
    effectiveScale: fitScale,
  }
}

/**
 * Computes pixel export dimensions from original image dimensions, crop, and optional max long edge.
 */
export function computeExportDimensions(
  imageWidth: number,
  imageHeight: number,
  crop: CropState,
  maxLongEdge: number | null
): { width: number; height: number } {
  const eff = getEffectiveImageDimensions(imageWidth, imageHeight, crop)
  let width = Math.max(1, Math.round(eff.width))
  let height = Math.max(1, Math.round(eff.height))

  if (maxLongEdge !== null && maxLongEdge > 0) {
    const clampedMax = Math.min(8192, Math.max(64, maxLongEdge))
    const longEdge = Math.max(width, height)
    if (longEdge > clampedMax) {
      const scale = clampedMax / longEdge
      width = Math.max(1, Math.round(width * scale))
      height = Math.max(1, Math.round(height * scale))
    }
  }

  return { width, height }
}

/**
 * Updates crop coordinates when dragging a crop handle or moving the crop box.
 */
export function resizeCropBox(
  crop: CropState,
  handle: CropHandle,
  dxNorm: number,
  dyNorm: number,
  imageWidth: number,
  imageHeight: number
): CropState {
  const MIN_SIZE = 0.05
  let { x, y, width, height } = crop
  const right = x + width
  const bottom = y + height

  if (handle === 'move') {
    const nextX = clamp(x + dxNorm, 0, 1 - width)
    const nextY = clamp(y + dyNorm, 0, 1 - height)
    return { ...crop, x: nextX, y: nextY }
  }

  const rotated = crop.rotate90 === 90 || crop.rotate90 === 270
  const effW = rotated ? imageHeight : imageWidth
  const effH = rotated ? imageWidth : imageHeight
  const targetAspect = getTargetAspectRatio(crop.aspect, effW, effH)
  const normRatio = targetAspect ? targetAspect * (effH / effW) : null

  if (handle.includes('w')) {
    const newX = clamp(x + dxNorm, 0, right - MIN_SIZE)
    width = right - newX
    x = newX
  }
  if (handle.includes('e')) {
    width = clamp(width + dxNorm, MIN_SIZE, 1 - x)
  }
  if (handle.includes('n')) {
    const newY = clamp(y + dyNorm, 0, bottom - MIN_SIZE)
    height = bottom - newY
    y = newY
  }
  if (handle.includes('s')) {
    height = clamp(height + dyNorm, MIN_SIZE, 1 - y)
  }

  if (normRatio !== null) {
    const isHorizontalEdge = handle === 'e' || handle === 'w'
    if (isHorizontalEdge) {
      height = clamp(width / normRatio, MIN_SIZE, 1 - y)
      width = height * normRatio
    } else {
      width = clamp(height * normRatio, MIN_SIZE, 1 - x)
      height = width / normRatio
    }

    if (handle.includes('w')) {
      x = clamp(right - width, 0, right - MIN_SIZE)
    }
    if (handle.includes('n')) {
      y = clamp(bottom - height, 0, bottom - MIN_SIZE)
    }
  }

  width = clamp(width, MIN_SIZE, 1 - x)
  height = clamp(height, MIN_SIZE, 1 - y)

  return {
    ...crop,
    x,
    y,
    width,
    height,
  }
}
