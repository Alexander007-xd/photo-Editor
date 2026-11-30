import React from 'react'

export interface SettingsProps {
  onBack: () => void
}

export function Settings({ onBack }: SettingsProps): React.JSX.Element {
  return (
    <div
      style={{
        width: '100vw',
        height: '100vh',
        backgroundColor: 'var(--bg)',
        color: 'var(--text)',
        display: 'flex',
        flexDirection: 'column',
        padding: '24px',
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: '16px', marginBottom: '32px' }}>
        <button
          onClick={onBack}
          style={{
            background: 'none',
            border: 'none',
            color: 'var(--text)',
            cursor: 'pointer',
            fontSize: 'var(--size-15)',
          }}
        >
          ← Back
        </button>
        <h1 style={{ fontSize: 'var(--size-20)', fontWeight: 600 }}>Settings</h1>
      </div>

      <div style={{ maxWidth: '600px', display: 'flex', flexDirection: 'column', gap: '24px' }}>
        <div
          style={{
            backgroundColor: 'var(--panel)',
            padding: '16px',
            borderRadius: 'var(--radius-6)',
            border: '1px solid var(--border)',
          }}
        >
          <h2 style={{ fontSize: 'var(--size-15)', marginBottom: '8px' }}>About</h2>
          <p style={{ color: 'var(--muted)', fontSize: 'var(--size-13)' }}>
            LumaEdit v0.1.0 — Lightweight GPU-accelerated photo editor.
          </p>
        </div>
      </div>
    </div>
  )
}
