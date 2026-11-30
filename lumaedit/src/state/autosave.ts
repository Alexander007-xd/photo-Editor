// Debounced sidecar autosave manager for LumaEdit
// Rule 3: 500 ms debounced sidecar save per AppFlow.md

import { EditState } from '../types/edit'

export type SaveFunction = (path: string, state: EditState) => Promise<void>

export interface Autosaver {
  schedule: (state: EditState) => void
  flush: () => Promise<void>
  cancel: () => void
}

export function createAutosaver(
  saveFn: SaveFunction,
  delayMs = 500,
  onError: (error: unknown) => void = (error) =>
    console.error('Failed to autosave sidecar:', error)
): Autosaver {
  let timer: ReturnType<typeof setTimeout> | null = null
  let pendingState: EditState | null = null
  let pendingSave: Promise<void> = Promise.resolve()
  let saveInProgress = false

  const executeSave = (): Promise<void> => {
    const stateToSave = pendingState
    pendingState = null
    timer = null

    if (!stateToSave?.sourcePath) return pendingSave

    if (!saveInProgress) {
      saveInProgress = true
      try {
        pendingSave = saveFn(stateToSave.sourcePath, stateToSave)
      } catch (error) {
        pendingSave = Promise.reject(error)
      }

      const currentSave = pendingSave
      void currentSave.then(
        () => {
          if (pendingSave === currentSave) saveInProgress = false
        },
        () => {
          if (pendingSave === currentSave) saveInProgress = false
        }
      )
      return currentSave
    }

    pendingSave = pendingSave
      .catch(() => undefined)
      .then(() => saveFn(stateToSave.sourcePath, stateToSave))
    const queuedSave = pendingSave
    void queuedSave.then(
      () => {
        if (pendingSave === queuedSave) saveInProgress = false
      },
      () => {
        if (pendingSave === queuedSave) saveInProgress = false
      }
    )
    return queuedSave
  }

  return {
    schedule(state: EditState) {
      if (!state.sourcePath) return
      pendingState = state
      if (timer !== null) {
        clearTimeout(timer)
      }
      timer = setTimeout(() => {
        void executeSave().catch(onError)
      }, delayMs)
    },

    flush() {
      if (timer !== null) {
        clearTimeout(timer)
        timer = null
      }
      return executeSave()
    },

    cancel() {
      if (timer !== null) {
        clearTimeout(timer)
        timer = null
      }
      pendingState = null
    },
  }
}
