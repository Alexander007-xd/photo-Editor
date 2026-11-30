import React from 'react'
import { EffectsState } from '../types/edit'
import { Slider } from '../components/Slider'

export interface EffectsPanelProps {
  effects: EffectsState
  onChange: (field: keyof EffectsState, value: number) => void
  onDragStart?: () => void
  onDragEnd?: () => void
  onResetSection?: () => void
}

export function EffectsPanel({
  effects,
  onChange,
  onDragStart,
  onDragEnd,
  onResetSection,
}: EffectsPanelProps): React.JSX.Element {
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
          Effects
        </span>
        {onResetSection && (
          <button
            onClick={onResetSection}
            title="Reset Effects"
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
        label="Vignette Amount"
        value={effects.vignetteAmount}
        min={-100}
        max={100}
        onChange={(v) => onChange('vignetteAmount', v)}
        onDragStart={onDragStart}
        onDragEnd={onDragEnd}
      />
      <Slider
        label="Vignette Midpoint"
        value={effects.vignetteMidpoint}
        min={0}
        max={100}
        onChange={(v) => onChange('vignetteMidpoint', v)}
        onDragStart={onDragStart}
        onDragEnd={onDragEnd}
      />
    </div>
  )
}
