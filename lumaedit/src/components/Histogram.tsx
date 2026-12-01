import React, { useEffect, useRef } from 'react'
import { HistogramData } from '../engine/histogram'

export interface HistogramProps {
  data: HistogramData | null
  width?: number
  height?: number
}

export function Histogram({
  data,
  width = 312,
  height = 84,
}: HistogramProps): React.JSX.Element {
  const canvasRef = useRef<HTMLCanvasElement | null>(null)

  const shadowClipped = data && data.max > 0 ? data.l[0] > data.max * 0.12 : false
  const highlightClipped = data && data.max > 0 ? data.l[255] > data.max * 0.12 : false

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    ctx.clearRect(0, 0, width, height)
    ctx.fillStyle = '#0D0D10'
    ctx.fillRect(0, 0, width, height)

    // Subtle tonal zone grid lines (Blacks / Shadows / Mid / Highlights / Whites)
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.06)'
    ctx.lineWidth = 1
    for (const frac of [0.2, 0.4, 0.6, 0.8]) {
      const gx = Math.round(frac * width) + 0.5
      ctx.beginPath()
      ctx.moveTo(gx, 0)
      ctx.lineTo(gx, height)
      ctx.stroke()
    }

    if (!data || data.max === 0) {
      ctx.fillStyle = '#6B6B76'
      ctx.font = '11px system-ui'
      ctx.textAlign = 'center'
      ctx.fillText('Histogram', width / 2, height / 2 + 4)
      return
    }

    const drawChannel = (
      channelData: Uint32Array,
      strokeColor: string,
      fillColor: string
    ) => {
      ctx.beginPath()
      ctx.moveTo(0, height)

      for (let i = 0; i < 256; i++) {
        const x = (i / 255) * width
        const count = channelData[i]
        const h = (count / data.max) * (height - 6)
        const y = height - h
        ctx.lineTo(x, y)
      }

      ctx.lineTo(width, height)
      ctx.closePath()
      ctx.fillStyle = fillColor
      ctx.fill()
      ctx.strokeStyle = strokeColor
      ctx.lineWidth = 1
      ctx.stroke()
    }

    ctx.globalCompositeOperation = 'screen'
    drawChannel(data.r, 'rgba(239, 68, 68, 0.78)', 'rgba(239, 68, 68, 0.22)')
    drawChannel(data.g, 'rgba(34, 197, 94, 0.78)', 'rgba(34, 197, 94, 0.22)')
    drawChannel(data.b, 'rgba(59, 130, 246, 0.82)', 'rgba(59, 130, 246, 0.24)')

    ctx.globalCompositeOperation = 'source-over'
    ctx.beginPath()
    for (let i = 0; i < 256; i++) {
      const x = (i / 255) * width
      const count = data.l[i]
      const h = (count / data.max) * (height - 6)
      const y = height - h
      if (i === 0) ctx.moveTo(x, y)
      else ctx.lineTo(x, y)
    }
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.5)'
    ctx.lineWidth = 1
    ctx.stroke()
  }, [data, width, height])

  return (
    <div
      style={{
        position: 'relative',
        width: '100%',
        backgroundColor: '#0D0D10',
        borderRadius: 'var(--radius-6)',
        border: '1px solid var(--border)',
        overflow: 'hidden',
      }}
    >
      <canvas
        ref={canvasRef}
        width={width}
        height={height}
        style={{
          width: '100%',
          height: `${height}px`,
          display: 'block',
        }}
      />
      <div
        aria-hidden="true"
        style={{
          position: 'absolute',
          top: '5px',
          left: '6px',
          right: '6px',
          display: 'flex',
          justifyContent: 'space-between',
          pointerEvents: 'none',
          fontSize: '9px',
          fontFamily: 'var(--font-mono)',
          letterSpacing: '0.04em',
        }}
      >
        <span
          title="Shadow clipping indicator"
          style={{
            color: shadowClipped ? '#60A5FA' : 'rgba(255,255,255,0.2)',
            fontWeight: 600,
          }}
        >
          ▲ S
        </span>
        <span
          title="Highlight clipping indicator"
          style={{
            color: highlightClipped ? '#F87171' : 'rgba(255,255,255,0.2)',
            fontWeight: 600,
          }}
        >
          H ▲
        </span>
      </div>
    </div>
  )
}
