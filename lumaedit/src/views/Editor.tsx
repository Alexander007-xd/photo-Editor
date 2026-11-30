import React, { useState, useEffect, useCallback } from 'react'
import {
  EditState,
  BasicAdjustments,
  GradeWheel,
  EffectsState,
  CropState,
  Preset,
} from '../types/edit'
import { Canvas } from '../components/Canvas'
import { Histogram } from '../components/Histogram'
import { BasicPanel } from '../panels/Basic'
import { GradingPanel } from '../panels/Grading'
import { LutPanel } from '../panels/Lut'
import { EffectsPanel } from '../panels/Effects'
import { CropPanel } from '../panels/Crop'
import { PresetsPanel } from '../panels/Presets'
import { Filmstrip } from '../components/Filmstrip'
import { computeHistogram, HistogramData } from '../engine/histogram'

export interface EditorProps {
  editState: EditState
  imageBitmap: ImageBitmap | null
  onUpdateBasic: (field: keyof BasicAdjustments, value: number) => void
  onResetBasic: () => void
  onUpdateGradingWheel: (
    wheel: 'shadows' | 'midtones' | 'highlights',
    field: keyof GradeWheel,
    value: number
  ) => void
  onUpdateGradingParam: (param: 'blending' | 'balance', value: number) => void
  onResetGrading: () => void
  onUpdateLut: (lutId: string | null, intensity: number) => void
  onResetLut: () => void
  onUpdateEffects: (field: keyof EffectsState, value: number) => void
  onResetEffects: () => void
  onUpdateCrop?: (crop: Partial<CropState>) => void
  onResetCrop?: () => void
  onApplyPreset?: (preset: Preset) => void
  onResetAll?: () => void
  onSelectImage?: (path: string) => void
  onError: (message: string) => void
  onCloseImage: () => void
  onOpenSettings: () => void
  onUndo: () => void
  onRedo: () => void
  canUndo: boolean
  canRedo: boolean
}

export function Editor({
  editState,
  imageBitmap,
  onUpdateBasic,
  onResetBasic,
  onUpdateGradingWheel,
  onUpdateGradingParam,
  onResetGrading,
  onUpdateLut,
  onResetLut,
  onUpdateEffects,
  onResetEffects,
  onUpdateCrop,
  onResetCrop,
  onApplyPreset,
  onResetAll,
  onSelectImage,
  onError,
  onCloseImage,
  onOpenSettings,
  onUndo,
  onRedo,
  canUndo,
  canRedo,
}: EditorProps): React.JSX.Element {
  const [showBefore, setShowBefore] = useState(false)
  const [histogramData, setHistogramData] = useState<HistogramData | null>(null)

  const fileName =
    editState.sourcePath.split('/').pop()?.split('\\').pop() || 'Untitled'

  // Keyboard shortcut: holding '\' shows original
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === '\\' && !e.repeat) {
        setShowBefore(true)
      }
    }

    const handleKeyUp = (e: KeyboardEvent) => {
      if (e.key === '\\') {
        setShowBefore(false)
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    window.addEventListener('keyup', handleKeyUp)

    return () => {
      window.removeEventListener('keydown', handleKeyDown)
      window.removeEventListener('keyup', handleKeyUp)
    }
  }, [])

  const handleRenderPixels = useCallback(
    (pixels: Uint8Array, width: number, height: number) => {
      const hist = computeHistogram(pixels, width, height)
      setHistogramData(hist)
    },
    []
  )

  return (
    <div
      style={{
        width: '100vw',
        height: '100vh',
        backgroundColor: 'var(--bg)',
        color: 'var(--text)',
        display: 'flex',
        flexDirection: 'column',
        overflow: 'hidden',
      }}
    >
      {/* Top bar (44 px) */}
      <div
        style={{
          height: '44px',
          backgroundColor: 'var(--panel)',
          borderBottom: '1px solid var(--border)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: '0 16px',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          <button
            onClick={onCloseImage}
            style={{
              background: 'none',
              border: 'none',
              color: 'var(--text)',
              cursor: 'pointer',
              fontSize: 'var(--size-13)',
            }}
          >
            ← Home
          </button>
          <span style={{ color: 'var(--muted)' }}>|</span>
          <span style={{ fontWeight: 500 }}>{fileName}</span>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          {/* Before/After button */}
          <button
            onMouseDown={() => setShowBefore(true)}
            onMouseUp={() => setShowBefore(false)}
            onMouseLeave={() => setShowBefore(false)}
            title="Hold to show original (\)"
            style={{
              padding: '4px 10px',
              backgroundColor: showBefore ? 'var(--accent)' : 'var(--panel-2)',
              border: '1px solid var(--border)',
              borderRadius: 'var(--radius-6)',
              color: showBefore ? '#fff' : 'var(--text)',
              cursor: 'pointer',
              fontSize: 'var(--size-12)',
              fontWeight: 500,
            }}
          >
            Before / After (\)
          </button>

          <button
            onClick={onUndo}
            disabled={!canUndo}
            style={{
              padding: '4px 8px',
              backgroundColor: 'var(--panel-2)',
              border: '1px solid var(--border)',
              borderRadius: 'var(--radius-6)',
              color: canUndo ? 'var(--text)' : 'var(--muted)',
              cursor: canUndo ? 'pointer' : 'default',
            }}
          >
            Undo
          </button>
          <button
            onClick={onRedo}
            disabled={!canRedo}
            style={{
              padding: '4px 8px',
              backgroundColor: 'var(--panel-2)',
              border: '1px solid var(--border)',
              borderRadius: 'var(--radius-6)',
              color: canRedo ? 'var(--text)' : 'var(--muted)',
              cursor: canRedo ? 'pointer' : 'default',
            }}
          >
            Redo
          </button>
          <button
            onClick={onOpenSettings}
            style={{
              background: 'none',
              border: 'none',
              cursor: 'pointer',
              fontSize: 'var(--size-15)',
            }}
          >
            ⚙️
          </button>
          <button
            style={{
              padding: '6px 16px',
              backgroundColor: 'var(--accent)',
              border: 'none',
              borderRadius: 'var(--radius-6)',
              color: '#fff',
              fontWeight: 500,
              cursor: 'pointer',
            }}
          >
            Export
          </button>
        </div>
      </div>

      {/* Main body (Canvas + Right Panel) */}
      <div style={{ flex: 1, display: 'flex', overflow: 'hidden' }}>
        <div style={{ flex: 1, height: '100%', position: 'relative' }}>
          <Canvas
            imageBitmap={imageBitmap}
            basic={editState.basic}
            curves={editState.curves}
            grading={editState.grading}
            lut={editState.lut}
            effects={editState.effects}
            crop={editState.crop}
            showBefore={showBefore}
            onRenderPixels={handleRenderPixels}
          />
        </div>

        {/* Right panel (320px) */}
        <div
          style={{
            width: '320px',
            height: '100%',
            backgroundColor: 'var(--panel)',
            borderLeft: '1px solid var(--border)',
            overflowY: 'auto',
            padding: '16px',
          }}
        >
          {/* Histogram on top */}
          <Histogram data={histogramData} />

          {onApplyPreset && onResetAll && (
            <PresetsPanel
              currentEditState={editState}
              onApplyPreset={onApplyPreset}
              onResetSection={onResetAll}
            />
          )}

          <BasicPanel
            basic={editState.basic}
            onChange={onUpdateBasic}
            onResetSection={onResetBasic}
          />
          <GradingPanel
            grading={editState.grading}
            onWheelChange={onUpdateGradingWheel}
            onParamChange={onUpdateGradingParam}
            onResetSection={onResetGrading}
          />
          <LutPanel
            lut={editState.lut}
            onChange={onUpdateLut}
            onResetSection={onResetLut}
          />
          {onUpdateCrop && onResetCrop && (
            <CropPanel
              crop={editState.crop}
              onChange={(c) => onUpdateCrop(c)}
              onResetSection={onResetCrop}
            />
          )}
          <EffectsPanel
            effects={editState.effects}
            onChange={onUpdateEffects}
            onResetSection={onResetEffects}
          />
        </div>
      </div>

      {/* Bottom: Filmstrip (84 px) */}
      {onSelectImage && (
        <Filmstrip
          currentPath={editState.sourcePath}
          onSelectImage={onSelectImage}
          onError={onError}
        />
      )}
    </div>
  )
}
