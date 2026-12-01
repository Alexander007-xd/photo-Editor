import React, { useState, useEffect, useCallback } from 'react'
import {
  EditState,
  BasicAdjustments,
  CurveChannel,
  CurvePoint,
  HslBand,
  HslBandName,
  GradeWheel,
  EffectsState,
  CropState,
  Preset,
} from '../types/edit'
import { defaults } from '../state/defaults'
import { Canvas } from '../components/Canvas'
import { Histogram } from '../components/Histogram'
import { ExportDialog } from '../components/ExportDialog'
import { BasicPanel } from '../panels/Basic'
import { CurvesPanel } from '../panels/Curves'
import { HslPanel } from '../panels/Hsl'
import { GradingPanel } from '../panels/Grading'
import { LutPanel } from '../panels/Lut'
import { EffectsPanel } from '../panels/Effects'
import { CropPanel } from '../panels/Crop'
import { PresetsPanel } from '../panels/Presets'
import { Filmstrip } from '../components/Filmstrip'
import { computeHistogram, HistogramData } from '../engine/histogram'
import { computeAutoBasic } from '../engine/autoEnhance'
import { computeExportDimensions } from '../engine/geometry'

export interface EditorProps {
  editState: EditState
  imageBitmap: ImageBitmap | null
  defaultExportFormat?: 'jpeg' | 'png' | 'webp'
  defaultExportQuality?: number
  onUpdateBasic: (field: keyof BasicAdjustments, value: number) => void
  onApplyAutoBasic?: (basic: BasicAdjustments) => void
  onResetBasic: () => void
  onUpdateCurves?: (channel: CurveChannel, points: CurvePoint[]) => void
  onResetCurves?: () => void
  onUpdateHsl?: (band: HslBandName, field: keyof HslBand, value: number) => void
  onResetHslBand?: (band: HslBandName) => void
  onResetHsl?: () => void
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
  onDragStart?: () => void
  onDragEnd?: () => void
  onSelectImage?: (path: string) => void
  onDropFile?: (file: File) => void
  onError: (message: string) => void
  onNotify?: (message: string) => void
  onCloseImage: () => void
  onOpenSettings: () => void
  onUndo: () => void
  onRedo: () => void
  canUndo: boolean
  canRedo: boolean
}

type InspectorTab = 'tone' | 'curves' | 'color' | 'looks' | 'crop'

function shallowEqualObj<T extends Record<string, unknown>>(a: T, b: T): boolean {
  const keys = Object.keys(a) as (keyof T)[]
  return keys.every((k) => a[k] === b[k])
}

export function Editor({
  editState,
  imageBitmap,
  defaultExportFormat = 'jpeg',
  defaultExportQuality = 92,
  onUpdateBasic,
  onApplyAutoBasic,
  onResetBasic,
  onUpdateCurves,
  onResetCurves,
  onUpdateHsl,
  onResetHslBand,
  onResetHsl,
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
  onDragStart,
  onDragEnd,
  onSelectImage,
  onDropFile,
  onError,
  onNotify,
  onCloseImage,
  onOpenSettings,
  onUndo,
  onRedo,
  canUndo,
  canRedo,
}: EditorProps): React.JSX.Element {
  const [activeTab, setActiveTab] = useState<InspectorTab>('tone')
  const [showBefore, setShowBefore] = useState(false)
  const [splitMode, setSplitMode] = useState(false)
  const [zoomMultiplier, setZoomMultiplier] = useState(1)
  const [showExportDialog, setShowExportDialog] = useState(false)
  const [isCropOverlayActive, setIsCropOverlayActive] = useState(false)
  const [histogramData, setHistogramData] = useState<HistogramData | null>(null)
  const [latestPixels, setLatestPixels] = useState<{
    pixels: Uint8Array
    width: number
    height: number
  } | null>(null)

  const handleTabSelect = (tab: InspectorTab) => {
    setActiveTab(tab)
    setIsCropOverlayActive(tab === 'crop')
  }

  const fileName =
    editState.sourcePath.split('/').pop()?.split('\\').pop() || 'Untitled'

  const outputDims = imageBitmap
    ? computeExportDimensions(imageBitmap.width, imageBitmap.height, editState.crop, null)
    : null

  // Reset zoom and crop overlay when photo changes
  useEffect(() => {
    setZoomMultiplier(1)
    setIsCropOverlayActive(activeTab === 'crop')
  }, [editState.sourcePath, activeTab])

  // Keyboard shortcuts: \, Ctrl+Z, Ctrl+Y, Ctrl+E, 0 (Fit), 1 (2x)
  useEffect(() => {
    const isTypingTarget = (target: EventTarget | null) =>
      target instanceof HTMLInputElement ||
      target instanceof HTMLTextAreaElement ||
      target instanceof HTMLSelectElement

    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault()
        if (e.shiftKey) onRedo()
        else onUndo()
        return
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') {
        e.preventDefault()
        onRedo()
        return
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'e') {
        e.preventDefault()
        setShowExportDialog(true)
        return
      }
      if (isTypingTarget(e.target)) return
      if (e.key === '\\' && !e.repeat) {
        setShowBefore(true)
      } else if (e.key === '0') {
        setZoomMultiplier(1)
      } else if (e.key === '1' && imageBitmap) {
        setZoomMultiplier(2)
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
  }, [onUndo, onRedo, imageBitmap])

  const handleRenderPixels = useCallback(
    (pixels: Uint8Array, width: number, height: number) => {
      const hist = computeHistogram(pixels, width, height)
      setHistogramData(hist)
      setLatestPixels({ pixels, width, height })
    },
    []
  )

  const handleAutoEnhance = () => {
    if (!onApplyAutoBasic) return
    if (latestPixels) {
      const auto = computeAutoBasic(
        latestPixels.pixels,
        latestPixels.width,
        latestPixels.height
      )
      onApplyAutoBasic(auto)
      onNotify?.('Auto tone balanced')
    }
  }

  const isBasicModified = !shallowEqualObj(editState.basic, defaults.basic)
  const isEffectsModified = !shallowEqualObj(editState.effects, defaults.effects)
  const isCurvesModified =
    JSON.stringify(editState.curves) !== JSON.stringify(defaults.curves)
  const isHslModified =
    JSON.stringify(editState.hsl) !== JSON.stringify(defaults.hsl)
  const isGradingModified =
    JSON.stringify(editState.grading) !== JSON.stringify(defaults.grading)
  const isLutModified = editState.lut.lutId !== null
  const isCropModified =
    JSON.stringify(editState.crop) !== JSON.stringify(defaults.crop)

  const anyModified =
    isBasicModified ||
    isEffectsModified ||
    isCurvesModified ||
    isHslModified ||
    isGradingModified ||
    isLutModified ||
    isCropModified

  const tabMeta: { id: InspectorTab; label: string; modified: boolean }[] = [
    { id: 'tone', label: 'Tone', modified: isBasicModified || isEffectsModified },
    { id: 'curves', label: 'Curves', modified: isCurvesModified },
    { id: 'color', label: 'Color', modified: isHslModified || isGradingModified },
    { id: 'looks', label: 'Looks', modified: isLutModified },
    { id: 'crop', label: 'Crop', modified: isCropModified },
  ]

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
      {/* Top Studio Bar (44px) */}
      <header
        style={{
          height: '44px',
          backgroundColor: 'var(--panel)',
          borderBottom: '1px solid var(--border)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: '0 14px',
          gap: '12px',
          flexShrink: 0,
        }}
      >
        {/* Left: Navigation & Photo Specs */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', minWidth: 0 }}>
          <button
            type="button"
            onClick={onCloseImage}
            style={{
              background: 'none',
              border: 'none',
              color: 'var(--muted)',
              cursor: 'pointer',
              fontSize: 'var(--size-12)',
              fontWeight: 500,
              whiteSpace: 'nowrap',
            }}
          >
            ← Library
          </button>
          <span style={{ color: 'var(--border)' }}>|</span>
          <span
            style={{
              fontWeight: 500,
              fontSize: 'var(--size-13)',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              whiteSpace: 'nowrap',
              color: 'var(--text)',
            }}
            title={fileName}
          >
            {fileName}
          </span>
          {outputDims && (
            <span
              style={{
                fontFamily: 'var(--font-mono)',
                fontSize: '11px',
                color: 'var(--muted)',
                whiteSpace: 'nowrap',
              }}
            >
              {outputDims.width} × {outputDims.height} px
            </span>
          )}
        </div>

        {/* Center: Viewport Zoom & Compare */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '4px', flexShrink: 0 }}>
          <div
            style={{
              display: 'flex',
              backgroundColor: 'var(--panel-2)',
              borderRadius: 'var(--radius-6)',
              border: '1px solid var(--border)',
              padding: '2px',
              gap: '2px',
            }}
          >
            {[
              { label: 'Fit', mult: 1, title: 'Fit to screen (0)' },
              { label: '1.5×', mult: 1.5, title: '150% zoom' },
              { label: '2×', mult: 2, title: '200% detail view (1)' },
            ].map((z) => {
              const active = Math.abs(zoomMultiplier - z.mult) < 0.05
              return (
                <button
                  key={z.label}
                  type="button"
                  onClick={() => setZoomMultiplier(z.mult)}
                  title={z.title}
                  style={{
                    padding: '3px 8px',
                    backgroundColor: active ? 'var(--panel-3)' : 'transparent',
                    border: 'none',
                    borderRadius: '4px',
                    color: active ? 'var(--text)' : 'var(--muted)',
                    cursor: 'pointer',
                    fontSize: '11px',
                    fontFamily: 'var(--font-mono)',
                    fontWeight: active ? 600 : 400,
                    whiteSpace: 'nowrap',
                  }}
                >
                  {z.label}
                </button>
              )
            })}
          </div>

          <span style={{ color: 'var(--border)', margin: '0 4px' }}>|</span>

          <button
            type="button"
            onClick={() => setSplitMode((v) => !v)}
            aria-pressed={splitMode}
            title="Toggle split original/graded view"
            style={{
              padding: '4px 10px',
              backgroundColor: splitMode ? 'var(--accent)' : 'var(--panel-2)',
              border: splitMode ? '1px solid var(--accent)' : '1px solid var(--border)',
              borderRadius: 'var(--radius-6)',
              color: splitMode ? '#fff' : 'var(--text)',
              cursor: 'pointer',
              fontSize: 'var(--size-12)',
              fontWeight: 500,
              whiteSpace: 'nowrap',
            }}
          >
            Split
          </button>

          <button
            type="button"
            onMouseDown={() => setShowBefore(true)}
            onMouseUp={() => setShowBefore(false)}
            onMouseLeave={() => setShowBefore(false)}
            title="Hold to show original (\)"
            style={{
              padding: '4px 10px',
              backgroundColor: showBefore ? 'var(--accent)' : 'var(--panel-2)',
              border: showBefore ? '1px solid var(--accent)' : '1px solid var(--border)',
              borderRadius: 'var(--radius-6)',
              color: showBefore ? '#fff' : 'var(--text)',
              cursor: 'pointer',
              fontSize: 'var(--size-12)',
              fontWeight: 500,
              whiteSpace: 'nowrap',
            }}
          >
            Before / After
          </button>
        </div>

        {/* Right: History, Reset, Settings & Export */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexShrink: 0 }}>
          <button
            type="button"
            onClick={onUndo}
            disabled={!canUndo}
            title="Undo (Ctrl+Z)"
            style={{
              padding: '4px 8px',
              backgroundColor: 'var(--panel-2)',
              border: '1px solid var(--border)',
              borderRadius: 'var(--radius-6)',
              color: canUndo ? 'var(--text)' : 'var(--muted)',
              opacity: canUndo ? 1 : 0.55,
              cursor: canUndo ? 'pointer' : 'default',
              fontSize: 'var(--size-12)',
              whiteSpace: 'nowrap',
            }}
          >
            Undo
          </button>
          <button
            type="button"
            onClick={onRedo}
            disabled={!canRedo}
            title="Redo (Ctrl+Y)"
            style={{
              padding: '4px 8px',
              backgroundColor: 'var(--panel-2)',
              border: '1px solid var(--border)',
              borderRadius: 'var(--radius-6)',
              color: canRedo ? 'var(--text)' : 'var(--muted)',
              opacity: canRedo ? 1 : 0.55,
              cursor: canRedo ? 'pointer' : 'default',
              fontSize: 'var(--size-12)',
              whiteSpace: 'nowrap',
            }}
          >
            Redo
          </button>
          {onResetAll && (
            <button
              type="button"
              onClick={onResetAll}
              disabled={!anyModified}
              title="Reset all adjustments"
              style={{
                padding: '4px 8px',
                backgroundColor: 'transparent',
                border: '1px solid var(--border)',
                borderRadius: 'var(--radius-6)',
                color: anyModified ? 'var(--text)' : 'var(--muted)',
                opacity: anyModified ? 1 : 0.5,
                cursor: anyModified ? 'pointer' : 'default',
                fontSize: 'var(--size-12)',
                whiteSpace: 'nowrap',
              }}
            >
              Reset
            </button>
          )}
          <button
            type="button"
            onClick={onOpenSettings}
            title="Settings"
            aria-label="Settings"
            style={{
              padding: '4px 8px',
              backgroundColor: 'var(--panel-2)',
              border: '1px solid var(--border)',
              borderRadius: 'var(--radius-6)',
              color: 'var(--text)',
              cursor: 'pointer',
              fontSize: 'var(--size-12)',
              whiteSpace: 'nowrap',
            }}
          >
            Settings
          </button>
          <button
            type="button"
            onClick={() => setShowExportDialog(true)}
            title="Export Image (Ctrl+E)"
            style={{
              padding: '5px 14px',
              backgroundColor: 'var(--accent)',
              border: 'none',
              borderRadius: 'var(--radius-6)',
              color: '#fff',
              fontWeight: 600,
              cursor: 'pointer',
              fontSize: 'var(--size-12)',
              whiteSpace: 'nowrap',
            }}
          >
            Export
          </button>
        </div>
      </header>

      {/* Main Workspace (Canvas + 356px Studio Inspector) */}
      <div style={{ flex: 1, display: 'flex', overflow: 'hidden', minHeight: 0 }}>
        <div style={{ flex: 1, height: '100%', position: 'relative', minWidth: 0 }}>
          <Canvas
            imageBitmap={imageBitmap}
            basic={editState.basic}
            curves={editState.curves}
            hsl={editState.hsl}
            grading={editState.grading}
            lut={editState.lut}
            effects={editState.effects}
            crop={editState.crop}
            showBefore={showBefore}
            splitMode={splitMode}
            isCropOverlayActive={isCropOverlayActive}
            zoomMultiplier={zoomMultiplier}
            onZoomChange={setZoomMultiplier}
            onCropChange={onUpdateCrop}
            onCropDragStart={onDragStart}
            onCropDragEnd={onDragEnd}
            onDropFile={onDropFile}
            onRenderPixels={handleRenderPixels}
          />
        </div>

        {/* Right Studio Inspector (356px) */}
        <aside
          aria-label="Color grading inspector"
          style={{
            width: '356px',
            height: '100%',
            backgroundColor: 'var(--panel)',
            borderLeft: '1px solid var(--border)',
            display: 'flex',
            flexDirection: 'column',
            flexShrink: 0,
            overflow: 'hidden',
          }}
        >
          {/* Persistent Live Histogram */}
          <div
            style={{
              padding: '12px 16px 10px',
              borderBottom: '1px solid var(--border-subtle)',
              flexShrink: 0,
            }}
          >
            <Histogram data={histogramData} width={324} height={82} />
          </div>

          {/* 5-Tab Segmented Studio Bar */}
          <nav
            role="tablist"
            aria-label="Grading Modules"
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(5, 1fr)',
              borderBottom: '1px solid var(--border)',
              backgroundColor: 'var(--panel)',
              flexShrink: 0,
            }}
          >
            {tabMeta.map((tab) => {
              const active = activeTab === tab.id
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => handleTabSelect(tab.id)}
                  style={{
                    position: 'relative',
                    padding: '10px 4px',
                    backgroundColor: active ? 'var(--panel-2)' : 'transparent',
                    border: 'none',
                    borderBottom: active
                      ? '2px solid var(--accent)'
                      : '2px solid transparent',
                    color: active
                      ? 'var(--text)'
                      : tab.modified
                      ? 'var(--accent)'
                      : 'var(--muted)',
                    fontSize: '12px',
                    fontWeight: active ? 600 : 500,
                    cursor: 'pointer',
                    whiteSpace: 'nowrap',
                    textAlign: 'center',
                    transition: 'color 120ms ease, background-color 120ms ease',
                  }}
                >
                  {tab.label}
                </button>
              )
            })}
          </nav>

          {/* Active Tab Content */}
          <div
            style={{
              flex: 1,
              overflowY: 'auto',
              padding: '14px 16px 24px',
              display: 'flex',
              flexDirection: 'column',
              gap: '16px',
            }}
          >
            {activeTab === 'tone' && (
              <>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                    }}
                  >
                    <span
                      style={{
                        fontSize: '11px',
                        fontWeight: 600,
                        letterSpacing: '0.04em',
                        textTransform: 'uppercase',
                        color: 'var(--muted)',
                      }}
                    >
                      Basic Tone
                    </span>
                    {isBasicModified && (
                      <button
                        type="button"
                        onClick={onResetBasic}
                        style={{
                          background: 'none',
                          border: 'none',
                          color: 'var(--muted)',
                          cursor: 'pointer',
                          fontSize: '11px',
                        }}
                      >
                        Reset
                      </button>
                    )}
                  </div>
                  <BasicPanel
                    embedded
                    basic={editState.basic}
                    onChange={onUpdateBasic}
                    onAutoEnhance={onApplyAutoBasic ? handleAutoEnhance : undefined}
                    onDragStart={onDragStart}
                    onDragEnd={onDragEnd}
                    onResetSection={onResetBasic}
                  />
                </div>

                <div style={{ borderTop: '1px solid var(--border-subtle)', paddingTop: '14px' }}>
                  <EffectsPanel
                    embedded
                    effects={editState.effects}
                    onChange={onUpdateEffects}
                    onDragStart={onDragStart}
                    onDragEnd={onDragEnd}
                    onResetSection={onResetEffects}
                  />
                </div>
              </>
            )}

            {activeTab === 'curves' && onUpdateCurves && onResetCurves && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                  }}
                >
                  <span
                    style={{
                      fontSize: '11px',
                      fontWeight: 600,
                      letterSpacing: '0.04em',
                      textTransform: 'uppercase',
                      color: 'var(--muted)',
                    }}
                  >
                    Parametric Tone Curve
                  </span>
                  {isCurvesModified && (
                    <button
                      type="button"
                      onClick={onResetCurves}
                      style={{
                        background: 'none',
                        border: 'none',
                        color: 'var(--muted)',
                        cursor: 'pointer',
                        fontSize: '11px',
                      }}
                    >
                      Reset All Curves
                    </button>
                  )}
                </div>
                <CurvesPanel
                  curves={editState.curves}
                  histogram={histogramData}
                  onChangePoints={onUpdateCurves}
                  onDragStart={onDragStart}
                  onDragEnd={onDragEnd}
                />
              </div>
            )}

            {activeTab === 'color' && (
              <>
                {onUpdateHsl && onResetHsl && (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                      }}
                    >
                      <span
                        style={{
                          fontSize: '11px',
                          fontWeight: 600,
                          letterSpacing: '0.04em',
                          textTransform: 'uppercase',
                          color: 'var(--muted)',
                        }}
                      >
                        HSL Color Mixer
                      </span>
                      {isHslModified && (
                        <button
                          type="button"
                          onClick={onResetHsl}
                          style={{
                            background: 'none',
                            border: 'none',
                            color: 'var(--muted)',
                            cursor: 'pointer',
                            fontSize: '11px',
                          }}
                        >
                          Reset All Bands
                        </button>
                      )}
                    </div>
                    <HslPanel
                      hsl={editState.hsl}
                      onChange={onUpdateHsl}
                      onResetBand={onResetHslBand}
                      onDragStart={onDragStart}
                      onDragEnd={onDragEnd}
                    />
                  </div>
                )}

                <div
                  style={{
                    borderTop: '1px solid var(--border-subtle)',
                    paddingTop: '14px',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '10px',
                  }}
                >
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                    }}
                  >
                    <span
                      style={{
                        fontSize: '11px',
                        fontWeight: 600,
                        letterSpacing: '0.04em',
                        textTransform: 'uppercase',
                        color: 'var(--muted)',
                      }}
                    >
                      3-Way Colour Wheels
                    </span>
                    {isGradingModified && (
                      <button
                        type="button"
                        onClick={onResetGrading}
                        style={{
                          background: 'none',
                          border: 'none',
                          color: 'var(--muted)',
                          cursor: 'pointer',
                          fontSize: '11px',
                        }}
                      >
                        Reset Wheels
                      </button>
                    )}
                  </div>
                  <GradingPanel
                    embedded
                    grading={editState.grading}
                    onWheelChange={onUpdateGradingWheel}
                    onParamChange={onUpdateGradingParam}
                    onDragStart={onDragStart}
                    onDragEnd={onDragEnd}
                    onResetSection={onResetGrading}
                  />
                </div>
              </>
            )}

            {activeTab === 'looks' && (
              <>
                <LutPanel
                  embedded
                  imageBitmap={imageBitmap}
                  lut={editState.lut}
                  onChange={onUpdateLut}
                  onDragStart={onDragStart}
                  onDragEnd={onDragEnd}
                  onNotify={onNotify}
                  onError={onError}
                  onResetSection={onResetLut}
                />

                {onApplyPreset && onResetAll && (
                  <div
                    style={{
                      borderTop: '1px solid var(--border-subtle)',
                      paddingTop: '14px',
                    }}
                  >
                    <PresetsPanel
                      embedded
                      currentEditState={editState}
                      onApplyPreset={onApplyPreset}
                      onResetSection={onResetAll}
                      onNotify={onNotify}
                    />
                  </div>
                )}
              </>
            )}

            {activeTab === 'crop' && onUpdateCrop && onResetCrop && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                  }}
                >
                  <span
                    style={{
                      fontSize: '11px',
                      fontWeight: 600,
                      letterSpacing: '0.04em',
                      textTransform: 'uppercase',
                      color: 'var(--muted)',
                    }}
                  >
                    Crop &amp; Geometry
                  </span>
                  {isCropModified && (
                    <button
                      type="button"
                      onClick={onResetCrop}
                      style={{
                        background: 'none',
                        border: 'none',
                        color: 'var(--muted)',
                        cursor: 'pointer',
                        fontSize: '11px',
                      }}
                    >
                      Reset Geometry
                    </button>
                  )}
                </div>
                <CropPanel
                  embedded
                  crop={editState.crop}
                  imageWidth={imageBitmap?.width}
                  imageHeight={imageBitmap?.height}
                  isCropOverlayActive={isCropOverlayActive}
                  onToggleCropOverlay={() => setIsCropOverlayActive((v) => !v)}
                  onChange={(c) => onUpdateCrop(c)}
                  onDragStart={onDragStart}
                  onDragEnd={onDragEnd}
                  onResetSection={onResetCrop}
                />
              </div>
            )}
          </div>
        </aside>
      </div>

      {/* Bottom Filmstrip (84px) */}
      {onSelectImage && (
        <Filmstrip
          currentPath={editState.sourcePath}
          onSelectImage={onSelectImage}
          onError={onError}
        />
      )}

      {/* Export Dialog */}
      {showExportDialog && (
        <ExportDialog
          imageBitmap={imageBitmap}
          editState={editState}
          defaultFormat={defaultExportFormat}
          defaultQuality={defaultExportQuality}
          onClose={() => setShowExportDialog(false)}
          onExportSuccess={(name) => onNotify?.(`Exported ${name}`)}
          onError={onError}
        />
      )}
    </div>
  )
}
