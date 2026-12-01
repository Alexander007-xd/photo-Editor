import React from 'react'
import { BasicAdjustments } from '../types/edit'
import { Slider } from '../components/Slider'

export interface BasicPanelProps {
  basic: BasicAdjustments
  onChange: (field: keyof BasicAdjustments, value: number) => void
  onAutoEnhance?: () => void
  onDragStart?: () => void
  onDragEnd?: () => void
  onResetSection?: () => void
  embedded?: boolean
}

function GroupLabel({ title }: { title: string }): React.JSX.Element {
  return (
    <div
      style={{
        fontSize: '11px',
        fontWeight: 600,
        color: 'var(--muted)',
        letterSpacing: '0.02em',
        padding: '8px 0 4px 0',
        borderTop: '1px solid var(--border-subtle)',
        marginTop: '4px',
      }}
    >
      {title}
    </div>
  )
}

export function BasicPanel({
  basic,
  onChange,
  onAutoEnhance,
  onDragStart,
  onDragEnd,
  onResetSection,
  embedded = false,
}: BasicPanelProps): React.JSX.Element {
  const content = (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          marginBottom: '6px',
        }}
      >
        <span style={{ fontSize: '11px', fontWeight: 600, color: 'var(--muted)' }}>
          White Balance
        </span>
        {onAutoEnhance && (
          <button
            type="button"
            onClick={onAutoEnhance}
            style={{
              padding: '4px 10px',
              backgroundColor: 'var(--panel-2)',
              border: '1px solid var(--border)',
              borderRadius: 'var(--radius-6)',
              color: 'var(--text)',
              cursor: 'pointer',
              fontSize: '11px',
              fontWeight: 500,
            }}
          >
            Auto Tone
          </button>
        )}
      </div>

      <Slider
        label="Temperature"
        value={basic.temperature}
        min={-100}
        max={100}
        trackGradient="linear-gradient(90deg, #3B82F6 0%, #52525B 50%, #F59E0B 100%)"
        onChange={(v) => onChange('temperature', v)}
        onDragStart={onDragStart}
        onDragEnd={onDragEnd}
      />
      <Slider
        label="Tint"
        value={basic.tint}
        min={-100}
        max={100}
        trackGradient="linear-gradient(90deg, #22C55E 0%, #52525B 50%, #D946EF 100%)"
        onChange={(v) => onChange('tint', v)}
        onDragStart={onDragStart}
        onDragEnd={onDragEnd}
      />

      <GroupLabel title="Light" />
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

      <GroupLabel title="Presence" />
      <Slider
        label="Vibrance"
        value={basic.vibrance}
        min={-100}
        max={100}
        onChange={(v) => onChange('vibrance', v)}
        onDragStart={onDragStart}
        onDragEnd={onDragEnd}
      />
      <Slider
        label="Saturation"
        value={basic.saturation}
        min={-100}
        max={100}
        trackGradient="linear-gradient(90deg, #52525B 0%, #6B7280 48%, #EF4444 74%, #3B82F6 100%)"
        onChange={(v) => onChange('saturation', v)}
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
          Basic
        </span>
        {onResetSection && (
          <button
            type="button"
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
      {content}
    </div>
  )
}
