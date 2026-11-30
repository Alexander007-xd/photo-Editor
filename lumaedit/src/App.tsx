import React, { useReducer, useState, useEffect, useMemo } from 'react'
import { AppView, sessionReducer } from './state/appState'
import { editReducer } from './state/editReducer'
import { defaults } from './state/defaults'
import { History, pushHistory, undo, redo, canUndo, canRedo } from './state/history'
import { BasicAdjustments, GradeWheel, EffectsState, CropState, Preset } from './types/edit'
import { createAutosaver } from './state/autosave'
import { loadEdit, readImageBytes, saveEdit } from './ipc'
import { loadPhotoSession } from './state/photoSession'
import { chooseImageFile } from './engine/filePicker'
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
  const [recentFiles, setRecentFiles] = useState<string[]>([])
  const [isOpeningImage, setIsOpeningImage] = useState(false)
  const autosaver = useMemo(
    () =>
      createAutosaver(saveEdit, 500, (error) => {
        setErrorMessage(
          `Failed to save edits: ${error instanceof Error ? error.message : String(error)}`
        )
      }),
    []
  )

  const handleOpenImage = async (path: string) => {
    if (editState.sourcePath) autosaver.schedule(editState)
    if (sessionStatus === 'error') dispatchSession({ type: 'DISMISS' })
    dispatchSession({ type: 'OPEN_IMAGE', path })
    setErrorMessage(null)
    setIsOpeningImage(true)

    try {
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
  }

  const handleChooseImage = async () => {
    try {
      const path = await chooseImageFile()
      if (path) await handleOpenImage(path)
    } catch (error) {
      setErrorMessage(
        `Failed to open image picker: ${error instanceof Error ? error.message : String(error)}`
      )
    }
  }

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

  const handleUpdateBasic = (field: keyof BasicAdjustments, value: number) => {
    dispatchEdit({ type: 'SET_BASIC', field, value })
    const newState = editReducer(editState, { type: 'SET_BASIC', field, value })
    setHistory((h) => pushHistory(h, newState))
  }

  const handleResetBasic = () => {
    dispatchEdit({ type: 'RESET_SECTION', section: 'basic' })
  }

  const handleUpdateGradingWheel = (
    wheel: 'shadows' | 'midtones' | 'highlights',
    field: keyof GradeWheel,
    value: number
  ) => {
    dispatchEdit({ type: 'SET_GRADING_WHEEL', wheel, field, value })
    const newState = editReducer(editState, {
      type: 'SET_GRADING_WHEEL',
      wheel,
      field,
      value,
    })
    setHistory((h) => pushHistory(h, newState))
  }

  const handleUpdateGradingParam = (param: 'blending' | 'balance', value: number) => {
    dispatchEdit({ type: 'SET_GRADING_PARAM', param, value })
    const newState = editReducer(editState, {
      type: 'SET_GRADING_PARAM',
      param,
      value,
    })
    setHistory((h) => pushHistory(h, newState))
  }

  const handleResetGrading = () => {
    dispatchEdit({ type: 'RESET_SECTION', section: 'grading' })
  }

  const handleUpdateLut = (lutId: string | null, intensity: number) => {
    dispatchEdit({ type: 'SET_LUT', lutId, intensity })
    const newState = editReducer(editState, {
      type: 'SET_LUT',
      lutId,
      intensity,
    })
    setHistory((h) => pushHistory(h, newState))
  }

  const handleResetLut = () => {
    dispatchEdit({ type: 'RESET_SECTION', section: 'lut' })
  }

  const handleUpdateEffects = (field: keyof EffectsState, value: number) => {
    dispatchEdit({ type: 'SET_EFFECTS', effects: { [field]: value } })
    const newState = editReducer(editState, {
      type: 'SET_EFFECTS',
      effects: { [field]: value },
    })
    setHistory((h) => pushHistory(h, newState))
  }

  const handleResetEffects = () => {
    dispatchEdit({ type: 'RESET_SECTION', section: 'effects' })
  }

  const handleUpdateCrop = (crop: Partial<CropState>) => {
    dispatchEdit({ type: 'SET_CROP', crop })
    const newState = editReducer(editState, { type: 'SET_CROP', crop })
    setHistory((h) => pushHistory(h, newState))
  }

  const handleResetCrop = () => {
    dispatchEdit({ type: 'RESET_SECTION', section: 'crop' })
  }

  const handleApplyPreset = (preset: Preset) => {
    dispatchEdit({ type: 'APPLY_PRESET', preset })
    const newState = editReducer(editState, { type: 'APPLY_PRESET', preset })
    setHistory((h) => pushHistory(h, newState))
  }

  const handleResetAll = () => {
    dispatchEdit({ type: 'RESET_ALL' })
    const newState = editReducer(editState, { type: 'RESET_ALL' })
    setHistory((h) => pushHistory(h, newState))
  }

  const handleUndo = () => {
    if (!canUndo(history)) return
    const { state: prevState, history: newH } = undo(history)
    setHistory(newH)
    dispatchEdit({ type: 'LOAD_STATE', state: prevState })
  }

  const handleRedo = () => {
    if (!canRedo(history)) return
    const { state: nextState, history: newH } = redo(history)
    setHistory(newH)
    dispatchEdit({ type: 'LOAD_STATE', state: nextState })
  }

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'o') {
        e.preventDefault()
        void handleChooseImage()
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [handleOpenImage])

  useEffect(() => {
    autosaver.schedule(editState)
  }, [autosaver, editState])

  return (
    <div style={{ width: '100%', height: '100%' }}>
      {(sessionStatus === 'loading' || isOpeningImage) && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            backgroundColor: 'rgba(0,0,0,0.7)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 9999,
            color: 'var(--text)',
          }}
        >
          Loading photo...
        </div>
      )}

      {errorMessage && (
        <div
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
            onClick={() => setErrorMessage(null)}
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

      {currentView === 'home' && (
        <Home
          onChooseImage={handleChooseImage}
          onOpenImage={handleOpenImage}
          onOpenSettings={handleOpenSettings}
          recentFiles={recentFiles}
        />
      )}

      {currentView === 'editor' && (
        <Editor
          editState={editState}
          imageBitmap={imageBitmap}
          onUpdateBasic={handleUpdateBasic}
          onResetBasic={handleResetBasic}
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
          onCloseImage={handleCloseImage}
          onOpenSettings={handleOpenSettings}
          onUndo={handleUndo}
          onRedo={handleRedo}
          canUndo={canUndo(history)}
          canRedo={canRedo(history)}
          onSelectImage={handleOpenImage}
          onError={setErrorMessage}
        />
      )}

      {currentView === 'settings' && <Settings onBack={handleCloseSettings} />}
    </div>
  )
}
