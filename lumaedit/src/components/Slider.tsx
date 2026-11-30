import React, { useRef } from 'react'

export interface SliderProps {
  label: string
  value: number
  min: number
  max: number
  step?: number
  defaultValue?: number
  unit?: string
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
  onChange,
  onDragStart,
  onDragEnd,
}: SliderProps): React.JSX.Element {
  const isBipolar = min < 0 && max > 0
  const isDraggingRef = useRef(false)

  const handleDoubleClick = () => {
    onChange(defaultValue)
  }

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    const multiplier = e.shiftKey ? 10 : 1
    const delta = step * multiplier
    if (e.key === 'ArrowRight' || e.key === 'ArrowUp') {
      e.preventDefault()
      onChange(Math.min(max, value + delta))
    } else if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') {
      e.preventDefault()
      onChange(Math.max(min, value - delta))
    }
  }

  const handleMouseDown = () => {
    isDraggingRef.current = true
    onDragStart?.()
  }

  const handleMouseUp = () => {
    if (isDraggingRef.current) {
      isDraggingRef.current = false
      onDragEnd?.()
    }
  }

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    onChange(parseFloat(e.target.value))
  }

  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        gap: '4px',
        marginBottom: '10px',
        fontSize: 'var(--size-12)',
        userSelect: 'none',
      }}
      onDoubleClick={handleDoubleClick}
    >
      <div style={{ display: 'flex', justifyContent: 'space-between', color: 'var(--text)' }}>
        <span style={{ color: 'var(--muted)' }}>{label}</span>
        <span style={{ fontVariantNumeric: 'tabular-nums', fontWeight: 500 }}>
          {value > 0 && isBipolar ? `+${value}` : value}
          {unit}
        </span>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={handleChange}
        onKeyDown={handleKeyDown}
        onMouseDown={handleMouseDown}
        onMouseUp={handleMouseUp}
        onTouchStart={handleMouseDown}
        onTouchEnd={handleMouseUp}
        style={{
          accentColor: 'var(--accent)',
          cursor: 'pointer',
          width: '100%',
          height: '4px',
        }}
      />
    </div>
  )
}
