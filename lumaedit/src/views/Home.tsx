import React, { useState } from 'react'
import { SAMPLE_PHOTOS } from '../samples'

export interface HomeProps {
  onChooseImage: () => void
  onOpenImage: (path: string) => void
  onOpenSample?: (path: string) => void
  onDropFile?: (file: File) => void
  onOpenSettings: () => void
  recentFiles: string[]
}

export function Home({
  onChooseImage,
  onOpenImage,
  onOpenSample,
  onDropFile,
  onOpenSettings,
  recentFiles,
}: HomeProps): React.JSX.Element {
  const [isDragging, setIsDragging] = useState(false)

  const handleDragOver = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault()
    e.stopPropagation()
    setIsDragging(true)
  }

  const handleDragLeave = (e: React.DragEvent<HTMLDivElement>) => {
    if (e.currentTarget === e.target) {
      setIsDragging(false)
    }
  }

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault()
    e.stopPropagation()
    setIsDragging(false)
    const file = e.dataTransfer?.files?.[0]
    if (file && onDropFile) {
      onDropFile(file)
    }
  }

  return (
    <div
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
      style={{
        width: '100vw',
        height: '100vh',
        backgroundColor: 'var(--bg)',
        color: 'var(--text)',
        display: 'flex',
        flexDirection: 'column',
        overflowY: 'auto',
        position: 'relative',
      }}
    >
      {/* Full-window drag overlay */}
      {isDragging && (
        <div
          style={{
            position: 'fixed',
            inset: '16px',
            backgroundColor: 'rgba(11, 11, 13, 0.88)',
            border: '1px solid var(--accent)',
            borderRadius: 'var(--radius-10)',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 50,
            pointerEvents: 'none',
          }}
        >
          <span
            style={{
              fontFamily: 'var(--font-display)',
              fontSize: '22px',
              fontWeight: 600,
              color: 'var(--text)',
            }}
          >
            Drop photograph to grade
          </span>
          <span style={{ fontSize: 'var(--size-12)', color: 'var(--muted)', marginTop: '6px' }}>
            JPEG, PNG, or WebP · Local GPU pipeline
          </span>
        </div>
      )}

      {/* Clean Studio Header */}
      <header
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: '20px 36px',
          borderBottom: '1px solid var(--border-subtle)',
          flexShrink: 0,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'baseline', gap: '12px' }}>
          <span
            style={{
              fontFamily: 'var(--font-display)',
              fontSize: '17px',
              fontWeight: 600,
              letterSpacing: '-0.02em',
              color: 'var(--text)',
            }}
          >
            LumaEdit
          </span>
          <span style={{ fontSize: '12px', color: 'var(--muted)' }}>Darkroom Studio</span>
        </div>
        <button
          type="button"
          onClick={onOpenSettings}
          title="Settings"
          aria-label="Settings"
          style={{
            background: 'transparent',
            border: '1px solid var(--border)',
            borderRadius: 'var(--radius-6)',
            color: 'var(--text)',
            cursor: 'pointer',
            fontSize: 'var(--size-12)',
            fontWeight: 500,
            padding: '6px 14px',
            whiteSpace: 'nowrap',
          }}
        >
          Settings
        </button>
      </header>

      {/* Editorial 2-Column Studio Launchpad */}
      <main
        style={{
          flex: 1,
          display: 'flex',
          alignItems: 'center',
          width: '100%',
          maxWidth: '1220px',
          margin: '0 auto',
          padding: '32px 36px',
        }}
      >
        <div className="home-layout" style={{ width: '100%' }}>
          {/* Left Column: Editorial Headline, Open Action & Recent Files */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '20px', minWidth: 0 }}>
            <div>
              <h1
                style={{
                  fontFamily: 'var(--font-display)',
                  fontSize: 'clamp(1.85rem, 3.1vw, 2.75rem)',
                  fontWeight: 600,
                  lineHeight: 1.12,
                  letterSpacing: '-0.03em',
                  color: 'var(--text)',
                  textWrap: 'balance',
                  marginBottom: '12px',
                }}
              >
                Calibrated colour grading, straight in the browser.
              </h1>
              <p
                style={{
                  fontSize: '14px',
                  lineHeight: 1.55,
                  color: 'var(--muted)',
                  maxWidth: '46ch',
                }}
              >
                Non-destructive WebGL2 processing for exposure, parametric curves, 8-band HSL,
                3-way colour wheels, and .cube 3D LUTs.
              </p>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flexWrap: 'wrap' }}>
              <button
                type="button"
                aria-label="Choose a photo"
                onClick={onChooseImage}
                style={{
                  padding: '11px 22px',
                  backgroundColor: 'var(--accent)',
                  border: 'none',
                  borderRadius: 'var(--radius-6)',
                  color: '#ffffff',
                  cursor: 'pointer',
                  fontSize: '14px',
                  fontWeight: 600,
                  letterSpacing: '-0.01em',
                  whiteSpace: 'nowrap',
                }}
              >
                Open Photograph
              </button>
              <span
                style={{
                  fontSize: '12px',
                  color: 'var(--muted)',
                  fontFamily: 'var(--font-mono)',
                }}
              >
                Ctrl+O · or drop JPEG / PNG / WebP anywhere
              </span>
            </div>

            {/* Unboxed hairline capabilities spec strip */}
            <div
              style={{
                paddingTop: '16px',
                borderTop: '1px solid var(--border-subtle)',
                display: 'flex',
                flexWrap: 'wrap',
                gap: '8px 20px',
                fontSize: '12px',
                color: 'var(--muted)',
              }}
            >
              <span>16-bit WebGL2 pipeline</span>
              <span>3D .cube LUTs</span>
              <span>8-band HSL mixer</span>
              <span>Full-resolution export</span>
            </div>

            {/* Recent files (when populated) */}
            {recentFiles.length > 0 && (
              <section style={{ paddingTop: '8px' }}>
                <h2
                  style={{
                    fontSize: '11px',
                    fontWeight: 600,
                    letterSpacing: '0.04em',
                    textTransform: 'uppercase',
                    color: 'var(--muted)',
                    marginBottom: '8px',
                  }}
                >
                  Recent Sessions
                </h2>
                <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                  {recentFiles.map((file, i) => (
                    <button
                      key={`${file}-${i}`}
                      type="button"
                      onClick={() => onOpenImage(file)}
                      style={{
                        padding: '6px 12px',
                        backgroundColor: 'var(--panel)',
                        border: '1px solid var(--border)',
                        borderRadius: 'var(--radius-6)',
                        color: 'var(--text)',
                        cursor: 'pointer',
                        fontSize: 'var(--size-12)',
                        maxWidth: '200px',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        whiteSpace: 'nowrap',
                      }}
                      title={file}
                    >
                      {file.split('/').pop()?.split('\\').pop()}
                    </button>
                  ))}
                </div>
              </section>
            )}
          </div>

          {/* Right Column: Curated Sample Photographs Grid */}
          <section style={{ minWidth: 0 }}>
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                marginBottom: '10px',
              }}
            >
              <h2
                style={{
                  fontSize: '11px',
                  fontWeight: 600,
                  letterSpacing: '0.04em',
                  textTransform: 'uppercase',
                  color: 'var(--muted)',
                }}
              >
                Sample Negatives
              </h2>
              <span style={{ fontSize: '11px', color: 'var(--muted)' }}>
                Click to grade immediately
              </span>
            </div>

            <div className="home-samples-grid">
              {SAMPLE_PHOTOS.map((sample, idx) => (
                <button
                  key={sample.id}
                  type="button"
                  onClick={() =>
                    onOpenSample ? onOpenSample(sample.path) : onOpenImage(sample.path)
                  }
                  style={{
                    position: 'relative',
                    backgroundColor: 'var(--panel)',
                    border: '1px solid var(--border)',
                    borderRadius: 'var(--radius-6)',
                    overflow: 'hidden',
                    cursor: 'pointer',
                    textAlign: 'left',
                    padding: 0,
                    color: 'var(--text)',
                    aspectRatio: idx === 0 ? '16 / 9' : '3 / 2',
                  }}
                >
                  <img
                    src={sample.url}
                    alt={sample.title}
                    referrerPolicy="no-referrer"
                    style={{
                      width: '100%',
                      height: '100%',
                      objectFit: 'cover',
                      display: 'block',
                    }}
                  />
                  <div
                    style={{
                      position: 'absolute',
                      inset: 0,
                      background:
                        'linear-gradient(to top, rgba(7, 7, 9, 0.88) 0%, rgba(7, 7, 9, 0.25) 45%, transparent 100%)',
                      display: 'flex',
                      flexDirection: 'column',
                      justifyContent: 'flex-end',
                      padding: '12px 14px',
                    }}
                  >
                    <div
                      style={{
                        fontFamily: 'var(--font-display)',
                        fontSize: idx === 0 ? '15px' : '13px',
                        fontWeight: 600,
                        color: '#ffffff',
                        lineHeight: 1.25,
                      }}
                    >
                      {sample.title}
                    </div>
                    <div
                      style={{
                        fontSize: '11px',
                        color: 'rgba(237, 237, 239, 0.72)',
                        marginTop: '2px',
                      }}
                    >
                      {sample.subtitle}
                    </div>
                  </div>
                </button>
              ))}
            </div>
          </section>
        </div>
      </main>
    </div>
  )
}
