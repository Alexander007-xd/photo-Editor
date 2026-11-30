import React, { useRef, useCallback } from 'react'
import { GradeWheel } from '../types/edit'
import { Slider } from './Slider'

export interface ColorWheelProps {
  label: string
  wheel: GradeWheel
  onChange: (field: keyof GradeWheel, value: number) => void
  onDragStart?: () => void
  onDragEnd?: () => void
}

export function ColorWheel({
  label,
  wheel,
  onChange,
  onDragStart,
  onDragEnd,
}: ColorWheelProps): React.JSX.Element {
  const wheelRef = useRef<HTMLDivElement | null>(null)
  const isDragging = useRef(false)

  const radius = 40 // wheel radius in px
  const size = radius * 2

  // Convert hue and sat to cartesian coordinates (offset from center)
  const hueRad = (wheel.hue / 360) * Math.PI * 2
  const r = (wheel.sat / 100) * radius
  const handleX = radius + Math.cos(hueRad) * r
  const handleY = radius + Math.sin(hueRad) * r

  const updateFromCoords = useCallback(
    (clientX: number, clientY: number) => {
      if (!wheelRef.current) return
      const rect = wheelRef.current.getBoundingClientRect()
      const cx = rect.left + radius
      const cy = rect.top + radius
      const dx = clientX - cx
      const dy = clientY - cy

      let dist = Math.sqrt(dx * dx + dy * dy)
      dist = Math.min(dist, radius)
      const sat = Math.round((dist / radius) * 100)

      let angle = Math.atan2(dy, dx)
      if (angle < 0) angle += Math.PI * 2
      const hue = Math.round((angle / (Math.PI * 2)) * 360) % 360

      onChange('hue', hue)
      onChange('sat', sat)
    },
    [onChange, radius]
  )

  const handlePointerDown = (e: React.PointerEvent) => {
    e.preventDefault()
    e.currentTarget.setPointerCapture(e.pointerId)
    isDragging.current = true
    onDragStart?.()
    updateFromCoords(e.clientX, e.clientY)
  }

  const handlePointerMove = (e: React.PointerEvent) => {
    if (!isDragging.current) return
    updateFromCoords(e.clientX, e.clientY)
  }

  const handlePointerUp = (_e: React.PointerEvent) => {
    if (!isDragging.current) return
    isDragging.current = false
    onDragEnd?.()
  }

  const handleDoubleClick = () => {
    onChange('hue', 0)
    onChange('sat', 0)
    onChange('lum', 0)
  }

  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        gap: '6px',
        flex: 1,
        minWidth: '80px',
      }}
    >
      <span
        style={{
          fontSize: 'var(--size-12)',
          fontWeight: 500,
          color: 'var(--text)',
        }}
      >
        {label}
      </span>

      {/* Wheel disk */}
      <div
        ref={wheelRef}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onDoubleClick={handleDoubleClick}
        title={`${label}: Double click to reset`}
        style={{
          width: `${size}px`,
          height: `${size}px`,
          borderRadius: '50%',
          position: 'relative',
          cursor: 'crosshair',
          background: `
            radial-gradient(circle at center, #ffffff 0%, rgba(255,255,255,0) 100%),
            conic-gradient(from 0deg, #ff0000, #ffff00, #00ff00, #00ffff, #0000ff, #ff00ff, #ff0000)
          `,
          boxShadow: 'inset 0 0 4px rgba(0,0,0,0.4)',
          border: '1px solid var(--border)',
          touchAction: 'none',
        }}
      >
        {/* Wheel indicator handle */}
        <div
          style={{
            position: 'absolute',
            left: `${handleX}px`,
            top: `${handleY}px`,
            width: '10px',
            height: '10px',
            borderRadius: '50%',
            transform: 'translate(-50%, -50%)',
            border: '2px solid #ffffff',
            boxShadow: '0 0 2px rgba(0,0,0,0.8)',
            backgroundColor: wheel.sat > 0 ? `hsl(${wheel.hue}, ${wheel.sat}%, 50%)` : '#888',
            pointerEvents: 'none',
          }}
        />
      </div>

      {/* Luminance slider for this wheel */}
      <div style={{ width: '100%', marginTop: '4px' }}>
        <Slider
          label="Lum"
          value={wheel.lum}
          min={-100}
          max={100}
          onChange={(v) => onChange('lum', v)}
          onDragStart={onDragStart}
          onDragEnd={onDragEnd}
        />
      </div>
    </div>
  )
}
