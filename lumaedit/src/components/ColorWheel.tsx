import React, { useRef, useCallback, useEffect } from 'react'
import { GradeWheel } from '../types/edit'
import { Slider } from './Slider'

export interface ColorWheelProps {
  label: string
  wheel: GradeWheel
  size?: number
  onChange: (field: keyof GradeWheel, value: number) => void
  onDragStart?: () => void
  onDragEnd?: () => void
}

export function ColorWheel({
  label,
  wheel,
  size = 86,
  onChange,
  onDragStart,
  onDragEnd,
}: ColorWheelProps): React.JSX.Element {
  const wheelRef = useRef<HTMLDivElement | null>(null)
  const isDragging = useRef(false)

  const radius = size / 2
  const hueRad = (wheel.hue / 360) * Math.PI * 2
  const r = (wheel.sat / 100) * (radius - 3)
  const handleX = radius + Math.cos(hueRad) * r
  const handleY = radius + Math.sin(hueRad) * r

  useEffect(() => {
    const endDrag = () => {
      if (isDragging.current) {
        isDragging.current = false
        onDragEnd?.()
      }
    }
    window.addEventListener('pointerup', endDrag)
    window.addEventListener('pointercancel', endDrag)
    return () => {
      window.removeEventListener('pointerup', endDrag)
      window.removeEventListener('pointercancel', endDrag)
    }
  }, [onDragEnd])

  const updateFromCoords = useCallback(
    (clientX: number, clientY: number) => {
      if (!wheelRef.current) return
      const rect = wheelRef.current.getBoundingClientRect()
      const cx = rect.left + radius
      const cy = rect.top + radius
      const dx = clientX - cx
      const dy = clientY - cy

      let dist = Math.sqrt(dx * dx + dy * dy)
      const maxR = Math.max(1, radius - 3)
      dist = Math.min(dist, maxR)
      const sat = Math.round((dist / maxR) * 100)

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

  const handlePointerUp = () => {
    if (!isDragging.current) return
    isDragging.current = false
    onDragEnd?.()
  }

  const handleDoubleClick = () => {
    onChange('hue', 0)
    onChange('sat', 0)
    onChange('lum', 0)
  }

  const isActive = wheel.sat > 0 || wheel.lum !== 0

  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        gap: '6px',
        flex: 1,
        minWidth: `${size}px`,
      }}
    >
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          width: '100%',
          maxWidth: `${Math.max(size, 110)}px`,
        }}
      >
        <span
          style={{
            fontSize: 'var(--size-12)',
            fontWeight: 500,
            color: isActive ? 'var(--text)' : 'var(--muted)',
          }}
        >
          {label}
        </span>
        {isActive && (
          <span
            style={{
              fontFamily: 'var(--font-mono)',
              fontSize: '10px',
              color: 'var(--muted)',
              fontVariantNumeric: 'tabular-nums',
            }}
          >
            {wheel.hue}° · {wheel.sat}%
          </span>
        )}
      </div>

      {/* Calibrated Color Wheel */}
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
            radial-gradient(circle at center, rgba(32, 32, 38, 0.96) 0%, rgba(28, 28, 34, 0.45) 45%, rgba(28, 28, 34, 0) 100%),
            conic-gradient(from 90deg, #dc4c4c, #d89b38, #b8c93c, #42b85c, #38b2b2, #4678dc, #9458d8, #d44ca8, #dc4c4c)
          `,
          boxShadow: 'inset 0 0 0 1px rgba(255,255,255,0.12), inset 0 2px 10px rgba(0,0,0,0.45)',
          touchAction: 'none',
        }}
      >
        {/* Subtle center crosshairs */}
        <div
          aria-hidden="true"
          style={{
            position: 'absolute',
            left: '50%',
            top: '18%',
            bottom: '18%',
            width: '1px',
            backgroundColor: 'rgba(255,255,255,0.12)',
            pointerEvents: 'none',
          }}
        />
        <div
          aria-hidden="true"
          style={{
            position: 'absolute',
            top: '50%',
            left: '18%',
            right: '18%',
            height: '1px',
            backgroundColor: 'rgba(255,255,255,0.12)',
            pointerEvents: 'none',
          }}
        />

        {/* Line from center to active point */}
        {wheel.sat > 2 && (
          <svg
            aria-hidden="true"
            width={size}
            height={size}
            style={{ position: 'absolute', inset: 0, pointerEvents: 'none' }}
          >
            <line
              x1={radius}
              y1={radius}
              x2={handleX}
              y2={handleY}
              stroke="rgba(255,255,255,0.45)"
              strokeWidth={1}
            />
          </svg>
        )}

        {/* Wheel indicator reticle */}
        <div
          style={{
            position: 'absolute',
            left: `${handleX}px`,
            top: `${handleY}px`,
            width: '11px',
            height: '11px',
            borderRadius: '50%',
            transform: 'translate(-50%, -50%)',
            border: '2px solid #ffffff',
            boxShadow: '0 1px 4px rgba(0,0,0,0.85)',
            backgroundColor:
              wheel.sat > 0 ? `hsl(${wheel.hue}, ${Math.min(85, wheel.sat + 20)}%, 55%)` : '#52525B',
            pointerEvents: 'none',
          }}
        />
      </div>

      {/* Luminance slider */}
      <div style={{ width: '100%', maxWidth: `${Math.max(size, 140)}px`, marginTop: '2px' }}>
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
