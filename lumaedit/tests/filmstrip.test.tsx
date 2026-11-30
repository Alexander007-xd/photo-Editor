import React from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import { Filmstrip } from '../src/components/Filmstrip'
import { listFolderImages, readImageBytes } from '../src/ipc'

vi.mock('../src/ipc', () => ({
  listFolderImages: vi.fn(),
  readImageBytes: vi.fn(),
}))

describe('Filmstrip', () => {
  beforeEach(() => {
    vi.mocked(listFolderImages).mockResolvedValue(['one.jpg', 'two.png'])
    vi.mocked(readImageBytes).mockResolvedValue([1, 2, 3])
    Object.defineProperty(URL, 'createObjectURL', {
      configurable: true,
      value: vi.fn(() => 'blob:thumbnail'),
    })
    Object.defineProperty(URL, 'revokeObjectURL', {
      configurable: true,
      value: vi.fn(),
    })
  })

  afterEach(() => {
    vi.clearAllMocks()
  })

  it('loads image thumbnails from the current folder and selects a photo', async () => {
    const onSelectImage = vi.fn()
    render(
      <Filmstrip
        currentPath={'C:\\Photos\\one.jpg'}
        onSelectImage={onSelectImage}
      />
    )

    const thumbnail = await screen.findByAltText('Thumbnail for one.jpg')
    expect(thumbnail).toHaveAttribute('src', 'blob:thumbnail')
    expect(readImageBytes).toHaveBeenCalledWith('C:\\Photos\\one.jpg')

    fireEvent.click(screen.getByRole('button', { name: 'two.png' }))
    expect(onSelectImage).toHaveBeenCalledWith('C:\\Photos\\two.png')
  })
})
