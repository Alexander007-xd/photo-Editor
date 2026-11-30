import React, { useEffect, useRef } from 'react'
import { HistogramData } from '../engine/histogram'

export interface HistogramProps {
  data: HistogramData | null
  width?: number
  height?: number
}

export function Histogram({
  data,
  width = 280,
  height = 80,
}: HistogramProps): React.JSX.Element {
  const canvasRef = useRef<HTMLCanvasElement | null>(null)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    ctx.clearRect(0, 0, width, height)

    // Background
    ctx.fillStyle = '#18181c'
    ctx.fillRect(0, 0, width, height)

    if (!data || data.max === 0) {
      ctx.fillStyle = '#666'
      ctx.font = '12px system-ui'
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
        const h = (count / data.max) * (height - 4)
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

    // Blend channels together
    ctx.globalCompositeOperation = 'screen'

    // Red
    drawChannel(data.r, 'rgba(255, 80, 80, 0.8)', 'rgba(255, 50, 50, 0.25)')
    // Green
    drawChannel(data.g, 'rgba(80, 255, 80, 0.8)', 'rgba(50, 255, 50, 0.25)')
    // Blue
    drawChannel(data.b, 'rgba(80, 140, 255, 0.8)', 'rgba(50, 100, 255, 0.25)')

    // Luminance
    ctx.globalCompositeOperation = 'source-over'
    ctx.beginPath()
    for (let i = 0; i < 256; i++) {
      const x = (i / 255) * width
      const count = data.l[i]
      const h = (count / data.max) * (height - 4)
      const y = height - h
      if (i === 0) ctx.moveTo(x, y)
      else ctx.lineTo(x, y)
    }
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.6)'
    ctx.lineWidth = 1
    ctx.stroke()
  }, [data, width, height])

  return (
    <div
      style={{
        width: '100%',
        backgroundColor: 'var(--panel)',
        borderRadius: 'var(--radius-6)',
        padding: '8px',
        marginBottom: '12px',
        border: '1px solid var(--border)',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
      }}
    >
      <canvas
        ref={canvasRef}
        width={width}
        height={height}
        style={{
          width: '100%',
          height: `${height}px`,
          borderRadius: '4px',
          display: 'block',
        }}
      />
    </div>
  )
}
