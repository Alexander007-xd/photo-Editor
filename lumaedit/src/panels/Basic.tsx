import React from 'react'
import { BasicAdjustments } from '../types/edit'
import { Slider } from '../components/Slider'

export interface BasicPanelProps {
  basic: BasicAdjustments
  onChange: (field: keyof BasicAdjustments, value: number) => void
  onDragStart?: () => void
  onDragEnd?: () => void
  onResetSection?: () => void
}

export function BasicPanel({
  basic,
  onChange,
  onDragStart,
  onDragEnd,
  onResetSection,
}: BasicPanelProps): React.JSX.Element {
  return (
    <div
      style={{
        backgroundColor: 'var(--panel)',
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
          marginBottom: '12px',
        }}
      >
        <span style={{ fontSize: 'var(--size-15)', fontWeight: 600, color: 'var(--text)' }}>
          Basic
        </span>
        {onResetSection && (
          <button
            onClick={onResetSection}
            title="Reset Basic adjustments"
            style={{
              background: 'none',
              border: 'none',
              color: 'var(--muted)',
              cursor: 'pointer',
              fontSize: 'var(--size-12)',
            }}
          >
            Reset
          </button>
        )}
      </div>

      <Slider
        label="Temperature"
        value={basic.temperature}
        min={-100}
        max={100}
        onChange={(v) => onChange('temperature', v)}
        onDragStart={onDragStart}
        onDragEnd={onDragEnd}
      />
      <Slider
        label="Tint"
        value={basic.tint}
        min={-100}
        max={100}
        onChange={(v) => onChange('tint', v)}
        onDragStart={onDragStart}
        onDragEnd={onDragEnd}
      />
      <Slider
        label="Exposure"
        value={basic.exposure}
        min={-5}
        max={5}
        step={0.01}
        unit=" EV"
        onChange={(v) => onChange('exposure', v)}
        onDragStart={onDragStart}
        onDragEnd={onDragEnd}
      />
      <Slider
        label="Contrast"
        value={basic.contrast}
        min={-100}
        max={100}
        onChange={(v) => onChange('contrast', v)}
        onDragStart={onDragStart}
        onDragEnd={onDragEnd}
      />
      <Slider
        label="Highlights"
        value={basic.highlights}
        min={-100}
        max={100}
        onChange={(v) => onChange('highlights', v)}
        onDragStart={onDragStart}
        onDragEnd={onDragEnd}
      />
      <Slider
        label="Shadows"
        value={basic.shadows}
        min={-100}
        max={100}
        onChange={(v) => onChange('shadows', v)}
        onDragStart={onDragStart}
        onDragEnd={onDragEnd}
      />
      <Slider
        label="Whites"
        value={basic.whites}
        min={-100}
        max={100}
        onChange={(v) => onChange('whites', v)}
        onDragStart={onDragStart}
        onDragEnd={onDragEnd}
      />
      <Slider
        label="Blacks"
        value={basic.blacks}
        min={-100}
        max={100}
        onChange={(v) => onChange('blacks', v)}
        onDragStart={onDragStart}
        onDragEnd={onDragEnd}
      />
      <Slider
        label="Saturation"
        value={basic.saturation}
        min={-100}
        max={100}
        onChange={(v) => onChange('saturation', v)}
        onDragStart={onDragStart}
        onDragEnd={onDragEnd}
      />
      <Slider
        label="Vibrance"
        value={basic.vibrance}
        min={-100}
        max={100}
        onChange={(v) => onChange('vibrance', v)}
        onDragStart={onDragStart}
        onDragEnd={onDragEnd}
      />
    </div>
  )
}
