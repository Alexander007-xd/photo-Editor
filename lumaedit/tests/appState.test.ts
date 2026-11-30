import { describe, it, expect } from 'vitest'
import { sessionReducer, SessionStatus, SessionEvent } from '../src/state/appState'

describe('sessionReducer', () => {
  it('handles idle -> OPEN_IMAGE -> loading', () => {
    const next = sessionReducer('idle', { type: 'OPEN_IMAGE', path: '/foo.jpg' })
    expect(next).toBe('loading')
  })

  it('handles loading -> IMAGE_LOADED -> ready', () => {
    const next = sessionReducer('loading', { type: 'IMAGE_LOADED' })
    expect(next).toBe('ready')
  })

  it('handles loading -> LOAD_FAILED -> error', () => {
    const next = sessionReducer('loading', { type: 'LOAD_FAILED', message: 'Failed' })
    expect(next).toBe('error')
  })

  it('handles ready -> START_EXPORT -> exporting', () => {
    const next = sessionReducer('ready', { type: 'START_EXPORT' })
    expect(next).toBe('exporting')
  })

  it('handles exporting -> EXPORT_DONE -> ready', () => {
    const next = sessionReducer('exporting', { type: 'EXPORT_DONE' })
    expect(next).toBe('ready')
  })

  it('handles exporting -> EXPORT_FAILED -> error', () => {
    const next = sessionReducer('exporting', { type: 'EXPORT_FAILED', message: 'Error' })
    expect(next).toBe('error')
  })

  it('handles ready -> START_AI -> aiRunning', () => {
    const next = sessionReducer('ready', { type: 'START_AI' })
    expect(next).toBe('aiRunning')
  })

  it('handles aiRunning -> AI_DONE -> ready', () => {
    const next = sessionReducer('aiRunning', { type: 'AI_DONE' })
    expect(next).toBe('ready')
  })

  it('handles aiRunning -> AI_FAILED -> ready', () => {
    const next = sessionReducer('aiRunning', { type: 'AI_FAILED', message: 'AI error' })
    expect(next).toBe('ready')
  })

  it('handles aiRunning -> CANCEL_AI -> ready', () => {
    const next = sessionReducer('aiRunning', { type: 'CANCEL_AI' })
    expect(next).toBe('ready')
  })

  it('handles error -> DISMISS -> idle', () => {
    const next = sessionReducer('error', { type: 'DISMISS' })
    expect(next).toBe('idle')
  })

  it('handles ready -> CLOSE_IMAGE -> idle', () => {
    const next = sessionReducer('ready', { type: 'CLOSE_IMAGE' })
    expect(next).toBe('idle')
  })

  it('ignores invalid transitions (returns current state unchanged)', () => {
    const next = sessionReducer('idle', { type: 'IMAGE_LOADED' })
    expect(next).toBe('idle')

    const next2 = sessionReducer('ready', { type: 'OPEN_IMAGE', path: '/foo.jpg' })
    expect(next2).toBe('ready')
  })
})
