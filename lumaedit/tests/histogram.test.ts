import { describe, it, expect } from 'vitest'
import { computeHistogram, HistogramData } from '../src/engine/histogram'

describe('histogram.ts', () => {
  it('computes correct bins for all-black pixels', () => {
    // 4 pixels of pure black: [0, 0, 0, 255] * 4
    const pixels = new Uint8Array([
      0, 0, 0, 255,
      0, 0, 0, 255,
      0, 0, 0, 255,
      0, 0, 0, 255,
    ])
    const hist = computeHistogram(pixels, 2, 2)

    expect(hist.r[0]).toBe(4)
    expect(hist.g[0]).toBe(4)
    expect(hist.b[0]).toBe(4)
    expect(hist.l[0]).toBe(4)

    expect(hist.r[255]).toBe(0)
    expect(hist.max).toBe(4)
  })

  it('computes correct bins for all-white pixels', () => {
    // 4 pixels of pure white: [255, 255, 255, 255] * 4
    const pixels = new Uint8Array([
      255, 255, 255, 255,
      255, 255, 255, 255,
      255, 255, 255, 255,
      255, 255, 255, 255,
    ])
    const hist = computeHistogram(pixels, 2, 2)

    expect(hist.r[255]).toBe(4)
    expect(hist.g[255]).toBe(4)
    expect(hist.b[255]).toBe(4)
    expect(hist.l[255]).toBe(4)

    expect(hist.r[0]).toBe(0)
    expect(hist.max).toBe(4)
  })

  it('computes separate channel distributions correctly', () => {
    // 1 red pixel, 1 green pixel, 1 blue pixel, 1 mid-gray pixel
    const pixels = new Uint8Array([
      255, 0, 0, 255,    // Red
      0, 255, 0, 255,    // Green
      0, 0, 255, 255,    // Blue
      128, 128, 128, 255 // Gray
    ])
    const hist = computeHistogram(pixels, 2, 2)

    expect(hist.r[255]).toBe(1)
    expect(hist.r[0]).toBe(2)
    expect(hist.r[128]).toBe(1)

    expect(hist.g[255]).toBe(1)
    expect(hist.g[0]).toBe(2)
    expect(hist.g[128]).toBe(1)

    expect(hist.b[255]).toBe(1)
    expect(hist.b[0]).toBe(2)
    expect(hist.b[128]).toBe(1)

    expect(hist.max).toBeGreaterThanOrEqual(2)
  })

  it('handles empty pixel buffer gracefully', () => {
    const pixels = new Uint8Array(0)
    const hist = computeHistogram(pixels, 0, 0)
    expect(hist.max).toBe(0)
    expect(hist.r.length).toBe(256)
    expect(hist.g.length).toBe(256)
    expect(hist.b.length).toBe(256)
    expect(hist.l.length).toBe(256)
  })
})
