import { describe, it, expect } from 'vitest'
import {
  History,
  pushHistory,
  undo,
  redo,
  canUndo,
  canRedo,
  markDragStart,
  markDragEnd,
} from '../src/state/history'
import { EditState } from '../src/types/edit'
import { defaults } from '../src/state/defaults'

function createState(overrides: Partial<EditState> = {}): EditState {
  return { ...defaults, sourcePath: '/test.jpg', ...overrides }
}

describe('History', () => {
  describe('basic push/undo/redo', () => {
    it('starts with empty history', () => {
      const h = new History()
      expect(canUndo(h)).toBe(false)
      expect(canRedo(h)).toBe(false)
    })

    it('push adds state and allows undo', () => {
      let h = new History()
      const s1 = createState({ basic: { ...defaults.basic, exposure: 1 } })
      h = pushHistory(h, s1)

      expect(canUndo(h)).toBe(true)
      expect(canRedo(h)).toBe(false)

      const { state: s2, history: h2 } = undo(h)
      expect(s2.basic.exposure).toBe(0) // back to defaults
      expect(canUndo(h2)).toBe(false)
      expect(canRedo(h2)).toBe(true)
    })

    it('redo restores state after undo', () => {
      let h = new History()
      const s1 = createState({ basic: { ...defaults.basic, exposure: 1 } })
      h = pushHistory(h, s1)

      const { state: s2, history: h2 } = undo(h)
      expect(s2.basic.exposure).toBe(0)

      const { state: s3, history: h3 } = redo(h2)
      expect(s3.basic.exposure).toBe(1)
      expect(canUndo(h3)).toBe(true)
      expect(canRedo(h3)).toBe(false)
    })

    it('new push after undo clears redo stack', () => {
      let h = new History()
      h = pushHistory(h, createState({ basic: { ...defaults.basic, exposure: 1 } }))
      h = pushHistory(h, createState({ basic: { ...defaults.basic, exposure: 2 } }))

      const { history: h2 } = undo(h)
      const { history: h3 } = undo(h2)

      // Now push a new state - redo should be cleared
      h = pushHistory(h3, createState({ basic: { ...defaults.basic, exposure: 3 } }))
      expect(canRedo(h)).toBe(false)
    })
  })

  describe('max 50 steps', () => {
    it('limits history to 50 entries', () => {
      let h = new History()
      for (let i = 1; i <= 55; i++) {
        h = pushHistory(h, createState({ basic: { ...defaults.basic, exposure: i } }))
      }
      // Should only keep last 50
      expect(h.past.length).toBe(50)
      // The oldest should be exposure = 6
      expect(h.past[0].basic.exposure).toBe(6)
      expect(h.past[49].basic.exposure).toBe(55)
    })
  })

  describe('slider drag merging', () => {
    it('merges states during a drag', () => {
      let h = new History()
      h = pushHistory(h, createState({ basic: { ...defaults.basic, exposure: 0 } }))

      // Start drag
      h = markDragStart(h)

      // Multiple updates during drag should NOT create new history entries
      h = pushHistory(h, createState({ basic: { ...defaults.basic, exposure: 0.5 } }))
      h = pushHistory(h, createState({ basic: { ...defaults.basic, exposure: 1.0 } }))
      h = pushHistory(h, createState({ basic: { ...defaults.basic, exposure: 1.5 } }))

      // End drag - only the final state should be in history
      h = markDragEnd(h)

      // Should have: initial (0) + final (1.5) = 2 entries in past
      expect(h.past.length).toBe(2)
      expect(h.past[0].basic.exposure).toBe(0)
      expect(h.past[1].basic.exposure).toBe(1.5)
    })

    it('does not merge if not in drag mode', () => {
      let h = new History()
      h = pushHistory(h, createState({ basic: { ...defaults.basic, exposure: 0 } }))
      h = pushHistory(h, createState({ basic: { ...defaults.basic, exposure: 0.5 } }))
      h = pushHistory(h, createState({ basic: { ...defaults.basic, exposure: 1.0 } }))

      expect(h.past.length).toBe(3)
    })

    it('properly handles nested drags (start drag while already dragging)', () => {
      let h = new History()
      h = pushHistory(h, createState({ basic: { ...defaults.basic, exposure: 0 } }))
      h = markDragStart(h)
      h = pushHistory(h, createState({ basic: { ...defaults.basic, exposure: 0.5 } }))
      // Second drag start should be ignored (already dragging)
      h = markDragStart(h)
      h = pushHistory(h, createState({ basic: { ...defaults.basic, exposure: 1.0 } }))
      h = markDragEnd(h)

      expect(h.past.length).toBe(2)
      expect(h.past[1].basic.exposure).toBe(1.0)
    })
  })

  describe('exact state restoration', () => {
    it('undo/redo restores exact state including all fields', () => {
      let h = new History()
      const complexState = createState({
        basic: { ...defaults.basic, exposure: 1.5, contrast: 20 },
        crop: { ...defaults.crop, x: 0.1, y: 0.2, width: 0.8, height: 0.7 },
        hsl: { ...defaults.hsl, red: { hue: 10, sat: 20, lum: 5 } },
        grading: { ...defaults.grading, shadows: { hue: 210, sat: 30, lum: -10 } },
      })
      h = pushHistory(h, complexState)

      const { state: s1, history: h1 } = undo(h)
      expect(s1).toEqual(defaults)

      const { state: s2 } = redo(h1)
      expect(s2).toEqual(complexState)
    })
  })
})