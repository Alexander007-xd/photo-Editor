import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { createAutosaver } from '../src/state/autosave'
import { defaults } from '../src/state/defaults'
import { EditState } from '../src/types/edit'

describe('sidecar autosave integration', () => {
  beforeEach(() => {
    vi.useFakeTimers()
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('debounces save calls by 500ms', () => {
    const saveFn = vi.fn().mockResolvedValue(undefined)
    const autosaver = createAutosaver(saveFn, 500)

    const state1: EditState = {
      ...defaults,
      sourcePath: 'C:/photos/test.jpg',
      basic: { ...defaults.basic, exposure: 0.5 },
    }

    autosaver.schedule(state1)
    expect(saveFn).not.toHaveBeenCalled()

    // Advance 300ms
    vi.advanceTimersByTime(300)
    expect(saveFn).not.toHaveBeenCalled()

    // New edit arrives before timer fires
    const state2: EditState = {
      ...state1,
      basic: { ...state1.basic, exposure: 1.0 },
    }
    autosaver.schedule(state2)

    // Advance another 300ms (total 600ms from start, but only 300ms from 2nd edit)
    vi.advanceTimersByTime(300)
    expect(saveFn).not.toHaveBeenCalled()

    // Advance remaining 200ms
    vi.advanceTimersByTime(200)
    expect(saveFn).toHaveBeenCalledTimes(1)
    expect(saveFn).toHaveBeenCalledWith('C:/photos/test.jpg', state2)
  })

  it('flush immediately executes pending save', () => {
    const saveFn = vi.fn().mockResolvedValue(undefined)
    const autosaver = createAutosaver(saveFn, 500)

    const state: EditState = {
      ...defaults,
      sourcePath: 'C:/photos/test.jpg',
      basic: { ...defaults.basic, contrast: 20 },
    }

    autosaver.schedule(state)
    expect(saveFn).not.toHaveBeenCalled()

    autosaver.flush()
    expect(saveFn).toHaveBeenCalledTimes(1)
    expect(saveFn).toHaveBeenCalledWith('C:/photos/test.jpg', state)

    // Advancing timers should not cause a second save
    vi.advanceTimersByTime(500)
    expect(saveFn).toHaveBeenCalledTimes(1)
  })

  it('waits for the pending write to finish when flushing before a photo switch', async () => {
    let finishWrite: (() => void) | undefined
    const saveFn = vi.fn(
      () =>
        new Promise<void>((resolve) => {
          finishWrite = resolve
        })
    )
    const autosaver = createAutosaver(saveFn, 500)
    const state: EditState = {
      ...defaults,
      sourcePath: 'C:/photos/test.jpg',
    }

    autosaver.schedule(state)
    const flush = autosaver.flush()
    let finished = false
    void flush.then(() => {
      finished = true
    })

    await Promise.resolve()
    expect(finished).toBe(false)
    finishWrite?.()
    await flush
    expect(finished).toBe(true)
  })

  it('propagates a failed flush so the caller can report the save error', async () => {
    const saveFn = vi.fn().mockRejectedValue(new Error('disk full'))
    const autosaver = createAutosaver(saveFn, 500)
    autosaver.schedule({ ...defaults, sourcePath: 'C:/photos/test.jpg' })

    await expect(autosaver.flush()).rejects.toThrow('disk full')
  })
})
