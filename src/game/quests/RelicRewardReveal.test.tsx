import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { RelicRewardReveal } from './RelicRewardReveal'

const soundEffectsMock = vi.hoisted(() => ({
  playAchievementJingle: vi.fn(),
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
  soundEffectsMock.playAchievementJingle.mockClear()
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

describe('guardian relic reward reveal', () => {
  it('shows the assigned relic artwork and the next guardian location', () => {
    act(() => root?.render(
      <RelicRewardReveal detail={{ guardian: 'arrays', reward: 'fire-scroll' }} onContinue={() => undefined} />,
    ))
    expect(host?.textContent).toContain('FILLED FIRE SCROLL OBTAINED')
    expect(host?.querySelector('img')?.getAttribute('src')).toContain('ScrollFire')
    expect(host?.textContent).toContain('Samurai')
    expect(host?.textContent).toContain('eastern dojo')
    expect(host?.textContent).toContain('filled your empty scroll')
    expect(host?.textContent).not.toMatch(/empty scrolls remaining/i)
  })

  it('starts the matching scroll cue only after the filled-scroll reveal is visible', () => {
    const frames = stubAnimationFrames()
    act(() => root?.render(
      <RelicRewardReveal detail={{ guardian: 'arrays', reward: 'fire-scroll' }} onContinue={() => undefined} />,
    ))

    expect(soundEffectsMock.playScrollPickupCue).not.toHaveBeenCalled()
    frames.flushNext()
    expect(soundEffectsMock.playScrollPickupCue).not.toHaveBeenCalled()
    frames.flushNext()
    expect(soundEffectsMock.playScrollPickupCue).toHaveBeenCalledOnce()
    expect(soundEffectsMock.playAchievementJingle).not.toHaveBeenCalled()
  })

  it('starts the key achievement cue only after the key reveal is visible', () => {
    const frames = stubAnimationFrames()
    act(() => root?.render(
      <RelicRewardReveal detail={{ guardian: 'trees', reward: 'gold-key' }} onContinue={() => undefined} />,
    ))

    expect(soundEffectsMock.playAchievementJingle).not.toHaveBeenCalled()
    frames.flushNext()
    expect(soundEffectsMock.playAchievementJingle).not.toHaveBeenCalled()
    frames.flushNext()
    expect(soundEffectsMock.playAchievementJingle).toHaveBeenCalledOnce()
    expect(soundEffectsMock.playScrollPickupCue).not.toHaveBeenCalled()
  })

  it('directs the final guardian back to the Old Man', () => {
    act(() => root?.render(
      <RelicRewardReveal detail={{ guardian: 'trees', reward: 'gold-key' }} onContinue={() => undefined} />,
    ))
    expect(host?.textContent).toContain('GOLD KEY OBTAINED')
    expect(host?.textContent).toContain('return to the Old Man')
    expect(host?.textContent).toContain('village gate')
  })

  it('dismisses only after the player confirms', () => {
    const onContinue = vi.fn()
    act(() => root?.render(
      <RelicRewardReveal detail={{ guardian: 'queues', reward: 'ice-scroll' }} onContinue={onContinue} />,
    ))
    act(() => host?.querySelector('button')?.click())
    expect(onContinue).toHaveBeenCalledOnce()
  })
})
