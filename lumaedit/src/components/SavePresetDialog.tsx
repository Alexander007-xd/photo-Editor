import React, { useState } from 'react'

export interface SavePresetDialogProps {
  onSave: (name: string) => void
  onClose: () => void
}

export function SavePresetDialog({
  onSave,
  onClose,
}: SavePresetDialogProps): React.JSX.Element {
  const [name, setName] = useState('')

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!name.trim()) return
    onSave(name.trim())
    onClose()
  }

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        backgroundColor: 'rgba(0,0,0,0.6)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        zIndex: 10000,
      }}
    >
      <div
        style={{
          width: '360px',
          backgroundColor: 'var(--panel)',
          borderRadius: 'var(--radius-10)',
          padding: '24px',
          border: '1px solid var(--border)',
          boxShadow: '0 12px 40px #00000080',
          color: 'var(--text)',
        }}
      >
        <h3 style={{ margin: '0 0 16px 0', fontSize: 'var(--size-15)' }}>
          Save Current As Preset
        </h3>
        <form onSubmit={handleFormSubmit}>
          <div style={{ marginBottom: '16px' }}>
            <label
              style={{
                display: 'block',
                fontSize: 'var(--size-12)',
                color: 'var(--muted)',
                marginBottom: '6px',
              }}
            >
              Preset Name
            </label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. My Look"
              autoFocus
              style={{
                width: '100%',
                padding: '8px 12px',
                backgroundColor: 'var(--panel-2)',
                border: '1px solid var(--border)',
                borderRadius: 'var(--radius-6)',
                color: 'var(--text)',
                fontSize: 'var(--size-13)',
                outline: 'none',
              }}
            />
          </div>
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px' }}>
            <button
              type="button"
              onClick={onClose}
              style={{
                padding: '6px 14px',
                backgroundColor: 'var(--panel-2)',
                border: '1px solid var(--border)',
                borderRadius: 'var(--radius-6)',
                color: 'var(--text)',
                cursor: 'pointer',
                fontSize: 'var(--size-13)',
              }}
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={!name.trim()}
              style={{
                padding: '6px 14px',
                backgroundColor: 'var(--accent)',
                border: 'none',
                borderRadius: 'var(--radius-6)',
                color: '#fff',
                cursor: name.trim() ? 'pointer' : 'default',
                opacity: name.trim() ? 1 : 0.6,
                fontSize: 'var(--size-13)',
                fontWeight: 500,
              }}
            >
              Save
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
