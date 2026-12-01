import React, { useEffect, useRef, useState } from 'react'

export interface SliderProps {
  label: string
  value: number
  min: number
  max: number
  step?: number
  defaultValue?: number
  unit?: string
  trackGradient?: string
  onChange: (value: number) => void
  onDragStart?: () => void
  onDragEnd?: () => void
}

export function Slider({
  label,
  value,
  min,
  max,
  step = 1,
  defaultValue = 0,
  unit = '',
  trackGradient,
  onChange,
  onDragStart,
  onDragEnd,
}: SliderProps): React.JSX.Element {
  const isBipolar = min < 0 && max > 0
  const isDraggingRef = useRef(false)
  const [isEditingNum, setIsEditingNum] = useState(false)
  const [draftNum, setDraftNum] = useState('')

  useEffect(() => {
    const endDrag = () => {
      if (isDraggingRef.current) {
        isDraggingRef.current = false
        onDragEnd?.()
      }
    }
    window.addEventListener('mouseup', endDrag)
    window.addEventListener('pointerup', endDrag)
    window.addEventListener('pointercancel', endDrag)
    window.addEventListener('touchend', endDrag)
    return () => {
      window.removeEventListener('mouseup', endDrag)
      window.removeEventListener('pointerup', endDrag)
      window.removeEventListener('pointercancel', endDrag)
      window.removeEventListener('touchend', endDrag)
    }
  }, [onDragEnd])

  const handleReset = () => {
    if (value !== defaultValue) {
      onChange(defaultValue)
    }
  }

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    const multiplier = e.shiftKey ? 10 : 1
    const delta = step * multiplier
    if (e.key === 'ArrowRight' || e.key === 'ArrowUp') {
      e.preventDefault()
      onChange(Number(Math.min(max, value + delta).toFixed(4)))
    } else if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') {
      e.preventDefault()
      onChange(Number(Math.max(min, value - delta).toFixed(4)))
    }
  }

  const handlePointerDown = () => {
    if (!isDraggingRef.current) {
      isDraggingRef.current = true
      onDragStart?.()
    }
  }

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    onChange(parseFloat(e.target.value))
  }

  const commitDraft = () => {
    setIsEditingNum(false)
    const parsed = parseFloat(draftNum)
    if (!isNaN(parsed)) {
      const clamped = Math.max(min, Math.min(max, parsed))
      const snapped = step < 1 ? Number(clamped.toFixed(2)) : Math.round(clamped)
      if (snapped !== value) onChange(snapped)
    }
  }

  const span = Math.max(0.0001, max - min)
  const pct = Math.max(0, Math.min(100, ((value - min) / span) * 100))
  const zeroPct = isBipolar ? Math.max(0, Math.min(100, ((0 - min) / span) * 100)) : 0
  const fillLeft = isBipolar ? Math.min(zeroPct, pct) : 0
  const fillWidth = isBipolar ? Math.abs(pct - zeroPct) : pct
  const isModified = Math.abs(value - defaultValue) > 0.0001

  const formattedVal =
    step < 1
      ? `${value > 0 && isBipolar ? '+' : ''}${value.toFixed(2)}`
      : `${value > 0 && isBipolar ? '+' : ''}${value}`

  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        gap: '5px',
        marginBottom: '10px',
        fontSize: 'var(--size-12)',
        userSelect: 'none',
      }}
      onDoubleClick={handleReset}
    >
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          minHeight: '18px',
        }}
      >
        <span
          title="Double-click to reset"
          style={{
            color: isModified ? 'var(--text)' : 'var(--muted)',
            fontWeight: isModified ? 500 : 400,
            cursor: 'default',
          }}
        >
          {label}
        </span>

        {isEditingNum ? (
          <input
            type="text"
            value={draftNum}
            autoFocus
            onChange={(e) => setDraftNum(e.target.value)}
            onBlur={commitDraft}
            onKeyDown={(e) => {
              if (e.key === 'Enter') commitDraft()
              if (e.key === 'Escape') setIsEditingNum(false)
            }}
            style={{
              width: '56px',
              textAlign: 'right',
              fontFamily: 'var(--font-mono)',
              fontSize: '11px',
              padding: '1px 4px',
              backgroundColor: 'var(--panel-3)',
              border: '1px solid var(--accent)',
              borderRadius: '4px',
              color: 'var(--text)',
            }}
          />
        ) : (
          <button
            type="button"
            onClick={() => {
              setDraftNum(String(value))
              setIsEditingNum(true)
            }}
            title="Click to type exact value · Double-click row to reset"
            style={{
              background: 'none',
              border: 'none',
              padding: '1px 4px',
              borderRadius: '4px',
              fontFamily: 'var(--font-mono)',
              fontVariantNumeric: 'tabular-nums',
              fontSize: '11px',
              fontWeight: 500,
              color: isModified ? 'var(--text)' : 'var(--muted)',
              cursor: 'text',
            }}
          >
            {formattedVal}
            {unit}
          </button>
        )}
      </div>

      {/* Custom precision track with native accessible range input */}
      <div
        style={{
          position: 'relative',
          height: '18px',
          display: 'flex',
          alignItems: 'center',
        }}
      >
        <div
          aria-hidden="true"
          style={{
            position: 'absolute',
            left: 0,
            right: 0,
            height: '4px',
            borderRadius: '999px',
            background: trackGradient || 'var(--panel-3)',
            border: '1px solid rgba(255,255,255,0.06)',
            overflow: 'hidden',
            pointerEvents: 'none',
          }}
        >
          {!trackGradient && (
            <div
              style={{
                position: 'absolute',
                top: 0,
                bottom: 0,
                left: `${fillLeft}%`,
                width: `${fillWidth}%`,
                backgroundColor: 'var(--accent)',
              }}
            />
          )}
        </div>

        {/* Center zero tick on bipolar sliders */}
        {isBipolar && (
          <div
            aria-hidden="true"
            style={{
              position: 'absolute',
              left: `${zeroPct}%`,
              width: '1px',
              height: '8px',
              backgroundColor: 'rgba(255,255,255,0.28)',
              transform: 'translateX(-0.5px)',
              pointerEvents: 'none',
            }}
          />
        )}

        <input
          type="range"
          aria-label={label}
          min={min}
          max={max}
          step={step}
          value={value}
          onChange={handleChange}
          onKeyDown={handleKeyDown}
          onMouseDown={handlePointerDown}
          onTouchStart={handlePointerDown}
          className="studio-range"
          style={{
            position: 'relative',
            zIndex: 2,
            width: '100%',
            height: '18px',
            margin: 0,
          }}
        />
      </div>
    </div>
  )
}
