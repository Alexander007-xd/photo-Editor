import React from 'react'
import { describe, it, expect, vi } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import { GradingPanel } from '../src/panels/Grading'
import { GradingState } from '../src/types/edit'
import { defaults } from '../src/state/defaults'

describe('GradingPanel', () => {
  const defaultGrading: GradingState = defaults.grading

  it('renders all three wheels (shadows, midtones, highlights)', () => {
    const onWheelChange = vi.fn()
    const onParamChange = vi.fn()
    const onReset = vi.fn()

    render(
      <GradingPanel
        grading={defaultGrading}
        onWheelChange={onWheelChange}
        onParamChange={onParamChange}
        onResetSection={onReset}
      />
    )

    expect(screen.getByText('Colour Grading')).toBeInTheDocument()
    expect(screen.getByText('Shadows')).toBeInTheDocument()
    expect(screen.getByText('Midtones')).toBeInTheDocument()
    expect(screen.getByText('Highlights')).toBeInTheDocument()
  })

  it('renders blending and balance sliders', () => {
    const onWheelChange = vi.fn()
    const onParamChange = vi.fn()
    const onReset = vi.fn()

    render(
      <GradingPanel
        grading={defaultGrading}
        onWheelChange={onWheelChange}
        onParamChange={onParamChange}
        onResetSection={onReset}
      />
    )

    expect(screen.getByText('Blending')).toBeInTheDocument()
    expect(screen.getByText('Balance')).toBeInTheDocument()
  })

  it('calls onResetSection when reset button is clicked', () => {
    const onWheelChange = vi.fn()
    const onParamChange = vi.fn()
    const onReset = vi.fn()

    render(
      <GradingPanel
        grading={defaultGrading}
        onWheelChange={onWheelChange}
        onParamChange={onParamChange}
        onResetSection={onReset}
      />
    )

    const resetBtn = screen.getByTitle('Reset Colour Grading')
    fireEvent.click(resetBtn)
    expect(onReset).toHaveBeenCalledTimes(1)
  })
})
