export type AppView = 'home' | 'editor' | 'settings'

export type SessionStatus =
  | 'idle'
  | 'loading'
  | 'ready'
  | 'exporting'
  | 'aiRunning'
  | 'error'

export type SessionEvent =
  | { type: 'OPEN_IMAGE'; path: string }
  | { type: 'IMAGE_LOADED' }
  | { type: 'LOAD_FAILED'; message: string }
  | { type: 'START_EXPORT' }
  | { type: 'EXPORT_DONE' }
  | { type: 'EXPORT_FAILED'; message: string }
  | { type: 'START_AI' }
  | { type: 'AI_DONE' }
  | { type: 'AI_FAILED'; message: string }
  | { type: 'CANCEL_AI' }
  | { type: 'DISMISS' }
  | { type: 'CLOSE_IMAGE' }

export function sessionReducer(s: SessionStatus, e: SessionEvent): SessionStatus {
  switch (s) {
    case 'idle':
      if (e.type === 'OPEN_IMAGE') return 'loading'
      return s

    case 'loading':
      if (e.type === 'IMAGE_LOADED') return 'ready'
      if (e.type === 'LOAD_FAILED') return 'error'
      return s

    case 'ready':
      if (e.type === 'START_EXPORT') return 'exporting'
      if (e.type === 'START_AI') return 'aiRunning'
      if (e.type === 'CLOSE_IMAGE') return 'idle'
      return s

    case 'exporting':
      if (e.type === 'EXPORT_DONE') return 'ready'
      if (e.type === 'EXPORT_FAILED') return 'error'
      return s

    case 'aiRunning':
      if (e.type === 'AI_DONE') return 'ready'
      if (e.type === 'AI_FAILED') return 'ready'
      if (e.type === 'CANCEL_AI') return 'ready'
      return s

    case 'error':
      if (e.type === 'DISMISS') return 'idle'
      return s

    default:
      return s
  }
}
