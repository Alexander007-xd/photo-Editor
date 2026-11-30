import React, { useEffect, useRef } from 'react'
import {
  createRenderer,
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
  GradingState,
  LutState,
  EffectsState,
  CropState,
} from '../types/edit'
import { defaults } from '../state/defaults'
import { readLut } from '../ipc'
import { parseCube } from '../engine/lut'

export interface CanvasProps {
  imageBitmap: ImageBitmap | null
  basic?: BasicAdjustments
  curves?: CurvesState
  grading?: GradingState
  lut?: LutState
  effects?: EffectsState
  crop?: CropState
  showBefore?: boolean
  onRenderPixels?: (pixels: Uint8Array, width: number, height: number) => void
}

export function Canvas({
  imageBitmap,
  basic = defaults.basic,
  curves = defaults.curves,
  grading = defaults.grading,
  lut = defaults.lut,
  effects = defaults.effects,
  crop = defaults.crop,
  showBefore = false,
  onRenderPixels,
}: CanvasProps): React.JSX.Element {
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const rendererRef = useRef<RendererContext | null>(null)
  const currentLutIdRef = useRef<string | null>(null)

  // What state to render: if showBefore, use defaults
  const activeBasic = showBefore ? defaults.basic : basic
  const activeCurves = showBefore ? defaults.curves : curves
  const activeGrading = showBefore ? defaults.grading : grading
  const activeLut = showBefore ? defaults.lut : lut
  const activeEffects = showBefore ? defaults.effects : effects
  const activeCrop = showBefore ? defaults.crop : crop

  useEffect(() => {
    if (!canvasRef.current) return
    const renderer = createRenderer(canvasRef.current)
    rendererRef.current = renderer

    const handleResize = () => {
      if (!canvasRef.current || !rendererRef.current) return
      const parent = canvasRef.current.parentElement
      if (parent) {
        resizeRenderer(rendererRef.current, parent.clientWidth, parent.clientHeight)
        clearCanvas(rendererRef.current)
        if (imageBitmap) {
          uploadTexture(rendererRef.current, imageBitmap)
          drawImage(
            rendererRef.current,
            activeBasic,
            activeCurves,
            activeGrading,
            activeLut,
            activeEffects,
            activeCrop
          )
          if (onRenderPixels) {
            const pixels = readPreviewPixels(rendererRef.current)
            onRenderPixels(pixels, parent.clientWidth, parent.clientHeight)
          }
        }
      }
    }

    handleResize()
    window.addEventListener('resize', handleResize)
    return () => {
      window.removeEventListener('resize', handleResize)
    }
  }, [])

  useEffect(() => {
    const renderer = rendererRef.current
    if (!renderer) return

    const render = async () => {
      const targetLutId = activeLut.lutId
      if (targetLutId !== currentLutIdRef.current) {
        currentLutIdRef.current = targetLutId
        if (targetLutId) {
          try {
            const cubeContent = await readLut(targetLutId)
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

      clearCanvas(renderer)
      if (imageBitmap) {
        uploadTexture(renderer, imageBitmap)
        drawImage(
          renderer,
          activeBasic,
          activeCurves,
          activeGrading,
          activeLut,
          activeEffects,
          activeCrop
        )
        if (onRenderPixels && canvasRef.current) {
          const pixels = readPreviewPixels(renderer)
          onRenderPixels(pixels, canvasRef.current.width, canvasRef.current.height)
        }
      }
    }

    render()
  }, [
    imageBitmap,
    activeBasic,
    activeCurves,
    activeGrading,
    activeLut,
    activeEffects,
    activeCrop,
  ])

  return (
    <div
      style={{
        width: '100%',
        height: '100%',
        backgroundColor: 'var(--canvas-surround)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        overflow: 'hidden',
        position: 'relative',
      }}
    >
      <canvas
        ref={canvasRef}
        style={{
          display: 'block',
          width: '100%',
          height: '100%',
        }}
      />

      {showBefore && (
        <div
          style={{
            position: 'absolute',
            top: '16px',
            left: '16px',
            backgroundColor: 'rgba(0, 0, 0, 0.75)',
            border: '1px solid var(--border)',
            color: 'var(--text)',
            padding: '4px 10px',
            borderRadius: 'var(--radius-6)',
            fontSize: 'var(--size-12)',
            fontWeight: 600,
            letterSpacing: '0.5px',
            pointerEvents: 'none',
          }}
        >
          BEFORE (ORIGINAL)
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
