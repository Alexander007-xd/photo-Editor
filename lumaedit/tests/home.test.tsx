import React from 'react'
import { describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import { Home } from '../src/views/Home'

describe('Home', () => {
  it('uses the native image picker callback instead of asking for a path', () => {
    const onChooseImage = vi.fn()
    const prompt = vi.spyOn(window, 'prompt').mockReturnValue(null)

    render(
      <Home
        onChooseImage={onChooseImage}
        onOpenImage={vi.fn()}
        onOpenSettings={vi.fn()}
        recentFiles={[]}
      />
    )

    fireEvent.click(screen.getByRole('button', { name: 'Choose a photo' }))

    expect(onChooseImage).toHaveBeenCalledOnce()
    expect(prompt).not.toHaveBeenCalled()
    prompt.mockRestore()
  })
})
