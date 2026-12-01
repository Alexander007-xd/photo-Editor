import React from 'react'
import { EffectsState } from '../types/edit'
import { Slider } from '../components/Slider'

export interface EffectsPanelProps {
  effects: EffectsState
  onChange: (field: keyof EffectsState, value: number) => void
  onDragStart?: () => void
  onDragEnd?: () => void
  onResetSection?: () => void
  embedded?: boolean
}

export function EffectsPanel({
  effects,
  onChange,
  onDragStart,
  onDragEnd,
  onResetSection,
  embedded = false,
}: EffectsPanelProps): React.JSX.Element {
  const isModified = effects.vignetteAmount !== 0 || effects.vignetteMidpoint !== 50

  const content = (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
      {embedded && (
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            marginBottom: '6px',
          }}
        >
          <span
            style={{
              fontSize: '11px',
              fontWeight: 600,
              letterSpacing: '0.04em',
              textTransform: 'uppercase',
              color: 'var(--muted)',
            }}
          >
            Optics &amp; Vignette
          </span>
          {onResetSection && isModified && (
            <button
              type="button"
              onClick={onResetSection}
              title="Reset Vignette"
              style={{
                background: 'none',
                border: 'none',
                color: 'var(--muted)',
                cursor: 'pointer',
                fontSize: '11px',
              }}
            >
              Reset
            </button>
          )}
        </div>
      )}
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
        defaultValue={50}
        onChange={(v) => onChange('vignetteMidpoint', v)}
        onDragStart={onDragStart}
        onDragEnd={onDragEnd}
      />
    </div>
  )

  if (embedded) return content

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
            type="button"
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
      {content}
    </div>
  )
}
