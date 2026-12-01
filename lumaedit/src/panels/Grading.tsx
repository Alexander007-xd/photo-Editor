import React, { useState } from 'react'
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
  embedded?: boolean
}

type WheelFocus = 'all' | 'shadows' | 'midtones' | 'highlights'

export function GradingPanel({
  grading,
  onWheelChange,
  onParamChange,
  onDragStart,
  onDragEnd,
  onResetSection,
  embedded = false,
}: GradingPanelProps): React.JSX.Element {
  const [focus, setFocus] = useState<WheelFocus>('all')

  const content = (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
      {embedded && (
        <div
          style={{
            display: 'flex',
            backgroundColor: 'var(--panel-2)',
            padding: '2px',
            borderRadius: 'var(--radius-6)',
            border: '1px solid var(--border)',
            gap: '2px',
          }}
        >
          {(
            [
              { id: 'all', label: 'All 3' },
              { id: 'shadows', label: 'Shadows' },
              { id: 'midtones', label: 'Midtones' },
              { id: 'highlights', label: 'Highlights' },
            ] as { id: WheelFocus; label: string }[]
          ).map((item) => {
            const active = focus === item.id
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setFocus(item.id)}
                aria-pressed={active}
                style={{
                  flex: 1,
                  padding: '4px 6px',
                  borderRadius: 'var(--radius-4)',
                  border: 'none',
                  backgroundColor: active ? 'var(--panel-3)' : 'transparent',
                  color: active ? 'var(--text)' : 'var(--muted)',
                  fontSize: '11px',
                  fontWeight: active ? 600 : 400,
                  cursor: 'pointer',
                  whiteSpace: 'nowrap',
                }}
              >
                {item.label}
              </button>
            )
          })}
        </div>
      )}

      {focus === 'all' ? (
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            gap: '10px',
            paddingTop: '4px',
          }}
        >
          <ColorWheel
            label="Shadows"
            size={84}
            wheel={grading.shadows}
            onChange={(field, val) => onWheelChange('shadows', field, val)}
            onDragStart={onDragStart}
            onDragEnd={onDragEnd}
          />
          <ColorWheel
            label="Midtones"
            size={84}
            wheel={grading.midtones}
            onChange={(field, val) => onWheelChange('midtones', field, val)}
            onDragStart={onDragStart}
            onDragEnd={onDragEnd}
          />
          <ColorWheel
            label="Highlights"
            size={84}
            wheel={grading.highlights}
            onChange={(field, val) => onWheelChange('highlights', field, val)}
            onDragStart={onDragStart}
            onDragEnd={onDragEnd}
          />
        </div>
      ) : (
        <div style={{ display: 'flex', justifyContent: 'center', padding: '6px 0' }}>
          <ColorWheel
            label={
              focus === 'shadows'
                ? 'Shadows'
                : focus === 'midtones'
                  ? 'Midtones'
                  : 'Highlights'
            }
            size={156}
            wheel={grading[focus]}
            onChange={(field, val) => onWheelChange(focus, field, val)}
            onDragStart={onDragStart}
            onDragEnd={onDragEnd}
          />
        </div>
      )}

      <div style={{ borderTop: '1px solid var(--border-subtle)', paddingTop: '8px' }}>
        <Slider
          label="Blending"
          value={grading.blending}
          min={0}
          max={100}
          defaultValue={50}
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
          Colour Grading
        </span>
        {onResetSection && (
          <button
            type="button"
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
      {content}
    </div>
  )
}
