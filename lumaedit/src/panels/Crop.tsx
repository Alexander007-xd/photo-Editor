import React from 'react'
import { CropState, Aspect } from '../types/edit'
import {
  calculateCropForAspect,
  rotateCrop90,
  flipHorizontal,
  flipVertical,
  setStraightenAngle,
} from '../engine/cropMath'

export interface CropPanelProps {
  crop: CropState
  imageWidth?: number
  imageHeight?: number
  onChange: (crop: CropState) => void
  onResetSection: () => void
}

const ASPECTS: Aspect[] = ['free', 'original', '1:1', '4:5', '3:2', '16:9']

export function CropPanel({
  crop,
  imageWidth = 4000,
  imageHeight = 3000,
  onChange,
  onResetSection,
}: CropPanelProps): React.JSX.Element {
  const handleAspect = (aspect: Aspect) => {
    const updated = calculateCropForAspect(crop, aspect, imageWidth, imageHeight)
    onChange(updated)
  }

  return (
    <div
      style={{
        backgroundColor: 'var(--panel-2)',
        borderRadius: 'var(--radius-6)',
        padding: '12px',
        marginBottom: '12px',
        border: '1px solid var(--border)',
      }}
    >
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          marginBottom: '8px',
        }}
      >
        <span style={{ fontWeight: 600, fontSize: 'var(--size-15)' }}>Crop & Geometry</span>
        <button
          onClick={onResetSection}
          style={{
            background: 'none',
            border: 'none',
            color: 'var(--muted)',
            cursor: 'pointer',
            fontSize: 'var(--size-12)',
          }}
          title="Reset Crop"
        >
          Reset
        </button>
      </div>

      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px', marginBottom: '10px' }}>
        {ASPECTS.map((asp) => (
          <button
            key={asp}
            onClick={() => handleAspect(asp)}
            style={{
              padding: '4px 8px',
              backgroundColor: crop.aspect === asp ? 'var(--accent)' : 'var(--panel)',
              color: crop.aspect === asp ? '#fff' : 'var(--text)',
              border: '1px solid var(--border)',
              borderRadius: 'var(--radius-6)',
              cursor: 'pointer',
              fontSize: 'var(--size-12)',
              textTransform: 'capitalize',
            }}
          >
            {asp}
          </button>
        ))}
      </div>

      <div style={{ display: 'flex', gap: '8px', marginBottom: '10px' }}>
        <button
          onClick={() => onChange(rotateCrop90(crop, 'cw'))}
          style={{
            flex: 1,
            padding: '6px',
            backgroundColor: 'var(--panel)',
            color: 'var(--text)',
            border: '1px solid var(--border)',
            borderRadius: 'var(--radius-6)',
            cursor: 'pointer',
            fontSize: 'var(--size-12)',
          }}
        >
          Rotate 90°
        </button>
        <button
          onClick={() => onChange(flipHorizontal(crop))}
          style={{
            flex: 1,
            padding: '6px',
            backgroundColor: crop.flipH ? 'var(--accent)' : 'var(--panel)',
            color: crop.flipH ? '#fff' : 'var(--text)',
            border: '1px solid var(--border)',
            borderRadius: 'var(--radius-6)',
            cursor: 'pointer',
            fontSize: 'var(--size-12)',
          }}
        >
          Flip H
        </button>
        <button
          onClick={() => onChange(flipVertical(crop))}
          style={{
            flex: 1,
            padding: '6px',
            backgroundColor: crop.flipV ? 'var(--accent)' : 'var(--panel)',
            color: crop.flipV ? '#fff' : 'var(--text)',
            border: '1px solid var(--border)',
            borderRadius: 'var(--radius-6)',
            cursor: 'pointer',
            fontSize: 'var(--size-12)',
          }}
        >
          Flip V
        </button>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 'var(--size-12)' }}>
          <span>Straighten</span>
          <span>{crop.angle}°</span>
        </div>
        <input
          type="range"
          min={-45}
          max={45}
          step={0.5}
          value={crop.angle}
          onChange={(e) => onChange(setStraightenAngle(crop, parseFloat(e.target.value)))}
          style={{ width: '100%', accentColor: 'var(--accent)' }}
        />
      </div>
    </div>
  )
}
