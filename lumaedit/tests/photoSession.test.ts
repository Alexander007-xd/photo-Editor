import { describe, expect, it, vi } from 'vitest'
import { loadPhotoSession } from '../src/state/photoSession'
import { defaults } from '../src/state/defaults'
import { EditState } from '../src/types/edit'

describe('loadPhotoSession', () => {
  const imagePath = 'C:\\Photos\\portrait.png'
  const imageBitmap = {} as ImageBitmap

  it('flushes the current sidecar before loading the next photo and its edits', async () => {
    const calls: string[] = []
    const savedState: EditState = {
      ...defaults,
      sourcePath: imagePath,
      basic: { ...defaults.basic, exposure: 1.25 },
    }

    const loaded = await loadPhotoSession(imagePath, {
      flushPendingSave: async () => {
        calls.push('flush')
      },
      readImageBytes: async () => {
        calls.push('read')
        return [1, 2, 3]
      },
      loadEdit: async () => {
        calls.push('sidecar')
        return savedState
      },
      decodeImage: async (blob) => {
        expect(blob.type).toBe('image/png')
        calls.push('decode')
        return imageBitmap
      },
    })

    expect(calls[0]).toBe('flush')
    expect(calls).toContain('read')
    expect(calls).toContain('sidecar')
    expect(calls[calls.length - 1]).toBe('decode')
    expect(loaded.imageBitmap).toBe(imageBitmap)
    expect(loaded.editState).toEqual(savedState)
  })

  it('starts with defaults for a photo without a sidecar', async () => {
    const loaded = await loadPhotoSession(imagePath, {
      flushPendingSave: vi.fn().mockResolvedValue(undefined),
      readImageBytes: vi.fn().mockResolvedValue([1]),
      loadEdit: vi.fn().mockResolvedValue(null),
      decodeImage: vi.fn().mockResolvedValue(imageBitmap),
    })

    expect(loaded.editState).toEqual({ ...defaults, sourcePath: imagePath })
  })

  it('calls the image decoder with the Window receiver', async () => {
    const decodeImage: (this: Window, blob: Blob) => Promise<ImageBitmap> = function (
      this: Window
    ) {
      if (this !== window) {
        throw new TypeError(
          "Failed to execute 'createImageBitmap' on 'Window': Illegal invocation"
        )
      }
      return Promise.resolve(imageBitmap)
    }

    const loaded = await loadPhotoSession(imagePath, {
      flushPendingSave: vi.fn().mockResolvedValue(undefined),
      readImageBytes: vi.fn().mockResolvedValue([1]),
      loadEdit: vi.fn().mockResolvedValue(null),
      decodeImage,
    })

    expect(loaded.imageBitmap).toBe(imageBitmap)
  })
})
