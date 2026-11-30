import React from 'react'
import { CropState } from '../types/edit'

export interface CropOverlayProps {
  crop: CropState
  containerWidth: number
  containerHeight: number
  onCropChange?: (crop: Partial<CropState>) => void
}

export function CropOverlay({
  crop,
  containerWidth,
  containerHeight,
}: CropOverlayProps): React.JSX.Element {
  const left = crop.x * containerWidth
  const top = crop.y * containerHeight
  const width = crop.width * containerWidth
  const height = crop.height * containerHeight

  return (
    <div
      style={{
        position: 'absolute',
        left,
        top,
        width,
        height,
        boxSizing: 'border-box',
        border: '1.5px solid var(--accent)',
        pointerEvents: 'none',
        transform: `rotate(${crop.angle}deg)`,
        transformOrigin: 'center center',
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
          backgroundColor: 'rgba(255, 255, 255, 0.3)',
        }}
      />
      <div
        style={{
          position: 'absolute',
          left: '66.66%',
          top: 0,
          bottom: 0,
          width: '1px',
          backgroundColor: 'rgba(255, 255, 255, 0.3)',
        }}
      />
      <div
        style={{
          position: 'absolute',
          top: '33.33%',
          left: 0,
          right: 0,
          height: '1px',
          backgroundColor: 'rgba(255, 255, 255, 0.3)',
        }}
      />
      <div
        style={{
          position: 'absolute',
          top: '66.66%',
          left: 0,
          right: 0,
          height: '1px',
          backgroundColor: 'rgba(255, 255, 255, 0.3)',
        }}
      />

      {/* Corner handles */}
      <div
        style={{
          position: 'absolute',
          top: '-4px',
          left: '-4px',
          width: '10px',
          height: '10px',
          borderTop: '2.5px solid #fff',
          borderLeft: '2.5px solid #fff',
        }}
      />
      <div
        style={{
          position: 'absolute',
          top: '-4px',
          right: '-4px',
          width: '10px',
          height: '10px',
          borderTop: '2.5px solid #fff',
          borderRight: '2.5px solid #fff',
        }}
      />
      <div
        style={{
          position: 'absolute',
          bottom: '-4px',
          left: '-4px',
          width: '10px',
          height: '10px',
          borderBottom: '2.5px solid #fff',
          borderLeft: '2.5px solid #fff',
        }}
      />
      <div
        style={{
          position: 'absolute',
          bottom: '-4px',
          right: '-4px',
          width: '10px',
          height: '10px',
          borderBottom: '2.5px solid #fff',
          borderRight: '2.5px solid #fff',
        }}
      />
    </div>
  )
}
