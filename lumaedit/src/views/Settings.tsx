import React, { useEffect, useRef, useState } from 'react'
import { listLuts } from '../ipc'
import { clearAllBrowserEdits, importBrowserLutContent } from '../ipc/browserStore'
import { parseCube } from '../engine/lut'

export interface SettingsProps {
  defaultExportFormat?: 'jpeg' | 'png' | 'webp'
  defaultExportQuality?: number
  onChangeExportDefaults?: (format: 'jpeg' | 'png' | 'webp', quality: number) => void
  onNotify?: (msg: string) => void
  onError?: (msg: string) => void
  onBack: () => void
}

export function Settings({
  defaultExportFormat = 'jpeg',
  defaultExportQuality = 92,
  onChangeExportDefaults,
  onNotify,
  onError,
  onBack,
}: SettingsProps): React.JSX.Element {
  const [luts, setLuts] = useState<string[]>([])
  const fileInputRef = useRef<HTMLInputElement | null>(null)

  useEffect(() => {
    listLuts().then(setLuts)
  }, [])

  const handleImportLut = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    try {
      const content = await file.text()
      parseCube(content)
      const id = importBrowserLutContent(file.name, content)
      setLuts(await listLuts())
      onNotify?.(`Imported LUT: ${id}`)
    } catch (err) {
      onError?.(`Invalid .cube LUT: ${err instanceof Error ? err.message : String(err)}`)
    }
  }

  const handleClearEdits = () => {
    clearAllBrowserEdits()
    onNotify?.('Cleared saved photo edit history')
  }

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
        overflowY: 'auto',
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: '16px', marginBottom: '28px' }}>
        <button
          type="button"
          onClick={onBack}
          style={{
            background: 'var(--panel)',
            border: '1px solid var(--border)',
            borderRadius: 'var(--radius-6)',
            padding: '6px 12px',
            color: 'var(--text)',
            cursor: 'pointer',
            fontSize: 'var(--size-13)',
          }}
        >
          ← Back
        </button>
        <h1 style={{ fontSize: 'var(--size-20)', fontWeight: 600 }}>Settings</h1>
      </div>

      <div style={{ maxWidth: '600px', display: 'flex', flexDirection: 'column', gap: '16px' }}>
        {/* Export Defaults */}
        {onChangeExportDefaults && (
          <section
            style={{
              backgroundColor: 'var(--panel)',
              padding: '16px',
              borderRadius: 'var(--radius-6)',
              border: '1px solid var(--border)',
              display: 'flex',
              flexDirection: 'column',
              gap: '12px',
            }}
          >
            <h2 style={{ fontSize: 'var(--size-15)', fontWeight: 600 }}>Export Defaults</h2>
            <div style={{ display: 'flex', gap: '8px' }}>
              {(['jpeg', 'png', 'webp'] as const).map((fmt) => (
                <button
                  key={fmt}
                  type="button"
                  onClick={() => onChangeExportDefaults(fmt, defaultExportQuality)}
                  style={{
                    padding: '6px 14px',
                    borderRadius: 'var(--radius-6)',
                    border:
                      defaultExportFormat === fmt
                        ? '1px solid var(--accent)'
                        : '1px solid var(--border)',
                    backgroundColor:
                      defaultExportFormat === fmt ? 'var(--accent-soft)' : 'var(--panel-2)',
                    color: 'var(--text)',
                    cursor: 'pointer',
                    textTransform: 'uppercase',
                    fontSize: 'var(--size-12)',
                    fontWeight: defaultExportFormat === fmt ? 600 : 400,
                  }}
                >
                  {fmt}
                </button>
              ))}
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 'var(--size-12)' }}>
                <label htmlFor="settings-export-quality" style={{ color: 'var(--muted)' }}>
                  Default JPEG / WebP Quality
                </label>
                <span style={{ fontVariantNumeric: 'tabular-nums' }}>{defaultExportQuality}%</span>
              </div>
              <input
                id="settings-export-quality"
                type="range"
                min={10}
                max={100}
                value={defaultExportQuality}
                onChange={(e) =>
                  onChangeExportDefaults(defaultExportFormat, parseInt(e.target.value, 10))
                }
                style={{ accentColor: 'var(--accent)', width: '100%' }}
              />
            </div>
          </section>
        )}

        {/* LUT Library */}
        <section
          style={{
            backgroundColor: 'var(--panel)',
            padding: '16px',
            borderRadius: 'var(--radius-6)',
            border: '1px solid var(--border)',
            display: 'flex',
            flexDirection: 'column',
            gap: '10px',
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <h2 style={{ fontSize: 'var(--size-15)', fontWeight: 600 }}>3D LUT Library</h2>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              style={{
                padding: '6px 12px',
                backgroundColor: 'var(--accent)',
                border: 'none',
                borderRadius: 'var(--radius-6)',
                color: '#fff',
                cursor: 'pointer',
                fontSize: 'var(--size-12)',
                fontWeight: 500,
              }}
            >
              Import .cube LUT
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept=".cube"
              onChange={handleImportLut}
              style={{ display: 'none' }}
            />
          </div>
          <p style={{ color: 'var(--muted)', fontSize: 'var(--size-12)' }}>
            {luts.length} 3D LUTs available in session ({luts.map((l) => l.replace(/\.cube$/i, '')).join(', ')})
          </p>
        </section>

        {/* Session Storage */}
        <section
          style={{
            backgroundColor: 'var(--panel)',
            padding: '16px',
            borderRadius: 'var(--radius-6)',
            border: '1px solid var(--border)',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: '12px',
          }}
        >
          <div>
            <h2 style={{ fontSize: 'var(--size-15)', fontWeight: 600, marginBottom: '4px' }}>
              Non-Destructive Edit Storage
            </h2>
            <p style={{ color: 'var(--muted)', fontSize: 'var(--size-12)' }}>
              Photo adjustments are saved automatically in browser storage.
            </p>
          </div>
          <button
            type="button"
            onClick={handleClearEdits}
            style={{
              padding: '6px 12px',
              backgroundColor: 'var(--panel-2)',
              border: '1px solid var(--border)',
              borderRadius: 'var(--radius-6)',
              color: 'var(--danger)',
              cursor: 'pointer',
              fontSize: 'var(--size-12)',
              whiteSpace: 'nowrap',
            }}
          >
            Clear Saved Edits
          </button>
        </section>

        {/* About */}
        <section
          style={{
            backgroundColor: 'var(--panel)',
            padding: '16px',
            borderRadius: 'var(--radius-6)',
            border: '1px solid var(--border)',
          }}
        >
          <h2 style={{ fontSize: 'var(--size-15)', fontWeight: 600, marginBottom: '8px' }}>
            About
          </h2>
          <p style={{ color: 'var(--muted)', fontSize: 'var(--size-13)' }}>
            LumaEdit — WebGL2 non-destructive photo editor & color grading workspace.
          </p>
          <p style={{ color: 'var(--muted)', fontSize: 'var(--size-12)', marginTop: '6px' }}>
            Shortcuts: Ctrl+O Open · Ctrl+Z / Ctrl+Y Undo/Redo · Ctrl+E Export · Hold \ Before/After · 0 Fit · 1 2× Zoom
          </p>
        </section>
      </div>
    </div>
  )
}
