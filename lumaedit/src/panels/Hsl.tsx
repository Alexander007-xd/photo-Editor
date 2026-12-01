import React, { useState } from 'react'
import { HslBand, HslBandName, HslState } from '../types/edit'
import { Slider } from '../components/Slider'

export interface HslPanelProps {
  hsl: HslState
  onChange: (band: HslBandName, field: keyof HslBand, value: number) => void
  onResetBand?: (band: HslBandName) => void
  onDragStart?: () => void
  onDragEnd?: () => void
}

const BANDS: {
  id: HslBandName
  label: string
  color: string
  huePrev: string
  hueNext: string
}[] = [
  { id: 'red', label: 'Red', color: '#E04B4B', huePrev: '#D656A6', hueNext: '#E68A3E' },
  { id: 'orange', label: 'Orange', color: '#E68A3E', huePrev: '#E04B4B', hueNext: '#DFC740' },
  { id: 'yellow', label: 'Yellow', color: '#DFC740', huePrev: '#E68A3E', hueNext: '#4DBD68' },
  { id: 'green', label: 'Green', color: '#4DBD68', huePrev: '#DFC740', hueNext: '#42BDBD' },
  { id: 'aqua', label: 'Aqua', color: '#42BDBD', huePrev: '#4DBD68', hueNext: '#4E7FE8' },
  { id: 'blue', label: 'Blue', color: '#4E7FE8', huePrev: '#42BDBD', hueNext: '#9462E3' },
  { id: 'purple', label: 'Purple', color: '#9462E3', huePrev: '#4E7FE8', hueNext: '#D656A6' },
  { id: 'magenta', label: 'Magenta', color: '#D656A6', huePrev: '#9462E3', hueNext: '#E04B4B' },
]

export function HslPanel({
  hsl,
  onChange,
  onResetBand,
  onDragStart,
  onDragEnd,
}: HslPanelProps): React.JSX.Element {
  const [selectedBand, setSelectedBand] = useState<HslBandName>('red')
  const currentBand = hsl[selectedBand]
  const currentMeta = BANDS.find((b) => b.id === selectedBand)!

  const hasBandEdits = (band: HslBandName) => {
    const b = hsl[band]
    return b.hue !== 0 || b.sat !== 0 || b.lum !== 0
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
      <div
        role="radiogroup"
        aria-label="HSL Color Bands"
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(8, 1fr)',
          gap: '6px',
          padding: '4px 0',
        }}
      >
        {BANDS.map((band) => {
          const isSelected = band.id === selectedBand
          const edited = hasBandEdits(band.id)
          return (
            <button
              key={band.id}
              type="button"
              role="radio"
              aria-checked={isSelected}
              aria-label={`Select ${band.label} band`}
              title={band.label}
              onClick={() => setSelectedBand(band.id)}
              style={{
                width: '26px',
                height: '26px',
                justifySelf: 'center',
                borderRadius: '50%',
                backgroundColor: band.color,
                border: isSelected
                  ? '2px solid #ffffff'
                  : edited
                    ? '2px solid rgba(255,255,255,0.45)'
                    : '2px solid transparent',
                boxShadow: isSelected ? '0 0 0 2px var(--accent)' : 'none',
                cursor: 'pointer',
                padding: 0,
                transition: 'transform 120ms ease',
                transform: isSelected ? 'scale(1.1)' : 'scale(1)',
              }}
            />
          )
        })}
      </div>

      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          fontSize: 'var(--size-12)',
          color: 'var(--text)',
        }}
      >
        <span style={{ fontWeight: 500 }}>{currentMeta.label} Range</span>
        {onResetBand && hasBandEdits(selectedBand) && (
          <button
            type="button"
            onClick={() => onResetBand(selectedBand)}
            style={{
              background: 'none',
              border: 'none',
              color: 'var(--muted)',
              cursor: 'pointer',
              fontSize: '11px',
            }}
          >
            Reset {currentMeta.label}
          </button>
        )}
      </div>

      <Slider
        label="Hue"
        value={currentBand.hue}
        min={-100}
        max={100}
        trackGradient={`linear-gradient(90deg, ${currentMeta.huePrev} 0%, ${currentMeta.color} 50%, ${currentMeta.hueNext} 100%)`}
        onChange={(v) => onChange(selectedBand, 'hue', v)}
        onDragStart={onDragStart}
        onDragEnd={onDragEnd}
      />
      <Slider
        label="Saturation"
        value={currentBand.sat}
        min={-100}
        max={100}
        trackGradient={`linear-gradient(90deg, #52525B 0%, ${currentMeta.color} 100%)`}
        onChange={(v) => onChange(selectedBand, 'sat', v)}
        onDragStart={onDragStart}
        onDragEnd={onDragEnd}
      />
      <Slider
        label="Luminance"
        value={currentBand.lum}
        min={-100}
        max={100}
        trackGradient={`linear-gradient(90deg, #18181B 0%, ${currentMeta.color} 50%, #F4F4F5 100%)`}
        onChange={(v) => onChange(selectedBand, 'lum', v)}
        onDragStart={onDragStart}
        onDragEnd={onDragEnd}
      />
    </div>
  )
}
