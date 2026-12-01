import React, { useEffect, useState } from 'react'
import { EditState } from '../types/edit'
import { computeExportDimensions } from '../engine/geometry'
import { exportGradedImage } from '../engine/renderer'

export interface ExportDialogProps {
  imageBitmap: ImageBitmap | null
  editState: EditState
  defaultFormat?: 'jpeg' | 'png' | 'webp'
  defaultQuality?: number
  onClose: () => void
  onExportSuccess: (fileName: string) => void
  onError: (message: string) => void
}

const FORMATS: { id: 'jpeg' | 'png' | 'webp'; label: string; ext: string; mime: string }[] = [
  { id: 'jpeg', label: 'JPEG', ext: 'jpg', mime: 'image/jpeg' },
  { id: 'png', label: 'PNG', ext: 'png', mime: 'image/png' },
  { id: 'webp', label: 'WebP', ext: 'webp', mime: 'image/webp' },
]

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`
}

export function ExportDialog({
  imageBitmap,
  editState,
  defaultFormat = 'jpeg',
  defaultQuality = 92,
  onClose,
  onExportSuccess,
  onError,
}: ExportDialogProps): React.JSX.Element {
  const [format, setFormat] = useState<'jpeg' | 'png' | 'webp'>(defaultFormat)
  const [quality, setQuality] = useState<number>(defaultQuality)
  const [maxLongEdgeStr, setMaxLongEdgeStr] = useState<string>('')
  const [isRendering, setIsRendering] = useState(false)
  const [renderedBlob, setRenderedBlob] = useState<Blob | null>(null)
  const [previewUrl, setPreviewUrl] = useState<string | null>(null)
  const [copyStatus, setCopyStatus] = useState<string | null>(null)

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault()
        onClose()
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [onClose])

  const parsedEdge = maxLongEdgeStr.trim() === '' ? null : parseInt(maxLongEdgeStr, 10)
  const validEdge = parsedEdge !== null && !isNaN(parsedEdge) && parsedEdge > 0 ? parsedEdge : null

  const outputDims = imageBitmap
    ? computeExportDimensions(imageBitmap.width, imageBitmap.height, editState.crop, validEdge)
    : { width: 0, height: 0 }

  const baseName =
    (editState.sourcePath.split('/').pop()?.split('\\').pop() || 'photo').replace(
      /\.[^.]+$/,
      ''
    )
  const activeFormatMeta = FORMATS.find((f) => f.id === format) ?? FORMATS[0]
  const outputFileName = `${baseName}-graded.${activeFormatMeta.ext}`

  // Pre-render the graded export blob whenever settings change so download is synchronous & preview is live
  useEffect(() => {
    if (!imageBitmap) return
    let cancelled = false
    let objectUrl: string | null = null
    setIsRendering(true)

    const timer = window.setTimeout(async () => {
      try {
        const blob = await exportGradedImage(imageBitmap, editState, {
          format,
          quality: quality / 100,
          maxLongEdge: validEdge,
        })
        if (cancelled) return
        objectUrl = URL.createObjectURL(blob)
        setRenderedBlob(blob)
        setPreviewUrl((prev) => {
          if (prev) URL.revokeObjectURL(prev)
          return objectUrl
        })
      } catch (err) {
        if (!cancelled) {
          onError(`Export render failed: ${err instanceof Error ? err.message : String(err)}`)
        }
      } finally {
        if (!cancelled) setIsRendering(false)
      }
    }, 120)

    return () => {
      cancelled = true
      window.clearTimeout(timer)
    }
  }, [imageBitmap, editState, format, quality, validEdge, onError])

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl)
    }
  }, [previewUrl])

  const handleSaveDownload = (e: React.MouseEvent<HTMLAnchorElement>) => {
    if (!renderedBlob || !previewUrl || isRendering) {
      e.preventDefault()
      return
    }
    onExportSuccess(outputFileName)
  }

  const handleCopyPng = async () => {
    if (!imageBitmap) return
    try {
      const pngBlob =
        format === 'png' && renderedBlob
          ? renderedBlob
          : await exportGradedImage(imageBitmap, editState, {
              format: 'png',
              quality: 1,
              maxLongEdge: validEdge,
            })
      if (typeof ClipboardItem !== 'undefined' && navigator.clipboard?.write) {
        await navigator.clipboard.write([new ClipboardItem({ 'image/png': pngBlob })])
        setCopyStatus('Copied PNG')
        onExportSuccess(`${baseName}-graded.png (clipboard)`)
        setTimeout(() => setCopyStatus(null), 2200)
      } else {
        onError('Clipboard image copy is not supported in this browser.')
      }
    } catch (err) {
      onError(`Clipboard copy failed: ${err instanceof Error ? err.message : String(err)}`)
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="export-dialog-title"
      onClick={onClose}
      style={{
        position: 'fixed',
        inset: 0,
        backgroundColor: 'rgba(0, 0, 0, 0.78)',
        backdropFilter: 'blur(4px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        zIndex: 1000,
        padding: '16px',
      }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          backgroundColor: 'var(--panel)',
          border: '1px solid var(--border)',
          borderRadius: 'var(--radius-10)',
          padding: '20px',
          width: '100%',
          maxWidth: '520px',
          boxShadow: 'var(--shadow-dialog)',
          display: 'flex',
          flexDirection: 'column',
          gap: '16px',
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <h2
            id="export-dialog-title"
            style={{ fontFamily: 'var(--font-display)', fontSize: 'var(--size-15)', fontWeight: 600 }}
          >
            Export Photograph
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close export dialog"
            style={{
              background: 'none',
              border: 'none',
              color: 'var(--muted)',
              cursor: 'pointer',
              fontSize: '16px',
              padding: '4px',
            }}
          >
            ✕
          </button>
        </div>

        {/* Live Rendered Output Preview */}
        <div
          style={{
            backgroundColor: 'var(--canvas-surround)',
            border: '1px solid var(--border)',
            borderRadius: 'var(--radius-6)',
            padding: '10px',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            gap: '8px',
          }}
        >
          <div
            style={{
              width: '100%',
              height: '200px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              overflow: 'hidden',
            }}
          >
            {previewUrl ? (
              <img
                src={previewUrl}
                alt={`Export preview of ${outputFileName}`}
                style={{
                  maxWidth: '100%',
                  maxHeight: '100%',
                  objectFit: 'contain',
                  borderRadius: '4px',
                  opacity: isRendering ? 0.55 : 1,
                  transition: 'opacity 140ms ease',
                }}
              />
            ) : (
              <span style={{ color: 'var(--muted)', fontSize: 'var(--size-12)' }}>
                Rendering full-resolution preview...
              </span>
            )}
          </div>
          <div
            style={{
              width: '100%',
              display: 'flex',
              justifyContent: 'space-between',
              fontSize: '11px',
              color: 'var(--muted)',
              fontFamily: 'var(--font-mono)',
              fontVariantNumeric: 'tabular-nums',
            }}
          >
            <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              {outputFileName}
            </span>
            <span>
              {outputDims.width} × {outputDims.height} px
              {renderedBlob ? ` · ${formatBytes(renderedBlob.size)}` : ''}
            </span>
          </div>
        </div>

        {/* Format */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
          <span style={{ fontSize: 'var(--size-12)', color: 'var(--muted)' }}>Format</span>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '6px' }}>
            {FORMATS.map((f) => {
              const active = format === f.id
              return (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setFormat(f.id)}
                  aria-pressed={active}
                  style={{
                    padding: '8px',
                    borderRadius: 'var(--radius-6)',
                    border: active ? '1px solid var(--accent)' : '1px solid var(--border)',
                    backgroundColor: active ? 'var(--accent-soft)' : 'var(--panel-2)',
                    color: active ? 'var(--text)' : 'var(--muted)',
                    fontWeight: active ? 600 : 400,
                    cursor: 'pointer',
                    fontSize: 'var(--size-13)',
                  }}
                >
                  {f.label}
                </button>
              )
            })}
          </div>
        </div>

        {/* Quality */}
        {format !== 'png' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 'var(--size-12)' }}>
              <label htmlFor="export-quality" style={{ color: 'var(--muted)' }}>
                Quality
              </label>
              <span style={{ fontFamily: 'var(--font-mono)', fontVariantNumeric: 'tabular-nums', fontWeight: 500 }}>
                {quality}%
              </span>
            </div>
            <input
              id="export-quality"
              type="range"
              min={10}
              max={100}
              value={quality}
              onChange={(e) => setQuality(parseInt(e.target.value, 10))}
              style={{ accentColor: 'var(--accent)', width: '100%' }}
            />
          </div>
        )}

        {/* Resize max long edge */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
          <label htmlFor="export-long-edge" style={{ fontSize: 'var(--size-12)', color: 'var(--muted)' }}>
            Max Long Edge (px, blank = original)
          </label>
          <div style={{ display: 'flex', gap: '6px' }}>
            <input
              id="export-long-edge"
              type="number"
              min={64}
              max={8192}
              placeholder="Original"
              value={maxLongEdgeStr}
              onChange={(e) => setMaxLongEdgeStr(e.target.value)}
              style={{
                flex: 1,
                padding: '7px 10px',
                borderRadius: 'var(--radius-6)',
                border: '1px solid var(--border)',
                backgroundColor: 'var(--panel-2)',
                color: 'var(--text)',
                fontSize: 'var(--size-13)',
              }}
            />
            {['', '2048', '4096'].map((preset) => (
              <button
                key={preset || 'orig'}
                type="button"
                onClick={() => setMaxLongEdgeStr(preset)}
                style={{
                  padding: '6px 10px',
                  borderRadius: 'var(--radius-6)',
                  border:
                    maxLongEdgeStr === preset
                      ? '1px solid var(--accent)'
                      : '1px solid var(--border)',
                  backgroundColor:
                    maxLongEdgeStr === preset ? 'var(--accent-soft)' : 'var(--panel-2)',
                  color: 'var(--text)',
                  fontSize: 'var(--size-12)',
                  cursor: 'pointer',
                }}
              >
                {preset || 'Orig'}
              </button>
            ))}
          </div>
        </div>

        <p style={{ fontSize: '11px', color: 'var(--muted)' }}>
          If embedded preview blocks file downloads, right-click the preview above and choose Save Image As or use Copy PNG.
        </p>

        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px' }}>
          <button
            type="button"
            onClick={handleCopyPng}
            disabled={!imageBitmap || isRendering}
            style={{
              padding: '8px 12px',
              backgroundColor: 'var(--panel-2)',
              border: '1px solid var(--border)',
              borderRadius: 'var(--radius-6)',
              color: 'var(--text)',
              cursor: !imageBitmap || isRendering ? 'default' : 'pointer',
              fontSize: 'var(--size-12)',
              whiteSpace: 'nowrap',
            }}
          >
            {copyStatus ?? 'Copy PNG'}
          </button>

          <div style={{ display: 'flex', gap: '8px' }}>
            <button
              type="button"
              onClick={onClose}
              style={{
                padding: '8px 14px',
                backgroundColor: 'var(--panel-2)',
                border: '1px solid var(--border)',
                borderRadius: 'var(--radius-6)',
                color: 'var(--text)',
                cursor: 'pointer',
                fontSize: 'var(--size-13)',
              }}
            >
              Close
            </button>
            <a
              href={previewUrl || '#'}
              download={outputFileName}
              onClick={handleSaveDownload}
              aria-disabled={!previewUrl || isRendering}
              style={{
                padding: '8px 18px',
                backgroundColor: 'var(--accent)',
                border: 'none',
                borderRadius: 'var(--radius-6)',
                color: '#fff',
                fontWeight: 600,
                textDecoration: 'none',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                cursor: !previewUrl || isRendering ? 'default' : 'pointer',
                opacity: !previewUrl || isRendering ? 0.6 : 1,
                fontSize: 'var(--size-13)',
                whiteSpace: 'nowrap',
              }}
            >
              {isRendering ? 'Rendering...' : 'Download Image'}
            </a>
          </div>
        </div>
      </div>
    </div>
  )
}
