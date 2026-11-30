import { EditState } from '../types/edit'
import { defaults } from './defaults'

export const MAX_HISTORY_STEPS = 50

export class History {
  past: EditState[] = []
  future: EditState[] = []
  isDragging: boolean = false
  dragBaseline: EditState | null = null

  constructor(
    past: EditState[] = [],
    future: EditState[] = [],
    isDragging: boolean = false,
    dragBaseline: EditState | null = null,
  ) {
    this.past = past
    this.future = future
    this.isDragging = isDragging
    this.dragBaseline = dragBaseline
  }
}

export function canUndo(history: History): boolean {
  return history.past.length > 0
}

export function canRedo(history: History): boolean {
  return history.future.length > 0
}

export function markDragStart(history: History): History {
  if (history.isDragging) {
    return history
  }
  const lastState =
    history.past.length > 0 ? history.past[history.past.length - 1] : defaults
  return new History([...history.past], [...history.future], true, lastState)
}

export function markDragEnd(history: History): History {
  return new History([...history.past], [...history.future], false, null)
}

export function pushHistory(history: History, state: EditState): History {
  if (history.isDragging) {
    // If dragging, replace the current drag state instead of pushing a new entry
    const newPast = [...history.past]
    if (history.dragBaseline !== null) {
      if (
        newPast.length > 0 &&
        newPast[newPast.length - 1] !== history.dragBaseline
      ) {
        newPast[newPast.length - 1] = state
      } else {
        newPast.push(state)
      }
    } else {
      newPast.push(state)
    }

    // Limit to MAX_HISTORY_STEPS
    const trimmed =
      newPast.length > MAX_HISTORY_STEPS
        ? newPast.slice(newPast.length - MAX_HISTORY_STEPS)
        : newPast

    return new History(trimmed, [], true, history.dragBaseline)
  }

  const newPast = [...history.past, state]
  const trimmed =
    newPast.length > MAX_HISTORY_STEPS
      ? newPast.slice(newPast.length - MAX_HISTORY_STEPS)
      : newPast

  return new History(trimmed, [], false, null)
}

export function undo(history: History): { state: EditState; history: History } {
  if (history.past.length === 0) {
    return { state: defaults, history }
  }

  const newPast = [...history.past]
  const currentState = newPast.pop()!
  const newFuture = [currentState, ...history.future]

  const previousState =
    newPast.length > 0 ? newPast[newPast.length - 1] : defaults

  return {
    state: previousState,
    history: new History(newPast, newFuture, false, null),
  }
}

export function redo(history: History): { state: EditState; history: History } {
  if (history.future.length === 0) {
    const currentState =
      history.past.length > 0 ? history.past[history.past.length - 1] : defaults
    return { state: currentState, history }
  }

  const newFuture = [...history.future]
  const nextState = newFuture.shift()!
  const newPast = [...history.past, nextState]

  return {
    state: nextState,
    history: new History(newPast, newFuture, false, null),
  }
}
