import React, { useReducer, useState, useEffect, useMemo, useRef, useCallback } from 'react'
import { AppView, sessionReducer } from './state/appState'
import { editReducer, EditAction } from './state/editReducer'
import { defaults } from './state/defaults'
import { History, pushHistory, undo, redo, canUndo, canRedo } from './state/history'
import {
  BasicAdjustments,
  CurveChannel,
  CurvePoint,
  HslBand,
  HslBandName,
  GradeWheel,
  EffectsState,
  CropState,
  Preset,
} from './types/edit'
import { createAutosaver } from './state/autosave'
import { loadEdit, readImageBytes, saveEdit } from './ipc'
import { registerBrowserImageFile } from './ipc/browserStore'
import { loadPhotoSession } from './state/photoSession'
import { chooseImageFile } from './engine/filePicker'
import { SAMPLE_PHOTOS, ensureSamplePhotoLoaded } from './samples'
import { Home } from './views/Home'
import { Editor } from './views/Editor'
import { Settings } from './views/Settings'

export default function App(): React.JSX.Element {
  const [currentView, setCurrentView] = useState<AppView>('home')
  const [previousView, setPreviousView] = useState<AppView>('home')
  const [sessionStatus, dispatchSession] = useReducer(sessionReducer, 'idle')
  const [editState, dispatchEdit] = useReducer(editReducer, defaults)
  const [history, setHistory] = useState<History>(new History())
  const [imageBitmap, setImageBitmap] = useState<ImageBitmap | null>(null)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [toastMessage, setToastMessage] = useState<string | null>(null)
  const [recentFiles, setRecentFiles] = useState<string[]>([])
  const [isOpeningImage, setIsOpeningImage] = useState(false)
  const [defaultExportFormat, setDefaultExportFormat] = useState<'jpeg' | 'png' | 'webp'>('jpeg')
  const [defaultExportQuality, setDefaultExportQuality] = useState<number>(92)

  // Track dragging so a continuous slider/wheel/curve drag pushes one clean undo step on release
  const isDraggingRef = useRef(false)
  const latestEditRef = useRef(editState)
  latestEditRef.current = editState

  const toastTimerRef = useRef<number | null>(null)
  const showToast = useCallback((msg: string) => {
    setToastMessage(msg)
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current)
    toastTimerRef.current = window.setTimeout(() => setToastMessage(null), 2800)
  }, [])

  const autosaver = useMemo(
    () =>
      createAutosaver(saveEdit, 500, (error) => {
        setErrorMessage(
          `Failed to save edits: ${error instanceof Error ? error.message : String(error)}`
        )
      }),
    []
  )

  const handleOpenImage = useCallback(
    async (path: string) => {
      if (latestEditRef.current.sourcePath) autosaver.schedule(latestEditRef.current)
      if (sessionStatus === 'error') dispatchSession({ type: 'DISMISS' })
      dispatchSession({ type: 'OPEN_IMAGE', path })
      setErrorMessage(null)
      setIsOpeningImage(true)

      try {
        if (SAMPLE_PHOTOS.some((s) => s.path === path)) {
          await ensureSamplePhotoLoaded(path)
        }

        const loaded = await loadPhotoSession(path, {
          flushPendingSave: autosaver.flush,
          readImageBytes,
          loadEdit,
          decodeImage: createImageBitmap,
        })

        setImageBitmap(loaded.imageBitmap)
        dispatchEdit({ type: 'LOAD_STATE', state: loaded.editState })
        dispatchSession({ type: 'IMAGE_LOADED' })
        setCurrentView('editor')
        setHistory(pushHistory(new History(), loaded.editState))
        setRecentFiles((prev) => Array.from(new Set([path, ...prev])).slice(0, 12))
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error)
        setErrorMessage(`Failed to open image: ${message}`)
        dispatchSession({ type: 'LOAD_FAILED', message })
      } finally {
        setIsOpeningImage(false)
      }
    },
    [autosaver, sessionStatus]
  )

  // Optional ?autostart=1 opens the first sample photograph directly in Editor
  useEffect(() => {
    if (typeof window === 'undefined') return
    const params = new URLSearchParams(window.location.search)
    if (params.get('autostart') === '1' && SAMPLE_PHOTOS[0]) {
      void handleOpenImage(SAMPLE_PHOTOS[0].path)
    }
    // Run only once on mount
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const handleChooseImage = useCallback(async () => {
    try {
      const path = await chooseImageFile()
      if (path) await handleOpenImage(path)
    } catch (error) {
      setErrorMessage(
        `Failed to open image picker: ${error instanceof Error ? error.message : String(error)}`
      )
    }
  }, [handleOpenImage])

  const handleDropFile = useCallback(
    async (file: File) => {
      try {
        const validExt = /\.(jpe?g|png|webp)$/i.test(file.name)
        if (!validExt && !file.type.startsWith('image/')) {
          setErrorMessage('Unsupported file type. Please drop a JPEG, PNG, or WebP photo.')
          return
        }
        const virtualPath = await registerBrowserImageFile(file)
        await handleOpenImage(virtualPath)
      } catch (error) {
        setErrorMessage(
          `Failed to load dropped photo: ${error instanceof Error ? error.message : String(error)}`
        )
      }
    },
    [handleOpenImage]
  )

  const handleCloseImage = async () => {
    if (editState.sourcePath) autosaver.schedule(editState)
    try {
      await autosaver.flush()
    } catch (error) {
      setErrorMessage(
        `Failed to save edits: ${error instanceof Error ? error.message : String(error)}`
      )
      return
    }

    dispatchSession({ type: 'CLOSE_IMAGE' })
    setImageBitmap(null)
    setCurrentView('home')
  }

  const handleOpenSettings = () => {
    setPreviousView(currentView)
    setCurrentView('settings')
  }

  const handleCloseSettings = () => {
    setCurrentView(previousView)
  }

  const commitAction = (action: EditAction, forcePushHistory = false) => {
    const nextState = editReducer(latestEditRef.current, action)
    latestEditRef.current = nextState
    dispatchEdit({ type: 'LOAD_STATE', state: nextState })
    if (forcePushHistory || !isDraggingRef.current) {
      setHistory((h) => pushHistory(h, nextState))
    }
  }

  const handleDragStart = () => {
    isDraggingRef.current = true
  }

  const handleDragEnd = () => {
    if (!isDraggingRef.current) return
    isDraggingRef.current = false
    setHistory((h) => pushHistory(h, latestEditRef.current))
  }

  const handleUpdateBasic = (field: keyof BasicAdjustments, value: number) => {
    commitAction({ type: 'SET_BASIC', field, value })
  }

  const handleApplyAutoBasic = (basic: BasicAdjustments) => {
    const nextState = { ...latestEditRef.current, basic }
    latestEditRef.current = nextState
    dispatchEdit({ type: 'LOAD_STATE', state: nextState })
    setHistory((h) => pushHistory(h, nextState))
  }

  const handleResetBasic = () => {
    commitAction({ type: 'RESET_SECTION', section: 'basic' }, true)
  }

  const handleUpdateCurves = (channel: CurveChannel, points: CurvePoint[]) => {
    commitAction({ type: 'SET_CURVE_POINTS', channel, points })
  }

  const handleResetCurves = () => {
    commitAction({ type: 'RESET_SECTION', section: 'curves' }, true)
  }

  const handleUpdateHsl = (band: HslBandName, field: keyof HslBand, value: number) => {
    commitAction({ type: 'SET_HSL', band, field, value })
  }

  const handleResetHslBand = (band: HslBandName) => {
    const nextState = {
      ...latestEditRef.current,
      hsl: {
        ...latestEditRef.current.hsl,
        [band]: { hue: 0, sat: 0, lum: 0 },
      },
    }
    latestEditRef.current = nextState
    dispatchEdit({ type: 'LOAD_STATE', state: nextState })
    setHistory((h) => pushHistory(h, nextState))
  }

  const handleResetHsl = () => {
    commitAction({ type: 'RESET_SECTION', section: 'hsl' }, true)
  }

  const handleUpdateGradingWheel = (
    wheel: 'shadows' | 'midtones' | 'highlights',
    field: keyof GradeWheel,
    value: number
  ) => {
    commitAction({ type: 'SET_GRADING_WHEEL', wheel, field, value })
  }

  const handleUpdateGradingParam = (param: 'blending' | 'balance', value: number) => {
    commitAction({ type: 'SET_GRADING_PARAM', param, value })
  }

  const handleResetGrading = () => {
    commitAction({ type: 'RESET_SECTION', section: 'grading' }, true)
  }

  const handleUpdateLut = (lutId: string | null, intensity: number) => {
    commitAction({ type: 'SET_LUT', lutId, intensity })
  }

  const handleResetLut = () => {
    commitAction({ type: 'RESET_SECTION', section: 'lut' }, true)
  }

  const handleUpdateEffects = (field: keyof EffectsState, value: number) => {
    commitAction({ type: 'SET_EFFECTS', effects: { [field]: value } })
  }

  const handleResetEffects = () => {
    commitAction({ type: 'RESET_SECTION', section: 'effects' }, true)
  }

  const handleUpdateCrop = (crop: Partial<CropState>) => {
    commitAction({ type: 'SET_CROP', crop })
  }

  const handleResetCrop = () => {
    commitAction({ type: 'RESET_SECTION', section: 'crop' }, true)
  }

  const handleApplyPreset = (preset: Preset) => {
    commitAction({ type: 'APPLY_PRESET', preset }, true)
  }

  const handleResetAll = () => {
    commitAction({ type: 'RESET_ALL' }, true)
  }

  const handleUndo = useCallback(() => {
    setHistory((h) => {
      if (!canUndo(h)) return h
      const { state: prevState, history: newH } = undo(h)
      latestEditRef.current = prevState
      dispatchEdit({ type: 'LOAD_STATE', state: prevState })
      return newH
    })
  }, [])

  const handleRedo = useCallback(() => {
    setHistory((h) => {
      if (!canRedo(h)) return h
      const { state: nextState, history: newH } = redo(h)
      latestEditRef.current = nextState
      dispatchEdit({ type: 'LOAD_STATE', state: nextState })
      return newH
    })
  }, [])

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'o') {
        e.preventDefault()
        void handleChooseImage()
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [handleChooseImage])

  useEffect(() => {
    if (editState.sourcePath) {
      autosaver.schedule(editState)
    }
  }, [autosaver, editState])

  return (
    <div style={{ width: '100%', height: '100%' }}>
      {(sessionStatus === 'loading' || isOpeningImage) && (
        <div
          role="status"
          style={{
            position: 'fixed',
            inset: 0,
            backgroundColor: 'rgba(0,0,0,0.72)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 9999,
            color: 'var(--text)',
            fontSize: 'var(--size-15)',
          }}
        >
          Loading photo...
        </div>
      )}

      {errorMessage && (
        <div
          role="alert"
          style={{
            position: 'fixed',
            top: 0,
            left: 0,
            right: 0,
            backgroundColor: 'var(--danger)',
            color: '#fff',
            padding: '8px 16px',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            zIndex: 9999,
          }}
        >
          <span>{errorMessage}</span>
          <button
            type="button"
            onClick={() => setErrorMessage(null)}
            aria-label="Dismiss error"
            style={{
              background: 'none',
              border: 'none',
              color: '#fff',
              cursor: 'pointer',
              fontWeight: 'bold',
            }}
          >
            ✕
          </button>
        </div>
      )}

      {toastMessage && (
        <div
          role="status"
          style={{
            position: 'fixed',
            bottom: '20px',
            left: '50%',
            transform: 'translateX(-50%)',
            backgroundColor: 'var(--panel)',
            border: '1px solid var(--border)',
            color: 'var(--text)',
            padding: '8px 16px',
            borderRadius: 'var(--radius-6)',
            boxShadow: 'var(--shadow-dialog)',
            fontSize: 'var(--size-13)',
            zIndex: 9998,
            pointerEvents: 'none',
          }}
        >
          {toastMessage}
        </div>
      )}

      {currentView === 'home' && (
        <Home
          onChooseImage={handleChooseImage}
          onOpenImage={handleOpenImage}
          onOpenSample={handleOpenImage}
          onDropFile={handleDropFile}
          onOpenSettings={handleOpenSettings}
          recentFiles={recentFiles}
        />
      )}

      {currentView === 'editor' && (
        <Editor
          editState={editState}
          imageBitmap={imageBitmap}
          defaultExportFormat={defaultExportFormat}
          defaultExportQuality={defaultExportQuality}
          onUpdateBasic={handleUpdateBasic}
          onApplyAutoBasic={handleApplyAutoBasic}
          onResetBasic={handleResetBasic}
          onUpdateCurves={handleUpdateCurves}
          onResetCurves={handleResetCurves}
          onUpdateHsl={handleUpdateHsl}
          onResetHslBand={handleResetHslBand}
          onResetHsl={handleResetHsl}
          onUpdateGradingWheel={handleUpdateGradingWheel}
          onUpdateGradingParam={handleUpdateGradingParam}
          onResetGrading={handleResetGrading}
          onUpdateLut={handleUpdateLut}
          onResetLut={handleResetLut}
          onUpdateEffects={handleUpdateEffects}
          onResetEffects={handleResetEffects}
          onUpdateCrop={handleUpdateCrop}
          onResetCrop={handleResetCrop}
          onApplyPreset={handleApplyPreset}
          onResetAll={handleResetAll}
          onDragStart={handleDragStart}
          onDragEnd={handleDragEnd}
          onCloseImage={handleCloseImage}
          onOpenSettings={handleOpenSettings}
          onUndo={handleUndo}
          onRedo={handleRedo}
          canUndo={canUndo(history)}
          canRedo={canRedo(history)}
          onSelectImage={handleOpenImage}
          onDropFile={handleDropFile}
          onError={setErrorMessage}
          onNotify={showToast}
        />
      )}

      {currentView === 'settings' && (
        <Settings
          defaultExportFormat={defaultExportFormat}
          defaultExportQuality={defaultExportQuality}
          onChangeExportDefaults={(fmt, qual) => {
            setDefaultExportFormat(fmt)
            setDefaultExportQuality(qual)
          }}
          onNotify={showToast}
          onError={setErrorMessage}
          onBack={handleCloseSettings}
        />
      )}
    </div>
  )
}
