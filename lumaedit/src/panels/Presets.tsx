import React, { useEffect, useState } from 'react'
import { Preset } from '../types/edit'
import { listPresets, savePreset, deletePreset } from '../ipc'
import { SavePresetDialog } from '../components/SavePresetDialog'

export interface PresetsPanelProps {
  currentEditState: {
    basic: any
    curves: any
    hsl: any
    grading: any
    lut: any
    effects: any
  }
  onApplyPreset: (preset: Preset) => void
  onResetSection: () => void
}

export function PresetsPanel({
  currentEditState,
  onApplyPreset,
  onResetSection,
}: PresetsPanelProps): React.JSX.Element {
  const [presets, setPresets] = useState<Preset[]>([])
  const [showSaveDialog, setShowSaveDialog] = useState(false)

  const loadPresets = async () => {
    const list = await listPresets()
    setPresets(list)
  }

  useEffect(() => {
    loadPresets()
  }, [])

  const handleSaveNewPreset = async (name: string) => {
    const id = name.toLowerCase().replace(/[^a-z0-9]/g, '-')
    const newPreset: Preset = {
      id,
      name,
      builtin: false,
      data: {
        basic: { ...currentEditState.basic },
        curves: { ...currentEditState.curves },
        hsl: { ...currentEditState.hsl },
        grading: { ...currentEditState.grading },
        lut: { ...currentEditState.lut },
        effects: { ...currentEditState.effects },
      },
    }
    await savePreset(newPreset)
    await loadPresets()
  }

  const handleDelete = async (id: string, builtin: boolean) => {
    if (builtin) {
      alert('Cannot delete built-in preset')
      return
    }
    await deletePreset(id)
    await loadPresets()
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
        <span style={{ fontWeight: 600, fontSize: 'var(--size-15)' }}>Presets</span>
        <div style={{ display: 'flex', gap: '8px' }}>
          <button
            onClick={() => setShowSaveDialog(true)}
            style={{
              background: 'none',
              border: 'none',
              color: 'var(--accent)',
              cursor: 'pointer',
              fontSize: 'var(--size-12)',
              fontWeight: 500,
            }}
          >
            + Save Current
          </button>
          <button
            onClick={onResetSection}
            style={{
              background: 'none',
              border: 'none',
              color: 'var(--muted)',
              cursor: 'pointer',
              fontSize: 'var(--size-12)',
            }}
            title="Reset Edits"
          >
            Reset
          </button>
        </div>
      </div>

      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(2, 1fr)',
          gap: '6px',
          maxHeight: '180px',
          overflowY: 'auto',
        }}
      >
        {presets.map((preset) => (
          <div
            key={preset.id}
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              backgroundColor: 'var(--panel)',
              padding: '6px 8px',
              borderRadius: 'var(--radius-6)',
              border: '1px solid var(--border)',
              fontSize: 'var(--size-12)',
            }}
          >
            <button
              onClick={() => onApplyPreset(preset)}
              style={{
                background: 'none',
                border: 'none',
                color: 'var(--text)',
                cursor: 'pointer',
                textAlign: 'left',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                whiteSpace: 'nowrap',
                flex: 1,
              }}
              title={preset.name}
            >
              {preset.name}
            </button>
            {!preset.builtin && (
              <button
                onClick={() => handleDelete(preset.id, preset.builtin)}
                style={{
                  background: 'none',
                  border: 'none',
                  color: 'var(--danger)',
                  cursor: 'pointer',
                  fontSize: 'var(--size-11)',
                  padding: '0 2px',
                }}
                title="Delete custom preset"
              >
                ✕
              </button>
            )}
          </div>
        ))}
      </div>

      {showSaveDialog && (
        <SavePresetDialog
          onSave={handleSaveNewPreset}
          onClose={() => setShowSaveDialog(false)}
        />
      )}
    </div>
  )
}
