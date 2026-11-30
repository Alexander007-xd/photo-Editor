import React from 'react'

export interface HomeProps {
  onChooseImage: () => void
  onOpenImage: (path: string) => void
  onOpenSettings: () => void
  recentFiles: string[]
}

export function Home({
  onChooseImage,
  onOpenImage,
  onOpenSettings,
  recentFiles,
}: HomeProps): React.JSX.Element {
  return (
    <div
      style={{
        width: '100vw',
        height: '100vh',
        backgroundColor: 'var(--bg)',
        color: 'var(--text)',
        display: 'flex',
        flexDirection: 'column',
        position: 'relative',
      }}
    >
      {/* Top bar with settings gear */}
      <div
        style={{
          display: 'flex',
          justifyContent: 'flex-end',
          padding: '16px 24px',
        }}
      >
        <button
          onClick={onOpenSettings}
          title="Settings"
          style={{
            background: 'none',
            border: 'none',
            color: 'var(--muted)',
            cursor: 'pointer',
            fontSize: 'var(--size-20)',
          }}
        >
          ⚙️
        </button>
      </div>

      {/* Center content */}
      <div
        style={{
          flex: 1,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          padding: '24px',
        }}
      >
        <h1 style={{ fontSize: 'var(--size-20)', fontWeight: 600, marginBottom: '24px' }}>
          LumaEdit
        </h1>

        {/* Drop zone */}
        <button
          type="button"
          aria-label="Choose a photo"
          onClick={onChooseImage}
          style={{
            width: '480px',
            height: '240px',
            border: '2px dashed var(--border)',
            borderRadius: 'var(--radius-10)',
            backgroundColor: 'var(--panel)',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            cursor: 'pointer',
            transition: 'border-color 120ms ease',
            color: 'var(--text)',
            fontFamily: 'inherit',
          }}
        >
          <p style={{ fontSize: 'var(--size-15)', color: 'var(--text)', marginBottom: '8px' }}>
            Choose a photo
          </p>
          <p style={{ fontSize: 'var(--size-12)', color: 'var(--muted)' }}>
            Supports JPEG, PNG, WebP
          </p>
        </button>

        {/* Recent files */}
        {recentFiles.length > 0 && (
          <div style={{ marginTop: '32px', width: '480px' }}>
            <p style={{ fontSize: 'var(--size-12)', color: 'var(--muted)', marginBottom: '8px' }}>
              Recent Files
            </p>
            <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
              {recentFiles.map((file, i) => (
                <div
                  key={i}
                  onClick={() => onOpenImage(file)}
                  style={{
                    padding: '8px 12px',
                    backgroundColor: 'var(--panel-2)',
                    borderRadius: 'var(--radius-6)',
                    cursor: 'pointer',
                    fontSize: 'var(--size-12)',
                    maxWidth: '150px',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                    whiteSpace: 'nowrap',
                  }}
                  title={file}
                >
                  {file.split('/').pop()?.split('\\').pop()}
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
