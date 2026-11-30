import React, { useEffect, useState } from 'react'
import { LutState } from '../types/edit'
import { Slider } from '../components/Slider'
import { listLuts } from '../ipc'

export interface LutPanelProps {
  lut: LutState
  onChange: (lutId: string | null, intensity: number) => void
  onResetSection?: () => void
}

export function LutPanel({ lut, onChange, onResetSection }: LutPanelProps): React.JSX.Element {
  const [luts, setLuts] = useState<string[]>([])

  useEffect(() => {
    listLuts().then(setLuts)
  }, [])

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
          LUT
        </span>
        {onResetSection && (
          <button
            onClick={onResetSection}
            title="Reset LUT"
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

      <div style={{ marginBottom: '12px' }}>
        <label
          style={{
            display: 'block',
            fontSize: 'var(--size-12)',
            color: 'var(--muted)',
            marginBottom: '4px',
          }}
        >
          Select LUT
        </label>
        <select
          value={lut.lutId || ''}
          onChange={(e) => onChange(e.target.value || null, lut.intensity)}
          style={{
            width: '100%',
            padding: '6px 8px',
            backgroundColor: 'var(--panel-2)',
            color: 'var(--text)',
            border: '1px solid var(--border)',
            borderRadius: 'var(--radius-6)',
            fontSize: 'var(--size-13)',
          }}
        >
          <option value="">None (Identity)</option>
          {luts.map((id) => (
            <option key={id} value={id}>
              {id}
            </option>
          ))}
        </select>
      </div>

      <Slider
        label="Intensity"
        value={lut.intensity}
        min={0}
        max={100}
        onChange={(v) => onChange(lut.lutId, v)}
      />
    </div>
  )
}
