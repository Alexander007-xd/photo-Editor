import React, { useEffect, useState } from 'react'
import { EditState, Preset } from '../types/edit'
import { listPresets, savePreset, deletePreset } from '../ipc'
import { SavePresetDialog } from '../components/SavePresetDialog'

export interface PresetsPanelProps {
  currentEditState: Pick<
    EditState,
    'basic' | 'curves' | 'hsl' | 'grading' | 'lut' | 'effects'
  >
  onApplyPreset: (preset: Preset) => void
  onResetSection: () => void
  onNotify?: (msg: string) => void
  embedded?: boolean
}

export function PresetsPanel({
  currentEditState,
  onApplyPreset,
  onResetSection,
  onNotify,
  embedded = false,
}: PresetsPanelProps): React.JSX.Element {
  const [presets, setPresets] = useState<Preset[]>([])
  const [activePresetId, setActivePresetId] = useState<string | null>(null)
  const [showSaveDialog, setShowSaveDialog] = useState(false)

  const loadPresets = async () => {
    const list = await listPresets()
    setPresets(list)
  }

  useEffect(() => {
    loadPresets()
  }, [])

  const handleSaveNewPreset = async (name: string) => {
    const id = `${name.toLowerCase().replace(/[^a-z0-9]/g, '-')}-${Date.now().toString(36)}`
    const newPreset: Preset = {
      id,
      name,
      builtin: false,
      data: {
        basic: { ...currentEditState.basic },
        curves: {
          master: currentEditState.curves.master.map((p) => ({ ...p })),
          red: currentEditState.curves.red.map((p) => ({ ...p })),
          green: currentEditState.curves.green.map((p) => ({ ...p })),
          blue: currentEditState.curves.blue.map((p) => ({ ...p })),
        },
        hsl: JSON.parse(JSON.stringify(currentEditState.hsl)),
        grading: {
          shadows: { ...currentEditState.grading.shadows },
          midtones: { ...currentEditState.grading.midtones },
          highlights: { ...currentEditState.grading.highlights },
          blending: currentEditState.grading.blending,
          balance: currentEditState.grading.balance,
        },
        lut: { ...currentEditState.lut },
        effects: { ...currentEditState.effects },
      },
    }
    await savePreset(newPreset)
    await loadPresets()
    setActivePresetId(id)
    onNotify?.(`Saved preset "${name}"`)
  }

  const handleDelete = async (id: string, builtin: boolean) => {
    if (builtin) return
    await deletePreset(id)
    if (activePresetId === id) setActivePresetId(null)
    await loadPresets()
    onNotify?.('Deleted custom preset')
  }

  const content = (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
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
          Saved Presets
        </span>
        <div style={{ display: 'flex', gap: '10px', alignItems: 'center' }}>
          <button
            type="button"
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
            + Save Look
          </button>
          {embedded && (
            <button
              type="button"
              onClick={() => {
                setActivePresetId(null)
                onResetSection()
              }}
              style={{
                background: 'none',
                border: 'none',
                color: 'var(--muted)',
                cursor: 'pointer',
                fontSize: '11px',
              }}
            >
              Reset All
            </button>
          )}
        </div>
      </div>

      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(2, 1fr)',
          gap: '6px',
        }}
      >
        {presets.map((preset) => {
          const isActive = activePresetId === preset.id
          return (
            <div
              key={preset.id}
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                backgroundColor: isActive ? 'var(--accent-soft)' : 'var(--panel-2)',
                padding: '7px 9px',
                borderRadius: 'var(--radius-6)',
                border: isActive ? '1px solid var(--accent)' : '1px solid var(--border)',
                fontSize: 'var(--size-12)',
                minWidth: 0,
              }}
            >
              <button
                type="button"
                onClick={() => {
                  setActivePresetId(preset.id)
                  onApplyPreset(preset)
                }}
                style={{
                  background: 'none',
                  border: 'none',
                  color: 'var(--text)',
                  fontWeight: isActive ? 600 : 400,
                  cursor: 'pointer',
                  textAlign: 'left',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  whiteSpace: 'nowrap',
                  flex: 1,
                  minWidth: 0,
                }}
                title={preset.name}
              >
                {preset.name}
              </button>
              {!preset.builtin && (
                <button
                  type="button"
                  aria-label={`Delete preset ${preset.name}`}
                  onClick={() => handleDelete(preset.id, preset.builtin)}
                  style={{
                    background: 'none',
                    border: 'none',
                    color: 'var(--danger)',
                    cursor: 'pointer',
                    fontSize: '11px',
                    padding: '0 2px',
                    marginLeft: '4px',
                    flexShrink: 0,
                  }}
                  title="Delete custom preset"
                >
                  ✕
                </button>
              )}
            </div>
          )
        })}
      </div>

      {showSaveDialog && (
        <SavePresetDialog
          onSave={handleSaveNewPreset}
          onClose={() => setShowSaveDialog(false)}
        />
      )}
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
        <span style={{ fontWeight: 600, fontSize: 'var(--size-15)' }}>Presets</span>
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
          title="Reset Edits"
        >
          Reset
        </button>
      </div>
      {content}
    </div>
  )
}
