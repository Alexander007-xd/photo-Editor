import React, { useMemo, useRef, useState } from 'react'
import { CurveChannel, CurvePoint } from '../types/edit'
import { generateMonotoneLookup } from '../engine/curves'
import { HistogramData } from '../engine/histogram'

export interface CurveEditorProps {
  channel: CurveChannel
  points: CurvePoint[]
  histogram?: HistogramData | null
  onChangeChannel: (channel: CurveChannel) => void
  onChangePoints: (channel: CurveChannel, points: CurvePoint[]) => void
  onResetChannel: (channel: CurveChannel) => void
  onDragStart?: () => void
  onDragEnd?: () => void
}

const CHANNELS: { id: CurveChannel; label: string; color: string }[] = [
  { id: 'master', label: 'RGB', color: '#EDEDEF' },
  { id: 'red', label: 'Red', color: '#EF4444' },
  { id: 'green', label: 'Green', color: '#22C55E' },
  { id: 'blue', label: 'Blue', color: '#3B82F6' },
]

const CURVE_PRESETS: { label: string; points: CurvePoint[] }[] = [
  { label: 'Linear', points: [{ x: 0, y: 0 }, { x: 1, y: 1 }] },
  {
    label: 'Soft S',
    points: [
      { x: 0, y: 0 },
      { x: 0.25, y: 0.21 },
      { x: 0.75, y: 0.79 },
      { x: 1, y: 1 },
    ],
  },
  {
    label: 'Film Matte',
    points: [
      { x: 0, y: 0.06 },
      { x: 0.25, y: 0.24 },
      { x: 0.75, y: 0.77 },
      { x: 1, y: 0.95 },
    ],
  },
  {
    label: 'Punchy',
    points: [
      { x: 0, y: 0 },
      { x: 0.22, y: 0.16 },
      { x: 0.78, y: 0.85 },
      { x: 1, y: 1 },
    ],
  },
]

const SIZE = 256

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v))
}

export function CurveEditor({
  channel,
  points,
  histogram,
  onChangeChannel,
  onChangePoints,
  onResetChannel,
  onDragStart,
  onDragEnd,
}: CurveEditorProps): React.JSX.Element {
  const svgRef = useRef<SVGSVGElement | null>(null)
  const [draggingIndex, setDraggingIndex] = useState<number | null>(null)
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null)

  const activeColor =
    CHANNELS.find((c) => c.id === channel)?.color ?? '#EDEDEF'

  const sortedPoints = useMemo(
    () => [...points].sort((a, b) => a.x - b.x),
    [points]
  )

  const pathD = useMemo(() => {
    const lut = generateMonotoneLookup(sortedPoints)
    const cmds: string[] = []
    for (let i = 0; i <= 64; i++) {
      const t = i / 64
      const lutIdx = Math.min(255, Math.round(t * 255))
      const y = lut[lutIdx]
      const sx = t * SIZE
      const sy = (1 - y) * SIZE
      cmds.push(`${i === 0 ? 'M' : 'L'} ${sx.toFixed(1)} ${sy.toFixed(1)}`)
    }
    return cmds.join(' ')
  }, [sortedPoints])

  const histPathD = useMemo(() => {
    if (!histogram || histogram.max === 0) return ''
    const arr =
      channel === 'red'
        ? histogram.r
        : channel === 'green'
          ? histogram.g
          : channel === 'blue'
            ? histogram.b
            : histogram.l
    const cmds: string[] = [`M 0 ${SIZE}`]
    for (let i = 0; i <= 64; i++) {
      const bin = Math.min(255, Math.round((i / 64) * 255))
      const x = (i / 64) * SIZE
      const y = SIZE - (arr[bin] / histogram.max) * (SIZE * 0.72)
      cmds.push(`L ${x.toFixed(1)} ${y.toFixed(1)}`)
    }
    cmds.push(`L ${SIZE} ${SIZE} Z`)
    return cmds.join(' ')
  }, [histogram, channel])

  const getCoords = (clientX: number, clientY: number): CurvePoint => {
    const rect = svgRef.current!.getBoundingClientRect()
    const x = clamp01((clientX - rect.left) / rect.width)
    const y = clamp01(1 - (clientY - rect.top) / rect.height)
    return { x, y }
  }

  const handleSvgPointerDown = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!svgRef.current) return
    const pt = getCoords(e.clientX, e.clientY)

    const hitIdx = sortedPoints.findIndex((p) => {
      const dx = (p.x - pt.x) * SIZE
      const dy = (p.y - pt.y) * SIZE
      return Math.hypot(dx, dy) <= 12
    })

    if (hitIdx >= 0) {
      e.currentTarget.setPointerCapture(e.pointerId)
      setDraggingIndex(hitIdx)
      onDragStart?.()
      return
    }

    if (sortedPoints.length < 16) {
      const next = [...sortedPoints, pt].sort((a, b) => a.x - b.x)
      const newIdx = next.findIndex((p) => p === pt)
      e.currentTarget.setPointerCapture(e.pointerId)
      setDraggingIndex(newIdx)
      onDragStart?.()
      onChangePoints(channel, next)
    }
  }

  const handleSvgPointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (draggingIndex === null || !svgRef.current) return
    const pt = getCoords(e.clientX, e.clientY)
    const next = [...sortedPoints]
    const isFirst = draggingIndex === 0
    const isLast = draggingIndex === next.length - 1

    if (isFirst) {
      next[0] = { x: 0, y: pt.y }
    } else if (isLast) {
      next[next.length - 1] = { x: 1, y: pt.y }
    } else {
      const minX = next[draggingIndex - 1].x + 0.02
      const maxX = next[draggingIndex + 1].x - 0.02
      next[draggingIndex] = {
        x: Math.max(minX, Math.min(maxX, pt.x)),
        y: pt.y,
      }
    }
    onChangePoints(channel, next)
  }

  const handleSvgPointerUp = () => {
    if (draggingIndex !== null) {
      setDraggingIndex(null)
      onDragEnd?.()
    }
  }

  const handlePointDoubleClick = (index: number, e: React.MouseEvent) => {
    e.stopPropagation()
    if (sortedPoints.length <= 2) return
    if (index === 0 || index === sortedPoints.length - 1) return
    const next = sortedPoints.filter((_, i) => i !== index)
    onChangePoints(channel, next)
  }

  const inspectIdx = draggingIndex ?? hoveredIndex
  const inspectPoint = inspectIdx !== null ? sortedPoints[inspectIdx] : null

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
      {/* Channel segmented bar */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '8px',
        }}
      >
        <div
          style={{
            display: 'flex',
            backgroundColor: 'var(--panel-2)',
            padding: '2px',
            borderRadius: 'var(--radius-6)',
            border: '1px solid var(--border)',
            gap: '2px',
          }}
        >
          {CHANNELS.map((ch) => {
            const active = ch.id === channel
            return (
              <button
                key={ch.id}
                type="button"
                onClick={() => onChangeChannel(ch.id)}
                aria-pressed={active}
                style={{
                  padding: '4px 10px',
                  borderRadius: 'var(--radius-4)',
                  border: 'none',
                  backgroundColor: active ? 'var(--panel-3)' : 'transparent',
                  color: active ? ch.color : 'var(--muted)',
                  fontSize: 'var(--size-12)',
                  fontWeight: active ? 600 : 400,
                  cursor: 'pointer',
                }}
              >
                {ch.label}
              </button>
            )
          })}
        </div>

        <button
          type="button"
          onClick={() => onResetChannel(channel)}
          title={`Reset ${channel} curve`}
          style={{
            background: 'none',
            border: 'none',
            color: 'var(--muted)',
            cursor: 'pointer',
            fontSize: 'var(--size-12)',
          }}
        >
          Reset Ch
        </button>
      </div>

      {/* Interactive Curve Canvas with embedded Histogram */}
      <div
        style={{
          backgroundColor: '#0D0D10',
          borderRadius: 'var(--radius-6)',
          border: '1px solid var(--border)',
          padding: '10px',
          position: 'relative',
        }}
      >
        <svg
          ref={svgRef}
          viewBox={`0 0 ${SIZE} ${SIZE}`}
          width={SIZE}
          height={SIZE}
          data-testid="curve-editor-svg"
          onPointerDown={handleSvgPointerDown}
          onPointerMove={handleSvgPointerMove}
          onPointerUp={handleSvgPointerUp}
          onPointerCancel={handleSvgPointerUp}
          style={{
            width: '100%',
            aspectRatio: '1 / 1',
            cursor: draggingIndex !== null ? 'grabbing' : 'crosshair',
            touchAction: 'none',
            overflow: 'visible',
            display: 'block',
          }}
        >
          {histPathD && (
            <path d={histPathD} fill="rgba(255, 255, 255, 0.08)" stroke="none" />
          )}

          {[0.25, 0.5, 0.75].map((pos) => (
            <g key={pos}>
              <line
                x1={pos * SIZE}
                y1={0}
                x2={pos * SIZE}
                y2={SIZE}
                stroke="rgba(255,255,255,0.07)"
                strokeWidth={1}
              />
              <line
                x1={0}
                y1={pos * SIZE}
                x2={SIZE}
                y2={pos * SIZE}
                stroke="rgba(255,255,255,0.07)"
                strokeWidth={1}
              />
            </g>
          ))}

          <line
            x1={0}
            y1={SIZE}
            x2={SIZE}
            y2={0}
            stroke="rgba(255,255,255,0.16)"
            strokeDasharray="3 3"
            strokeWidth={1}
          />

          <rect
            x={0}
            y={0}
            width={SIZE}
            height={SIZE}
            fill="none"
            stroke="rgba(255,255,255,0.1)"
            strokeWidth={1}
          />

          <path
            d={pathD}
            fill="none"
            stroke={activeColor}
            strokeWidth={2}
            strokeLinecap="round"
          />

          {sortedPoints.map((pt, idx) => {
            const cx = pt.x * SIZE
            const cy = (1 - pt.y) * SIZE
            const active = draggingIndex === idx || hoveredIndex === idx
            return (
              <circle
                key={`${idx}-${pt.x.toFixed(3)}`}
                cx={cx}
                cy={cy}
                r={active ? 6 : 4.5}
                fill={active ? activeColor : '#0D0D10'}
                stroke={activeColor}
                strokeWidth={2}
                onMouseEnter={() => setHoveredIndex(idx)}
                onMouseLeave={() => setHoveredIndex(null)}
                onDoubleClick={(e) => handlePointDoubleClick(idx, e)}
                style={{ cursor: 'grab' }}
              />
            )
          })}
        </svg>

        {inspectPoint && (
          <div
            style={{
              position: 'absolute',
              top: '14px',
              left: '16px',
              fontFamily: 'var(--font-mono)',
              fontSize: '10px',
              color: 'var(--text)',
              backgroundColor: 'rgba(13, 13, 16, 0.85)',
              padding: '2px 6px',
              borderRadius: '4px',
              border: '1px solid var(--border)',
              pointerEvents: 'none',
            }}
          >
            In {Math.round(inspectPoint.x * 255)} · Out {Math.round(inspectPoint.y * 255)}
          </div>
        )}
      </div>

      {/* Quick curve shapes */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '4px' }}>
        {CURVE_PRESETS.map((preset) => (
          <button
            key={preset.label}
            type="button"
            onClick={() => onChangePoints(channel, preset.points.map((p) => ({ ...p })))}
            style={{
              padding: '5px 4px',
              backgroundColor: 'var(--panel-2)',
              border: '1px solid var(--border)',
              borderRadius: 'var(--radius-4)',
              color: 'var(--muted)',
              fontSize: '11px',
              cursor: 'pointer',
              whiteSpace: 'nowrap',
            }}
          >
            {preset.label}
          </button>
        ))}
      </div>

      <p style={{ fontSize: '11px', color: 'var(--muted)' }}>
        Click curve to add point · Double-click interior point to remove
      </p>
    </div>
  )
}
