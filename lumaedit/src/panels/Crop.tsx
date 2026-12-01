import React from 'react'
import { CropState, Aspect } from '../types/edit'
import {
  calculateCropForAspect,
  rotateCrop90,
  flipHorizontal,
  flipVertical,
  setStraightenAngle,
} from '../engine/cropMath'
import { Slider } from '../components/Slider'

export interface CropPanelProps {
  crop: CropState
  imageWidth?: number
  imageHeight?: number
  isCropOverlayActive?: boolean
  onToggleCropOverlay?: () => void
  onChange: (crop: CropState) => void
  onResetSection: () => void
  onDragStart?: () => void
  onDragEnd?: () => void
  embedded?: boolean
}

const ASPECTS: { id: Aspect; label: string }[] = [
  { id: 'free', label: 'Free' },
  { id: 'original', label: 'Original' },
  { id: '1:1', label: '1:1' },
  { id: '4:5', label: '4:5' },
  { id: '3:2', label: '3:2' },
  { id: '16:9', label: '16:9' },
]

export function CropPanel({
  crop,
  imageWidth = 4000,
  imageHeight = 3000,
  isCropOverlayActive = false,
  onToggleCropOverlay,
  onChange,
  onResetSection,
  onDragStart,
  onDragEnd,
  embedded = false,
}: CropPanelProps): React.JSX.Element {
  const rotated = crop.rotate90 === 90 || crop.rotate90 === 270
  const effW = rotated ? imageHeight : imageWidth
  const effH = rotated ? imageWidth : imageHeight

  const handleAspect = (aspect: Aspect) => {
    const updated = calculateCropForAspect(crop, aspect, effW, effH)
    onChange(updated)
  }

  const content = (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
      {onToggleCropOverlay && (
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <span style={{ fontSize: '11px', fontWeight: 600, color: 'var(--muted)' }}>
            Crop Frame
          </span>
          <button
            type="button"
            onClick={onToggleCropOverlay}
            aria-pressed={isCropOverlayActive}
            style={{
              padding: '4px 10px',
              backgroundColor: isCropOverlayActive ? 'var(--accent-soft)' : 'var(--panel-2)',
              color: isCropOverlayActive ? 'var(--text)' : 'var(--muted)',
              border: isCropOverlayActive ? '1px solid var(--accent)' : '1px solid var(--border)',
              borderRadius: 'var(--radius-6)',
              cursor: 'pointer',
              fontSize: '11px',
              fontWeight: 500,
            }}
          >
            {isCropOverlayActive ? 'Apply Frame' : 'Show Crop Frame'}
          </button>
        </div>
      )}

      <div>
        <div style={{ fontSize: '11px', color: 'var(--muted)', marginBottom: '6px' }}>
          Aspect Ratio
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '6px' }}>
          {ASPECTS.map((asp) => {
            const active = crop.aspect === asp.id
            return (
              <button
                key={asp.id}
                type="button"
                onClick={() => handleAspect(asp.id)}
                aria-pressed={active}
                style={{
                  padding: '6px 8px',
                  backgroundColor: active ? 'var(--accent-soft)' : 'var(--panel-2)',
                  color: active ? 'var(--text)' : 'var(--muted)',
                  border: active ? '1px solid var(--accent)' : '1px solid var(--border)',
                  borderRadius: 'var(--radius-6)',
                  cursor: 'pointer',
                  fontSize: 'var(--size-12)',
                  fontWeight: active ? 600 : 400,
                }}
              >
                {asp.label}
              </button>
            )
          })}
        </div>
      </div>

      <div>
        <div style={{ fontSize: '11px', color: 'var(--muted)', marginBottom: '6px' }}>
          Orientation
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '6px' }}>
          <button
            type="button"
            onClick={() => onChange(rotateCrop90(crop, 'ccw'))}
            style={{
              padding: '6px 4px',
              backgroundColor: 'var(--panel-2)',
              color: 'var(--text)',
              border: '1px solid var(--border)',
              borderRadius: 'var(--radius-6)',
              cursor: 'pointer',
              fontSize: '11px',
            }}
          >
            ↺ 90°
          </button>
          <button
            type="button"
            onClick={() => onChange(rotateCrop90(crop, 'cw'))}
            style={{
              padding: '6px 4px',
              backgroundColor: 'var(--panel-2)',
              color: 'var(--text)',
              border: '1px solid var(--border)',
              borderRadius: 'var(--radius-6)',
              cursor: 'pointer',
              fontSize: '11px',
            }}
          >
            ↻ 90°
          </button>
          <button
            type="button"
            onClick={() => onChange(flipHorizontal(crop))}
            aria-pressed={crop.flipH}
            style={{
              padding: '6px 4px',
              backgroundColor: crop.flipH ? 'var(--accent-soft)' : 'var(--panel-2)',
              color: crop.flipH ? 'var(--text)' : 'var(--muted)',
              border: crop.flipH ? '1px solid var(--accent)' : '1px solid var(--border)',
              borderRadius: 'var(--radius-6)',
              cursor: 'pointer',
              fontSize: '11px',
            }}
          >
            Flip H
          </button>
          <button
            type="button"
            onClick={() => onChange(flipVertical(crop))}
            aria-pressed={crop.flipV}
            style={{
              padding: '6px 4px',
              backgroundColor: crop.flipV ? 'var(--accent-soft)' : 'var(--panel-2)',
              color: crop.flipV ? 'var(--text)' : 'var(--muted)',
              border: crop.flipV ? '1px solid var(--accent)' : '1px solid var(--border)',
              borderRadius: 'var(--radius-6)',
              cursor: 'pointer',
              fontSize: '11px',
            }}
          >
            Flip V
          </button>
        </div>
      </div>

      <div style={{ borderTop: '1px solid var(--border-subtle)', paddingTop: '8px' }}>
        <Slider
          label="Straighten"
          value={crop.angle}
          min={-45}
          max={45}
          step={0.5}
          unit="°"
          onChange={(v) => onChange(setStraightenAngle(crop, v))}
          onDragStart={onDragStart}
          onDragEnd={onDragEnd}
        />
      </div>
    </div>
  )

  if (embedded) return content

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
          type="button"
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
      {content}
    </div>
  )
}
