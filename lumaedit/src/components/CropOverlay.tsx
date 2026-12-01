import React, { useEffect, useRef } from 'react'
import { CropState } from '../types/edit'
import { CropHandle, getEffectiveImageDimensions, resizeCropBox } from '../engine/geometry'

export interface CropOverlayProps {
  crop: CropState
  containerWidth: number
  containerHeight: number
  imageWidth?: number
  imageHeight?: number
  onCropChange?: (crop: Partial<CropState>) => void
  onDragStart?: () => void
  onDragEnd?: () => void
}

const HANDLES: { id: CropHandle; style: React.CSSProperties; cursor: string }[] = [
  { id: 'nw', cursor: 'nwse-resize', style: { top: -6, left: -6, borderTop: '3px solid #fff', borderLeft: '3px solid #fff', width: 18, height: 18 } },
  { id: 'ne', cursor: 'nesw-resize', style: { top: -6, right: -6, borderTop: '3px solid #fff', borderRight: '3px solid #fff', width: 18, height: 18 } },
  { id: 'sw', cursor: 'nesw-resize', style: { bottom: -6, left: -6, borderBottom: '3px solid #fff', borderLeft: '3px solid #fff', width: 18, height: 18 } },
  { id: 'se', cursor: 'nwse-resize', style: { bottom: -6, right: -6, borderBottom: '3px solid #fff', borderRight: '3px solid #fff', width: 18, height: 18 } },
  { id: 'n', cursor: 'ns-resize', style: { top: -4, left: '50%', transform: 'translateX(-50%)', width: 28, height: 6, backgroundColor: '#fff', borderRadius: 3 } },
  { id: 's', cursor: 'ns-resize', style: { bottom: -4, left: '50%', transform: 'translateX(-50%)', width: 28, height: 6, backgroundColor: '#fff', borderRadius: 3 } },
  { id: 'w', cursor: 'ew-resize', style: { left: -4, top: '50%', transform: 'translateY(-50%)', width: 6, height: 28, backgroundColor: '#fff', borderRadius: 3 } },
  { id: 'e', cursor: 'ew-resize', style: { right: -4, top: '50%', transform: 'translateY(-50%)', width: 6, height: 28, backgroundColor: '#fff', borderRadius: 3 } },
]

export function CropOverlay({
  crop,
  containerWidth,
  containerHeight,
  imageWidth = containerWidth,
  imageHeight = containerHeight,
  onCropChange,
  onDragStart,
  onDragEnd,
}: CropOverlayProps): React.JSX.Element {
  const dragStateRef = useRef<{
    handle: CropHandle
    startX: number
    startY: number
    startCrop: CropState
  } | null>(null)

  useEffect(() => {
    const endGlobal = () => {
      if (dragStateRef.current) {
        dragStateRef.current = null
        onDragEnd?.()
      }
    }
    window.addEventListener('pointerup', endGlobal)
    window.addEventListener('pointercancel', endGlobal)
    return () => {
      window.removeEventListener('pointerup', endGlobal)
      window.removeEventListener('pointercancel', endGlobal)
    }
  }, [onDragEnd])

  const left = crop.x * containerWidth
  const top = crop.y * containerHeight
  const width = crop.width * containerWidth
  const height = crop.height * containerHeight

  const effDims = getEffectiveImageDimensions(imageWidth, imageHeight, crop)

  const startDrag = (handle: CropHandle, e: React.PointerEvent<HTMLElement>) => {
    if (!onCropChange) return
    e.stopPropagation()
    e.preventDefault()
    e.currentTarget.setPointerCapture(e.pointerId)
    dragStateRef.current = {
      handle,
      startX: e.clientX,
      startY: e.clientY,
      startCrop: crop,
    }
    onDragStart?.()
  }

  const moveDrag = (e: React.PointerEvent<HTMLElement>) => {
    const ds = dragStateRef.current
    if (!ds || !onCropChange) return
    const dxNorm = (e.clientX - ds.startX) / Math.max(1, containerWidth)
    const dyNorm = (e.clientY - ds.startY) / Math.max(1, containerHeight)
    const updated = resizeCropBox(
      ds.startCrop,
      ds.handle,
      dxNorm,
      dyNorm,
      imageWidth,
      imageHeight
    )
    onCropChange({
      x: updated.x,
      y: updated.y,
      width: updated.width,
      height: updated.height,
    })
  }

  const endDrag = () => {
    if (dragStateRef.current) {
      dragStateRef.current = null
      onDragEnd?.()
    }
  }

  return (
    <div
      data-testid="crop-overlay"
      aria-label="Interactive crop frame"
      style={{
        position: 'absolute',
        inset: 0,
        overflow: 'hidden',
        pointerEvents: 'none',
      }}
    >
      <div
        onPointerDown={(e) => startDrag('move', e)}
        onPointerMove={moveDrag}
        onPointerUp={endDrag}
        style={{
          position: 'absolute',
          left,
          top,
          width,
          height,
          boxSizing: 'border-box',
          border: '1.5px solid rgba(255, 255, 255, 0.9)',
          boxShadow: '0 0 0 9999px rgba(0, 0, 0, 0.62)',
          pointerEvents: onCropChange ? 'auto' : 'none',
          cursor: onCropChange ? 'move' : 'default',
          touchAction: 'none',
        }}
      >
        {/* Rule of thirds grid lines */}
        <div
          style={{
            position: 'absolute',
            left: '33.33%',
            top: 0,
            bottom: 0,
            width: '1px',
            backgroundColor: 'rgba(255, 255, 255, 0.28)',
            pointerEvents: 'none',
          }}
        />
        <div
          style={{
            position: 'absolute',
            left: '66.66%',
            top: 0,
            bottom: 0,
            width: '1px',
            backgroundColor: 'rgba(255, 255, 255, 0.28)',
            pointerEvents: 'none',
          }}
        />
        <div
          style={{
            position: 'absolute',
            top: '33.33%',
            left: 0,
            right: 0,
            height: '1px',
            backgroundColor: 'rgba(255, 255, 255, 0.28)',
            pointerEvents: 'none',
          }}
        />
        <div
          style={{
            position: 'absolute',
            top: '66.66%',
            left: 0,
            right: 0,
            height: '1px',
            backgroundColor: 'rgba(255, 255, 255, 0.28)',
            pointerEvents: 'none',
          }}
        />

        {/* Live pixel dimensions readout inside crop frame */}
        {width > 120 && height > 60 && (
          <div
            style={{
              position: 'absolute',
              top: '10px',
              left: '10px',
              backgroundColor: 'rgba(11, 11, 13, 0.78)',
              border: '1px solid rgba(255, 255, 255, 0.16)',
              color: '#EDEDEF',
              fontFamily: 'var(--font-mono)',
              fontSize: '10px',
              padding: '2px 7px',
              borderRadius: '4px',
              fontVariantNumeric: 'tabular-nums',
              pointerEvents: 'none',
            }}
          >
            {Math.round(effDims.width)} × {Math.round(effDims.height)}
          </div>
        )}

        {/* Interactive Handles */}
        {HANDLES.map((h) => (
          <div
            key={h.id}
            role="slider"
            aria-label={`Crop handle ${h.id}`}
            onPointerDown={(e) => startDrag(h.id, e)}
            onPointerMove={moveDrag}
            onPointerUp={endDrag}
            style={{
              position: 'absolute',
              cursor: h.cursor,
              pointerEvents: onCropChange ? 'auto' : 'none',
              ...h.style,
            }}
          />
        ))}
      </div>
    </div>
  )
}
