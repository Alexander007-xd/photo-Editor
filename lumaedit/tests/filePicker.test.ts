import { beforeEach, describe, expect, it, vi } from 'vitest'
import { open } from '@tauri-apps/plugin-dialog'
import { chooseImageFile } from '../src/engine/filePicker'

vi.mock('@tauri-apps/plugin-dialog', () => ({
  open: vi.fn(),
}))

describe('chooseImageFile', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('opens a native picker filtered to supported photo formats', async () => {
    vi.mocked(open).mockResolvedValue('C:\\Photos\\portrait.jpg')

    await expect(chooseImageFile()).resolves.toBe('C:\\Photos\\portrait.jpg')
    expect(open).toHaveBeenCalledWith({
      multiple: false,
      filters: [
        {
          name: 'Images',
          extensions: ['jpg', 'jpeg', 'png', 'webp'],
        },
      ],
    })
  })

  it('returns null when the picker is cancelled', async () => {
    vi.mocked(open).mockResolvedValue(null)

    await expect(chooseImageFile()).resolves.toBeNull()
  })
})
