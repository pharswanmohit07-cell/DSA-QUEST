import { act, type ReactNode } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { QuizChallenge } from './QuizChallenge'
import { challengeStore, registerChallengeSceneBridge } from './challengeStore'
import { QuestManager } from '../quests/QuestManager'

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })

let host: HTMLDivElement | undefined
let root: Root | undefined
let unregisterBridge: (() => void) | undefined

function mount(node: ReactNode): HTMLDivElement {
  host = document.createElement('div')
  document.body.append(host)
  root = createRoot(host)
  act(() => root?.render(node))
  return host
}

function click(container: HTMLElement, selector: string): void {
  const button = container.querySelector<HTMLButtonElement>(selector)
  if (!button) throw new Error(`Button not found: ${selector}`)
  act(() => button.click())
}

beforeEach(() => {
  challengeStore.closeChallenge(false)
  QuestManager.reset()
  localStorage.clear()
  vi.unstubAllEnvs()
})

afterEach(() => {
  if (root) act(() => root?.unmount())
  host?.remove()
  root = undefined
  host = undefined
  challengeStore.closeChallenge(false)
  unregisterBridge?.()
  unregisterBridge = undefined
  localStorage.clear()
  vi.unstubAllEnvs()
})

describe('Old Man array practice UI', () => {
  it('shows the three-round practice result and hands off to the gate puzzle', () => {
    const resumeCalls: Array<{ challengeId: string; completedSuccessfully: boolean }> = []
    unregisterBridge = registerChallengeSceneBridge({
      pausePlayer: () => undefined,
      resumePlayer: (challengeId, completedSuccessfully) => {
        resumeCalls.push({ challengeId, completedSuccessfully })
      },
    })

    challengeStore.openChallenge('array-quiz', [])
    const container = mount(<QuizChallenge />)
    expect(container.textContent).toContain('Array Practice')
    expect(container.textContent).not.toContain('Knowledge Scroll Trial')
    expect(container.querySelector('.array-practice-header')).not.toBeNull()
    expect(container.querySelector('[data-testid="practice-close"]')?.getAttribute('aria-label'))
      .toBe('Leave Array Practice')

    while (challengeStore.getSnapshot().quizStatus === 'in-progress') {
      const question = challengeStore.getSnapshot().quizQuestions[
        challengeStore.getSnapshot().currentQuestionIndex
      ]
      click(container, `[data-testid=quiz-answer-${question.correctAnswerIndex}]`)
      click(container, '[data-testid=quiz-next]')
    }

    expect(container.querySelector('[data-testid=quiz-passed]')).not.toBeNull()
    expect(container.querySelector('[data-testid=quiz-passed]')?.textContent).toContain('Array practice complete')
    expect(container.querySelector('[data-testid=practice-continue]')?.textContent)
      .toContain('Continue to gate puzzle')

    click(container, '[data-testid=practice-continue]')

    expect(challengeStore.getSnapshot().activeChallenge).toBeNull()
    expect(resumeCalls).toEqual([
      { challengeId: 'array-quiz', completedSuccessfully: true },
    ])
  })
})


describe('preview-only quiz question bypass', () => {
  it('does not expose the test control when the preview flag is disabled', () => {
    vi.stubEnv('VITE_ENABLE_PREVIEW_TEST_TOOLS', 'false')
    challengeStore.openChallenge('array-quiz', [])
    const container = mount(<QuizChallenge />)

    expect(container.querySelector('[data-testid="preview-quiz-skip"]')).toBeNull()
  })

  it('marks the actual correct answer and advances through the normal quiz store flow', () => {
    vi.stubEnv('VITE_ENABLE_PREVIEW_TEST_TOOLS', 'true')
    challengeStore.openChallenge('array-quiz', [])
    const container = mount(<QuizChallenge />)
    const first = challengeStore.getSnapshot().quizQuestions[0]!
    const second = challengeStore.getSnapshot().quizQuestions[1]!

    expect(container.querySelector('[data-testid="preview-quiz-skip"]')?.textContent)
      .toBe('TEST — Skip Question')
    click(container, '[data-testid="preview-quiz-skip"]')

    expect(challengeStore.getSnapshot().correctAnswers).toBe(1)
    expect(challengeStore.getSnapshot().currentQuestionIndex).toBe(1)
    expect(challengeStore.getSnapshot().quizStatus).toBe('in-progress')
    expect(container.textContent).toContain(second.prompt)
    expect(container.textContent).not.toContain(first.prompt)
  })

  it('uses the normal pass result and scene handoff after skipping the remaining questions', () => {
    vi.stubEnv('VITE_ENABLE_PREVIEW_TEST_TOOLS', 'true')
    const resumeCalls: Array<{ challengeId: string; completedSuccessfully: boolean }> = []
    unregisterBridge = registerChallengeSceneBridge({
      pausePlayer: () => undefined,
      resumePlayer: (challengeId, completedSuccessfully) => {
        resumeCalls.push({ challengeId, completedSuccessfully })
      },
    })
    challengeStore.openChallenge('array-quiz', [])
    const container = mount(<QuizChallenge />)

    while (challengeStore.getSnapshot().quizStatus === 'in-progress') {
      click(container, '[data-testid="preview-quiz-skip"]')
    }

    expect(challengeStore.getSnapshot().quizStatus).toBe('passed')
    expect(challengeStore.getSnapshot().correctAnswers).toBe(3)
    expect(container.querySelector('[data-testid="quiz-passed"]')).not.toBeNull()
    click(container, '[data-testid="practice-continue"]')
    expect(resumeCalls).toEqual([{ challengeId: 'array-quiz', completedSuccessfully: true }])
  })

  it('ignores the second click of a double-click instead of counting another question', () => {
    vi.stubEnv('VITE_ENABLE_PREVIEW_TEST_TOOLS', 'true')
    challengeStore.openChallenge('array-quiz', [])
    const container = mount(<QuizChallenge />)
    const control = container.querySelector<HTMLButtonElement>('[data-testid="preview-quiz-skip"]')
    if (!control) throw new Error('Preview question control was not rendered')

    act(() => {
      control.dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 1 }))
      control.dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 2 }))
    })

    expect(challengeStore.getSnapshot().correctAnswers).toBe(1)
    expect(challengeStore.getSnapshot().currentQuestionIndex).toBe(1)
    expect(challengeStore.getSnapshot().quizStatus).toBe('in-progress')
  })

  it('removes the question control before the normal quiz result handoff', () => {
    vi.stubEnv('VITE_ENABLE_PREVIEW_TEST_TOOLS', 'true')
    challengeStore.openChallenge('array-quiz', [])
    const container = mount(<QuizChallenge />)

    while (challengeStore.getSnapshot().quizStatus === 'in-progress') {
      click(container, '[data-testid="preview-quiz-skip"]')
    }

    expect(container.querySelector('[data-testid="quiz-passed"]')).not.toBeNull()
    expect(container.querySelector('[data-testid="preview-quiz-skip"]')).toBeNull()
    expect(container.querySelector('[data-testid="practice-continue"]')).not.toBeNull()
  })
})
