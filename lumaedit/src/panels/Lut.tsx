import React, { useEffect, useRef, useState } from 'react'
import { LutState } from '../types/edit'
import { Slider } from '../components/Slider'
import { listLuts } from '../ipc'
import { importBrowserLutContent } from '../ipc/browserStore'
import { parseCube } from '../engine/lut'
import { renderLutPreviewDataUrls } from '../engine/renderer'

export interface LutPanelProps {
  lut: LutState
  imageBitmap?: ImageBitmap | null
  onChange: (lutId: string | null, intensity: number) => void
  onResetSection?: () => void
  onDragStart?: () => void
  onDragEnd?: () => void
  onNotify?: (msg: string) => void
  onError?: (msg: string) => void
  embedded?: boolean
}

export function LutPanel({
  lut,
  imageBitmap = null,
  onChange,
  onResetSection,
  onDragStart,
  onDragEnd,
  onNotify,
  onError,
  embedded = false,
}: LutPanelProps): React.JSX.Element {
  const [luts, setLuts] = useState<string[]>([])
  const [previews, setPreviews] = useState<Record<string, string>>({})
  const fileInputRef = useRef<HTMLInputElement | null>(null)

  const refreshLuts = () => {
    listLuts().then(setLuts)
  }

  useEffect(() => {
    refreshLuts()
  }, [])

  // Render real live thumbnails of the active photo across every available 3D LUT
  useEffect(() => {
    if (!imageBitmap || luts.length === 0) return
    let cancelled = false
    void renderLutPreviewDataUrls(imageBitmap, luts, 144, 96)
      .then((urls) => {
        if (!cancelled) setPreviews(urls)
      })
      .catch(() => {
        // Silently skip preview thumbnails if WebGL context unavailable
      })
    return () => {
      cancelled = true
    }
  }, [imageBitmap, luts])

  const handleImportCube = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return

    try {
      const text = await file.text()
      parseCube(text)
      const id = importBrowserLutContent(file.name, text)
      refreshLuts()
      onChange(id, lut.intensity)
      onNotify?.(`Imported LUT: ${id}`)
    } catch (err) {
      onError?.(`Invalid .cube LUT: ${err instanceof Error ? err.message : String(err)}`)
    }
  }

  const content = (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
        }}
      >
        <span style={{ fontSize: '11px', fontWeight: 600, color: 'var(--muted)' }}>
          3D LUT Looks
        </span>
        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          style={{
            background: 'none',
            border: 'none',
            color: 'var(--accent)',
            cursor: 'pointer',
            fontSize: 'var(--size-12)',
            fontWeight: 500,
          }}
        >
          + Import .cube
        </button>
        <input
          ref={fileInputRef}
          type="file"
          accept=".cube"
          onChange={handleImportCube}
          style={{ display: 'none' }}
        />
      </div>

      {/* Live Visual Look Grid */}
      <div
        role="radiogroup"
        aria-label="3D LUT Presets"
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(2, 1fr)',
          gap: '8px',
        }}
      >
        {/* Original / None card */}
        <button
          type="button"
          role="radio"
          aria-checked={lut.lutId === null}
          onClick={() => onChange(null, lut.intensity)}
          style={{
            backgroundColor: lut.lutId === null ? 'var(--accent-soft)' : 'var(--panel-2)',
            border:
              lut.lutId === null ? '1px solid var(--accent)' : '1px solid var(--border)',
            borderRadius: 'var(--radius-6)',
            overflow: 'hidden',
            cursor: 'pointer',
            padding: 0,
            textAlign: 'left',
            color: 'var(--text)',
          }}
        >
          {previews[''] && (
            <div style={{ width: '100%', aspectRatio: '3 / 2', overflow: 'hidden' }}>
              <img
                src={previews['']}
                alt="None (Original)"
                style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
              />
            </div>
          )}
          <div
            style={{
              padding: '6px 8px',
              fontSize: '11px',
              fontWeight: lut.lutId === null ? 600 : 400,
              whiteSpace: 'nowrap',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
            }}
          >
            Original (None)
          </div>
        </button>

        {luts.map((id) => {
          const active = lut.lutId === id
          const label = id.replace(/\.cube$/i, '')
          return (
            <button
              key={id}
              type="button"
              role="radio"
              aria-checked={active}
              onClick={() => onChange(id, lut.intensity)}
              style={{
                backgroundColor: active ? 'var(--accent-soft)' : 'var(--panel-2)',
                border: active ? '1px solid var(--accent)' : '1px solid var(--border)',
                borderRadius: 'var(--radius-6)',
                overflow: 'hidden',
                cursor: 'pointer',
                padding: 0,
                textAlign: 'left',
                color: 'var(--text)',
              }}
            >
              {previews[id] && (
                <div style={{ width: '100%', aspectRatio: '3 / 2', overflow: 'hidden' }}>
                  <img
                    src={previews[id]}
                    alt={label}
                    style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
                  />
                </div>
              )}
              <div
                style={{
                  padding: '6px 8px',
                  fontSize: '11px',
                  fontWeight: active ? 600 : 400,
                  whiteSpace: 'nowrap',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                }}
                title={label}
              >
                {label}
              </div>
            </button>
          )
        })}
      </div>

      <Slider
        label="Intensity"
        value={lut.intensity}
        min={0}
        max={100}
        defaultValue={100}
        unit="%"
        onChange={(v) => onChange(lut.lutId, v)}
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
          LUT
        </span>
        {onResetSection && (
          <button
            type="button"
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
      {content}
    </div>
  )
}
