import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { EmptyScrollRewardReveal } from './EmptyScrollRewardReveal'

const soundEffectsMock = vi.hoisted(() => ({
  playScrollPickupCue: vi.fn(),
}))
vi.mock('../../audio/soundEffects', () => soundEffectsMock)

function stubAnimationFrames() {
  let nextId = 0
  const callbacks = new Map<number, FrameRequestCallback>()
  vi.spyOn(window, 'requestAnimationFrame').mockImplementation((callback) => {
    const id = ++nextId
    callbacks.set(id, callback)
    return id
  })
  vi.spyOn(window, 'cancelAnimationFrame').mockImplementation((id) => {
    callbacks.delete(id)
  })
  return {
    flushNext() {
      const next = callbacks.entries().next().value as [number, FrameRequestCallback] | undefined
      if (!next) return
      callbacks.delete(next[0])
      act(() => next[1](0))
    },
  }
}

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })

let host: HTMLDivElement | undefined
let root: Root | undefined

beforeEach(() => {
  soundEffectsMock.playScrollPickupCue.mockClear()
  host = document.createElement('div')
  document.body.append(host)
  root = createRoot(host)
})

afterEach(() => {
  if (root) act(() => root?.unmount())
  host?.remove()
  host = undefined
  root = undefined
})

describe('empty scroll reward reveal', () => {
  it('shows the empty-scroll artwork without any quantity or numbering', () => {
    act(() => {
      root?.render(<EmptyScrollRewardReveal onContinue={() => undefined} />)
    })

    const image = host?.querySelector('img[alt="Empty scroll"]')
    expect(image).not.toBeNull()
    expect(image?.getAttribute('src')).toContain('ScrollEmpty')
    expect(host?.textContent).toContain('EMPTY SCROLL OBTAINED')
    expect(host?.textContent).not.toMatch(/[×x]\s*\d+/)
    expect(host?.textContent).not.toMatch(/\bseven\b|\b7\b/i)
  })

  it('starts the pickup cue only after the reward has had two visible frames', () => {
    const frames = stubAnimationFrames()
    act(() => {
      root?.render(<EmptyScrollRewardReveal onContinue={() => undefined} />)
    })

    expect(soundEffectsMock.playScrollPickupCue).not.toHaveBeenCalled()
    frames.flushNext()
    expect(soundEffectsMock.playScrollPickupCue).not.toHaveBeenCalled()
    frames.flushNext()
    expect(soundEffectsMock.playScrollPickupCue).toHaveBeenCalledOnce()
  })

  it('cancels the pickup cue when the reveal closes before its visual start', () => {
    const frames = stubAnimationFrames()
    act(() => {
      root?.render(<EmptyScrollRewardReveal onContinue={() => undefined} />)
    })

    frames.flushNext()
    act(() => root?.unmount())
    root = undefined
    frames.flushNext()

    expect(soundEffectsMock.playScrollPickupCue).not.toHaveBeenCalled()
  })

  it('dismisses only when the player confirms the pickup', () => {
    const onContinue = vi.fn()
    act(() => {
      root?.render(<EmptyScrollRewardReveal onContinue={onContinue} />)
    })

    expect(onContinue).not.toHaveBeenCalled()
    const button = host?.querySelector('button')
    expect(button?.textContent).toContain('Continue')
    act(() => button?.click())
    expect(onContinue).toHaveBeenCalledTimes(1)
  })
})
