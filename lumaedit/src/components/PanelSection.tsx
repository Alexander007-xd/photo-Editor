import React from 'react'

export interface PanelSectionProps {
  title: string
  isOpen: boolean
  onToggle: () => void
  onReset?: () => void
  resetTitle?: string
  isModified?: boolean
  headerExtra?: React.ReactNode
  children: React.ReactNode
}

export function PanelSection({
  title,
  isOpen,
  onToggle,
  onReset,
  resetTitle,
  isModified = false,
  headerExtra,
  children,
}: PanelSectionProps): React.JSX.Element {
  return (
    <section
      style={{
        backgroundColor: 'var(--panel-2)',
        borderRadius: 'var(--radius-6)',
        border: '1px solid var(--border)',
        marginBottom: '10px',
        overflow: 'hidden',
      }}
    >
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: '10px 12px',
          gap: '8px',
        }}
      >
        <button
          type="button"
          aria-expanded={isOpen}
          onClick={onToggle}
          style={{
            background: 'none',
            border: 'none',
            color: 'var(--text)',
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
            fontSize: 'var(--size-13)',
            fontWeight: 600,
            padding: 0,
            flex: 1,
            textAlign: 'left',
          }}
        >
          <span
            aria-hidden="true"
            style={{
              display: 'inline-block',
              fontSize: '10px',
              color: 'var(--muted)',
              transform: isOpen ? 'rotate(90deg)' : 'rotate(0deg)',
              transition: 'transform 120ms ease',
              width: '10px',
            }}
          >
            ▸
          </span>
          <span>{title}</span>
        </button>

        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexShrink: 0 }}>
          {headerExtra}
          {onReset && (
            <button
              type="button"
              onClick={onReset}
              title={resetTitle || `Reset ${title}`}
              aria-label={resetTitle || `Reset ${title}`}
              style={{
                background: 'none',
                border: 'none',
                color: isModified ? 'var(--accent)' : 'var(--muted)',
                cursor: 'pointer',
                fontSize: 'var(--size-12)',
                fontWeight: isModified ? 600 : 400,
                padding: '2px 4px',
              }}
            >
              Reset
            </button>
          )}
        </div>
      </div>

      {isOpen && (
        <div
          style={{
            padding: '2px 12px 12px 12px',
            borderTop: '1px solid rgba(255,255,255,0.04)',
          }}
        >
          {children}
        </div>
      )}
    </section>
  )
}
