import React, { useState } from 'react'
import { CurveChannel, CurvePoint, CurvesState } from '../types/edit'
import { HistogramData } from '../engine/histogram'
import { CurveEditor } from '../components/CurveEditor'

export interface CurvesPanelProps {
  curves: CurvesState
  histogram?: HistogramData | null
  onChangePoints: (channel: CurveChannel, points: CurvePoint[]) => void
  onDragStart?: () => void
  onDragEnd?: () => void
}

const DEFAULT_CHANNEL_POINTS: CurvePoint[] = [
  { x: 0, y: 0 },
  { x: 1, y: 1 },
]

export function CurvesPanel({
  curves,
  histogram,
  onChangePoints,
  onDragStart,
  onDragEnd,
}: CurvesPanelProps): React.JSX.Element {
  const [channel, setChannel] = useState<CurveChannel>('master')

  const handleResetChannel = (ch: CurveChannel) => {
    onChangePoints(
      ch,
      DEFAULT_CHANNEL_POINTS.map((p) => ({ ...p }))
    )
  }

  return (
    <CurveEditor
      channel={channel}
      points={curves[channel]}
      histogram={histogram}
      onChangeChannel={setChannel}
      onChangePoints={onChangePoints}
      onResetChannel={handleResetChannel}
      onDragStart={onDragStart}
      onDragEnd={onDragEnd}
    />
  )
}
