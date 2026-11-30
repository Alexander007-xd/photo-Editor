import React from 'react'
import { GradingState, GradeWheel } from '../types/edit'
import { ColorWheel } from '../components/ColorWheel'
import { Slider } from '../components/Slider'

export interface GradingPanelProps {
  grading: GradingState
  onWheelChange: (
    wheel: 'shadows' | 'midtones' | 'highlights',
    field: keyof GradeWheel,
    value: number
  ) => void
  onParamChange: (param: 'blending' | 'balance', value: number) => void
  onDragStart?: () => void
  onDragEnd?: () => void
  onResetSection?: () => void
}

export function GradingPanel({
  grading,
  onWheelChange,
  onParamChange,
  onDragStart,
  onDragEnd,
  onResetSection,
}: GradingPanelProps): React.JSX.Element {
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
          Colour Grading
        </span>
        {onResetSection && (
          <button
            onClick={onResetSection}
            title="Reset Colour Grading"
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

      {/* 3 Color Wheels */}
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          gap: '8px',
          marginBottom: '16px',
        }}
      >
        <ColorWheel
          label="Shadows"
          wheel={grading.shadows}
          onChange={(field, val) => onWheelChange('shadows', field, val)}
          onDragStart={onDragStart}
          onDragEnd={onDragEnd}
        />
        <ColorWheel
          label="Midtones"
          wheel={grading.midtones}
          onChange={(field, val) => onWheelChange('midtones', field, val)}
          onDragStart={onDragStart}
          onDragEnd={onDragEnd}
        />
        <ColorWheel
          label="Highlights"
          wheel={grading.highlights}
          onChange={(field, val) => onWheelChange('highlights', field, val)}
          onDragStart={onDragStart}
          onDragEnd={onDragEnd}
        />
      </div>

      {/* Global Grading Parameters */}
      <Slider
        label="Blending"
        value={grading.blending}
        min={0}
        max={100}
        onChange={(v) => onParamChange('blending', v)}
        onDragStart={onDragStart}
        onDragEnd={onDragEnd}
      />
      <Slider
        label="Balance"
        value={grading.balance}
        min={-100}
        max={100}
        onChange={(v) => onParamChange('balance', v)}
        onDragStart={onDragStart}
        onDragEnd={onDragEnd}
      />
    </div>
  )
}
