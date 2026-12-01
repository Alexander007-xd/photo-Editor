import React, { useEffect, useRef, useState } from 'react'
import {
  createRenderer,
  disposeRenderer,
  resizeRenderer,
  uploadTexture,
  upload3DLutTexture,
  drawImage,
  clearCanvas,
  readPreviewPixels,
  RendererContext,
} from '../engine/renderer'
import {
  BasicAdjustments,
  CurvesState,
  HslState,
  GradingState,
  LutState,
  EffectsState,
  CropState,
} from '../types/edit'
import { defaults } from '../state/defaults'
import { readLut } from '../ipc'
import { parseCube } from '../engine/lut'
import {
  computeFitRect,
  computeUncroppedFitRect,
  getEffectiveImageDimensions,
} from '../engine/geometry'
import { CropOverlay } from './CropOverlay'

export interface CanvasProps {
  imageBitmap: ImageBitmap | null
  basic?: BasicAdjustments
  curves?: CurvesState
  hsl?: HslState
  grading?: GradingState
  lut?: LutState
  effects?: EffectsState
  crop?: CropState
  showBefore?: boolean
  splitMode?: boolean
  isCropOverlayActive?: boolean
  zoomMultiplier?: number
  onZoomChange?: (zoom: number) => void
  onCropChange?: (crop: Partial<CropState>) => void
  onCropDragStart?: () => void
  onCropDragEnd?: () => void
  onDropFile?: (file: File) => void
  onRenderPixels?: (pixels: Uint8Array, width: number, height: number) => void
}

export function Canvas({
  imageBitmap,
  basic = defaults.basic,
  curves = defaults.curves,
  hsl = defaults.hsl,
  grading = defaults.grading,
  lut = defaults.lut,
  effects = defaults.effects,
  crop = defaults.crop,
  showBefore = false,
  splitMode = false,
  isCropOverlayActive = false,
  zoomMultiplier = 1,
  onZoomChange,
  onCropChange,
  onCropDragStart,
  onCropDragEnd,
  onDropFile,
  onRenderPixels,
}: CanvasProps): React.JSX.Element {
  const containerRef = useRef<HTMLDivElement | null>(null)
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const rendererRef = useRef<RendererContext | null>(null)
  const uploadedBitmapRef = useRef<ImageBitmap | null>(null)
  const currentLutIdRef = useRef<string | null>(null)

  const [containerSize, setContainerSize] = useState({ width: 800, height: 600 })
  const [pan, setPan] = useState({ x: 0, y: 0 })
  const [splitPos, setSplitPos] = useState(0.5)
  const [isDragOver, setIsDragOver] = useState(false)
  const panDragRef = useRef<{ startX: number; startY: number; origX: number; origY: number } | null>(null)
  const splitDragRef = useRef(false)

  // Reset pan when zooming back to fit or switching photos
  useEffect(() => {
    if (zoomMultiplier <= 1.01) {
      setPan({ x: 0, y: 0 })
    }
  }, [zoomMultiplier])

  useEffect(() => {
    setPan({ x: 0, y: 0 })
  }, [imageBitmap])

  const activeBasic = showBefore ? defaults.basic : basic
  const activeCurves = showBefore ? defaults.curves : curves
  const activeHsl = showBefore ? defaults.hsl : hsl
  const activeGrading = showBefore ? defaults.grading : grading
  const activeLut = showBefore ? defaults.lut : lut
  const activeEffects = showBefore ? defaults.effects : effects
  const activeCrop = showBefore ? defaults.crop : crop

  // Initialize WebGL2 renderer once and observe container resize
  useEffect(() => {
    if (!canvasRef.current || !containerRef.current) return
    const renderer = createRenderer(canvasRef.current, true)
    rendererRef.current = renderer

    const updateSize = () => {
      if (!containerRef.current || !rendererRef.current) return
      const w = Math.max(1, Math.floor(containerRef.current.clientWidth))
      const h = Math.max(1, Math.floor(containerRef.current.clientHeight))
      resizeRenderer(rendererRef.current, w, h)
      setContainerSize((prev) =>
        prev.width === w && prev.height === h ? prev : { width: w, height: h }
      )
    }

    updateSize()
    let observer: ResizeObserver | null = null
    if (typeof ResizeObserver !== 'undefined') {
      observer = new ResizeObserver(updateSize)
      observer.observe(containerRef.current)
    }
    window.addEventListener('resize', updateSize)

    return () => {
      observer?.disconnect()
      window.removeEventListener('resize', updateSize)
      disposeRenderer(renderer)
      rendererRef.current = null
      uploadedBitmapRef.current = null
      currentLutIdRef.current = null
    }
  }, [])

  const fitRect = imageBitmap
    ? isCropOverlayActive && !showBefore
      ? computeUncroppedFitRect(
          containerSize.width,
          containerSize.height,
          imageBitmap.width,
          imageBitmap.height,
          activeCrop.rotate90
        )
      : computeFitRect(
          containerSize.width,
          containerSize.height,
          imageBitmap.width,
          imageBitmap.height,
          activeCrop,
          zoomMultiplier,
          pan.x,
          pan.y
        )
    : null

  const readbackTimerRef = useRef<number | null>(null)
  const lastBitmapForHistRef = useRef<ImageBitmap | null>(null)

  // Render whenever state, viewport size, zoom, pan, or split position changes
  useEffect(() => {
    const renderer = rendererRef.current
    if (!renderer) return

    let cancelled = false

    const render = async () => {
      const targetLutId = activeLut.lutId
      if (targetLutId !== currentLutIdRef.current) {
        currentLutIdRef.current = targetLutId
        if (targetLutId) {
          try {
            const cubeContent = await readLut(targetLutId)
            if (cancelled) return
            const parsedLut = parseCube(cubeContent)
            upload3DLutTexture(renderer, parsedLut)
          } catch (e) {
            console.error('Failed to load LUT:', e)
            upload3DLutTexture(renderer, null)
          }
        } else {
          upload3DLutTexture(renderer, null)
        }
      }

      if (cancelled) return
      clearCanvas(renderer)

      if (imageBitmap && fitRect) {
        if (uploadedBitmapRef.current !== imageBitmap) {
          uploadTexture(renderer, imageBitmap)
          uploadedBitmapRef.current = imageBitmap
        }

        const cw = Math.max(1, renderer.canvas.width)
        const ch = Math.max(1, renderer.canvas.height)
        const scaleX = fitRect.width / cw
        const scaleY = fitRect.height / ch
        const offsetX = ((fitRect.x + fitRect.width / 2) / cw) * 2 - 1
        const offsetY = 1 - ((fitRect.y + fitRect.height / 2) / ch) * 2

        const renderCrop: CropState =
          isCropOverlayActive && !showBefore
            ? { ...activeCrop, x: 0, y: 0, width: 1, height: 1 }
            : activeCrop

        drawImage(
          renderer,
          activeBasic,
          activeCurves,
          activeGrading,
          activeLut,
          activeEffects,
          renderCrop,
          {
            hsl: activeHsl,
            quadScale: [scaleX, scaleY],
            quadOffset: [offsetX, offsetY],
            splitPos: splitMode && !showBefore ? splitPos : -1,
          }
        )

        if (onRenderPixels) {
          const sampleNow = () => {
            if (cancelled || !rendererRef.current) return
            const result = readPreviewPixels(rendererRef.current, {
              x: fitRect.x,
              y: fitRect.y,
              width: fitRect.width,
              height: fitRect.height,
            })
            if (!(result instanceof Uint8Array)) {
              onRenderPixels(result.pixels, result.width, result.height)
            }
          }

          if (readbackTimerRef.current) {
            window.clearTimeout(readbackTimerRef.current)
            readbackTimerRef.current = null
          }

          if (lastBitmapForHistRef.current !== imageBitmap) {
            lastBitmapForHistRef.current = imageBitmap
            sampleNow()
          } else {
            readbackTimerRef.current = window.setTimeout(sampleNow, 75)
          }
        }
      }
    }

    void render()

    return () => {
      cancelled = true
      if (readbackTimerRef.current) {
        window.clearTimeout(readbackTimerRef.current)
        readbackTimerRef.current = null
      }
    }
  }, [
    imageBitmap,
    activeBasic,
    activeCurves,
    activeHsl,
    activeGrading,
    activeLut,
    activeEffects,
    activeCrop,
    showBefore,
    splitMode,
    splitPos,
    isCropOverlayActive,
    containerSize,
    pan,
    zoomMultiplier,
    onRenderPixels,
  ])

  const handleWheel = (e: React.WheelEvent) => {
    if (!onZoomChange || !imageBitmap || isCropOverlayActive) return
    e.preventDefault()
    const delta = e.deltaY < 0 ? 1.12 : 0.89
    const next = Math.max(0.5, Math.min(4, Number((zoomMultiplier * delta).toFixed(2))))
    onZoomChange(next)
  }

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (zoomMultiplier <= 1.01 || isCropOverlayActive || splitDragRef.current) return
    e.currentTarget.setPointerCapture(e.pointerId)
    panDragRef.current = {
      startX: e.clientX,
      startY: e.clientY,
      origX: pan.x,
      origY: pan.y,
    }
  }

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (splitDragRef.current && fitRect) {
      const rect = containerRef.current?.getBoundingClientRect()
      if (!rect) return
      const localX = e.clientX - rect.left - fitRect.x
      const ratio = Math.max(0.05, Math.min(0.95, localX / Math.max(1, fitRect.width)))
      setSplitPos(ratio)
      return
    }
    if (!panDragRef.current) return
    setPan({
      x: panDragRef.current.origX + (e.clientX - panDragRef.current.startX),
      y: panDragRef.current.origY + (e.clientY - panDragRef.current.startY),
    })
  }

  const handlePointerUp = () => {
    panDragRef.current = null
    splitDragRef.current = false
  }

  const handleDoubleClick = () => {
    if (!onZoomChange || isCropOverlayActive || !imageBitmap) return
    onZoomChange(zoomMultiplier > 1.05 ? 1 : 2)
  }

  const effDims = imageBitmap
    ? getEffectiveImageDimensions(imageBitmap.width, imageBitmap.height, activeCrop)
    : null
  const displayZoomPct = fitRect
    ? Math.round(fitRect.effectiveScale * 100)
    : 100

  return (
    <div
      ref={containerRef}
      data-testid="editor-canvas-container"
      onWheel={handleWheel}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onDoubleClick={handleDoubleClick}
      onDragOver={(e) => {
        if (!onDropFile) return
        e.preventDefault()
        setIsDragOver(true)
      }}
      onDragLeave={() => setIsDragOver(false)}
      onDrop={(e) => {
        setIsDragOver(false)
        if (!onDropFile) return
        e.preventDefault()
        const file = e.dataTransfer?.files?.[0]
        if (file) onDropFile(file)
      }}
      style={{
        width: '100%',
        height: '100%',
        backgroundColor: 'var(--canvas-surround)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        overflow: 'hidden',
        position: 'relative',
        cursor:
          zoomMultiplier > 1.01 && !isCropOverlayActive ? 'grab' : 'default',
      }}
    >
      <canvas
        ref={canvasRef}
        data-testid="editor-webgl-canvas"
        style={{
          display: 'block',
          width: '100%',
          height: '100%',
        }}
      />

      {isDragOver && (
        <div
          style={{
            position: 'absolute',
            inset: '16px',
            borderRadius: 'var(--radius-10)',
            border: '2px dashed var(--accent)',
            backgroundColor: 'rgba(11, 11, 13, 0.78)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 50,
            pointerEvents: 'none',
            fontSize: 'var(--size-15)',
            fontWeight: 600,
            color: '#fff',
          }}
        >
          Drop photograph to open in studio
        </div>
      )}

      {/* Interactive Crop Overlay positioned strictly over the uncropped fitted photo */}
      {imageBitmap && fitRect && isCropOverlayActive && !showBefore && (
        <div
          style={{
            position: 'absolute',
            left: fitRect.x,
            top: fitRect.y,
            width: fitRect.width,
            height: fitRect.height,
          }}
        >
          <CropOverlay
            crop={crop}
            containerWidth={fitRect.width}
            containerHeight={fitRect.height}
            imageWidth={imageBitmap.width}
            imageHeight={imageBitmap.height}
            onCropChange={onCropChange}
            onDragStart={onCropDragStart}
            onDragEnd={onCropDragEnd}
          />
        </div>
      )}

      {/* Draggable Split-View Compare Line */}
      {imageBitmap && fitRect && splitMode && !showBefore && (
        <div
          style={{
            position: 'absolute',
            left: fitRect.x + fitRect.width * splitPos,
            top: fitRect.y,
            height: fitRect.height,
            width: '2px',
            backgroundColor: '#ffffff',
            boxShadow: '0 0 6px rgba(0,0,0,0.8)',
            transform: 'translateX(-1px)',
            cursor: 'ew-resize',
            zIndex: 10,
          }}
          onPointerDown={(e) => {
            e.stopPropagation()
            splitDragRef.current = true
            containerRef.current?.setPointerCapture(e.pointerId)
          }}
        >
          <div
            style={{
              position: 'absolute',
              top: '50%',
              left: '50%',
              transform: 'translate(-50%, -50%)',
              width: '24px',
              height: '24px',
              borderRadius: '50%',
              backgroundColor: 'var(--panel)',
              border: '2px solid #ffffff',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: '10px',
              color: '#fff',
            }}
          >
            ⇄
          </div>
          <span
            style={{
              position: 'absolute',
              top: '10px',
              right: '10px',
              backgroundColor: 'rgba(0,0,0,0.72)',
              padding: '2px 7px',
              borderRadius: '4px',
              fontSize: '11px',
              color: '#fff',
              whiteSpace: 'nowrap',
            }}
          >
            Original
          </span>
          <span
            style={{
              position: 'absolute',
              top: '10px',
              left: '10px',
              backgroundColor: 'rgba(0,0,0,0.72)',
              padding: '2px 7px',
              borderRadius: '4px',
              fontSize: '11px',
              color: '#fff',
              whiteSpace: 'nowrap',
            }}
          >
            Graded
          </span>
        </div>
      )}

      {showBefore && (
        <div
          style={{
            position: 'absolute',
            top: '16px',
            left: '16px',
            backgroundColor: 'rgba(0, 0, 0, 0.78)',
            border: '1px solid var(--border)',
            color: 'var(--text)',
            padding: '4px 10px',
            borderRadius: 'var(--radius-6)',
            fontSize: 'var(--size-12)',
            fontWeight: 600,
            letterSpacing: '0.4px',
            pointerEvents: 'none',
          }}
        >
          Before (Original)
        </div>
      )}

      {/* Bottom-left Zoom & Dimensions info */}
      {imageBitmap && effDims && (
        <div
          style={{
            position: 'absolute',
            bottom: '12px',
            left: '12px',
            backgroundColor: 'rgba(18, 18, 20, 0.82)',
            border: '1px solid var(--border)',
            borderRadius: 'var(--radius-6)',
            padding: '4px 10px',
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
            fontSize: '11px',
            color: 'var(--muted)',
            fontVariantNumeric: 'tabular-nums',
            pointerEvents: 'none',
          }}
        >
          <span style={{ color: 'var(--text)', fontWeight: 500 }}>
            {zoomMultiplier === 1 ? `Fit (${displayZoomPct}%)` : `${displayZoomPct}%`}
          </span>
          <span aria-hidden="true">·</span>
          <span>
            {Math.round(effDims.width)} × {Math.round(effDims.height)} px
          </span>
        </div>
      )}

      {!imageBitmap && (
        <div
          style={{
            position: 'absolute',
            color: 'var(--muted)',
            fontSize: 'var(--size-15)',
            pointerEvents: 'none',
          }}
        >
          No image loaded
        </div>
      )}
    </div>
  )
}
