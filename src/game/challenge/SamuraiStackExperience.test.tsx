import { act, type ReactNode } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { QuizChallenge } from './QuizChallenge'
import { challengeStore } from './challengeStore'
import { QuestManager } from '../quests/QuestManager'

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })

let host: HTMLDivElement | undefined
let root: Root | undefined

function render(node: ReactNode): HTMLDivElement {
  host = document.createElement('div')
  document.body.append(host)
  root = createRoot(host)
  act(() => root?.render(node))
  return host
}

function click(container: HTMLElement, selector: string): void {
  const button = container.querySelector<HTMLButtonElement>(selector)
  if (!button) throw new Error('Button not found: ' + selector)
  act(() => button.click())
}

function unlockArrays() {
  expect(QuestManager.startTopic('arrays')).toBe(true)
  expect(QuestManager.completeTopic('arrays', { passed: true, masteryGrade: 'S', hintsUsed: 0 })).toBe(true)
}

beforeEach(() => {
  challengeStore.closeChallenge(false)
  localStorage.clear()
  QuestManager.reset()
  vi.unstubAllEnvs()
})

afterEach(() => {
  if (root) act(() => root?.unmount())
  host?.remove()
  root = undefined
  host = undefined
  challengeStore.closeChallenge(false)
  localStorage.clear()
})

describe('Samurai Stack learning screens', () => {
  it('moves through the Dojo lesson and opens the Stack question bank', () => {
    unlockArrays()
    expect(challengeStore.openSamuraiStackLesson()).toBe(true)
    const container = render(<QuizChallenge />)

    expect(container.querySelector('[data-testid="campaign-challenge-frame"]')).not.toBeNull()
    expect(container.textContent).toContain('LEARN')
    expect(container.textContent).toContain("The Dojo's Lost Scrolls")
    click(container, '[data-testid="samurai-stack-lesson-next"]')
    expect(container.textContent).toContain('Push, Peek and Pop')
    click(container, '[data-testid="samurai-stack-lesson-next"]')
    expect(container.textContent).toContain('The Top-Only Rule')
    click(container, '[data-testid="samurai-stack-lesson-next"]')
    expect(container.querySelector('[data-testid="campaign-challenge-frame"]')).not.toBeNull()
    expect(container.textContent).toContain('PRACTICE')
    expect(container.textContent).toContain('Dojo Knowledge Check')
    expect(challengeStore.getSnapshot().activeChallenge).toBe('samurai-stack-quiz')
  })

  it('moves from the three-question Stack quiz into the guided Dojo tower', () => {
    unlockArrays()
    expect(challengeStore.openSamuraiStackLesson()).toBe(true)
    const container = render(<QuizChallenge />)
    for (let page = 0; page < 3; page += 1) click(container, '[data-testid="samurai-stack-lesson-next"]')

    for (let questionIndex = 0; questionIndex < 3; questionIndex += 1) {
      const question = challengeStore.getSnapshot().quizQuestions[challengeStore.getSnapshot().currentQuestionIndex]!
      click(container, '[data-testid="samurai-stack-answer-' + question.correctAnswerIndex + '"]')
      click(container, '.quiz-challenge-continue')
    }

    expect(challengeStore.getSnapshot().activeChallenge).toBe('samurai-stack-dojo')
    expect(container.querySelector('[data-testid="campaign-challenge-frame"]')).not.toBeNull()
    expect(container.textContent).toContain('IMPLEMENT')
    expect(container.textContent).toContain('HOW TO PLAY')
    expect(container.textContent).toContain('Push: place a scroll on TOP')
    expect(container.textContent).toContain('Peek: inspect the TOP scroll without removing it.')
    expect(container.textContent).toContain('recover the marked scroll in the final trial')
    expect(container.textContent).toContain('Dojo Scroll Tower')
    expect(container.textContent).toContain('Push the River Scroll onto the tower')
  })

  it('preview skip answers Stack quiz items correctly and advances through the normal Dojo handoff', () => {
    vi.stubEnv('VITE_ENABLE_PREVIEW_TEST_TOOLS', 'true')
    unlockArrays()
    expect(challengeStore.openSamuraiStackLesson()).toBe(true)
    const container = render(<QuizChallenge />)
    for (let page = 0; page < 3; page += 1) click(container, '[data-testid="samurai-stack-lesson-next"]')

    const firstQuestion = challengeStore.getSnapshot().quizQuestions[0]!
    expect(container.querySelector('[data-testid="preview-quiz-skip"]')?.textContent)
      .toBe('TEST — Skip Question')
    click(container, '[data-testid="preview-quiz-skip"]')

    expect(challengeStore.getSnapshot().correctAnswers).toBe(1)
    expect(challengeStore.getSnapshot().currentQuestionIndex).toBe(1)
    expect(container.textContent).toContain('QUESTION 2 OF 3')

    while (challengeStore.getSnapshot().activeChallenge === 'samurai-stack-quiz') {
      click(container, '[data-testid="preview-quiz-skip"]')
    }

    expect(challengeStore.getSnapshot().activeChallenge).toBe('samurai-stack-dojo')
    expect(container.textContent).toContain('Dojo Scroll Tower')
    expect(container.textContent).not.toContain(firstQuestion.prompt)
    expect(container.querySelector('[data-testid="preview-quiz-skip"]')?.textContent)
      .toBe('TEST — Skip Step')
  })

  it('uses TEST to advance one Dojo lesson page at a time without skipping to the Dojo', () => {
    vi.stubEnv('VITE_ENABLE_PREVIEW_TEST_TOOLS', 'true')
    unlockArrays()
    expect(challengeStore.openSamuraiStackLesson()).toBe(true)
    const container = render(<QuizChallenge />)

    for (let page = 1; page <= 3; page += 1) {
      expect(container.querySelector('[data-testid="preview-quiz-skip"]')?.textContent)
        .toBe('TEST — Skip Step')
      click(container, '[data-testid="preview-quiz-skip"]')
      if (page < 3) {
        expect(container.textContent).toContain('LESSON ' + (page + 1) + ' OF 3')
      }
    }

    expect(challengeStore.getSnapshot().activeChallenge).toBe('samurai-stack-quiz')
    expect(container.textContent).toContain('Dojo Knowledge Check')
    expect(container.querySelector('[data-testid="preview-quiz-skip"]')?.textContent)
      .toBe('TEST — Skip Question')
  })

  it('uses valid Dojo actions and explicit Practice and Claim transitions', () => {
    vi.stubEnv('VITE_ENABLE_PREVIEW_TEST_TOOLS', 'true')
    unlockArrays()
    expect(challengeStore.openSamuraiStackLesson()).toBe(true)
    for (let page = 0; page < 3; page += 1) challengeStore.advanceSamuraiStackLesson()
    for (const question of challengeStore.getSnapshot().quizQuestions) {
      challengeStore.answerSamuraiStackQuiz(question.correctAnswerIndex)
      challengeStore.advanceSamuraiStackQuiz()
    }
    const container = render(<QuizChallenge />)

    click(container, '[data-testid="preview-quiz-skip"]')
    expect(challengeStore.getSnapshot().samuraiStackProgress?.guidedStepIndex).toBe(1)
    expect(challengeStore.getSnapshot().samuraiStackProgress?.stack).toEqual(['river'])

    while ((challengeStore.getSnapshot().samuraiStackProgress?.guidedStepIndex ?? 0) < 5) {
      click(container, '[data-testid="preview-quiz-skip"]')
    }
    click(container, '[data-testid="preview-quiz-skip"]')
    expect(challengeStore.getSnapshot().samuraiStackProgress?.mode).toBe('practice')

    click(container, '[data-testid="preview-quiz-skip"]')
    expect(challengeStore.getSnapshot().samuraiStackProgress?.mode).toBe('final')
    for (let action = 0; action < 4; action += 1) {
      click(container, '[data-testid="preview-quiz-skip"]')
    }

    expect(container.querySelector('[data-testid="samurai-stack-complete"]')).not.toBeNull()
    expect(container.querySelector('[data-testid="preview-quiz-skip"]')).toBeNull()
    expect(container.querySelector('[data-testid="samurai-stack-claim"]')).not.toBeNull()
    expect(challengeStore.getSnapshot().activeChallenge).toBe('samurai-stack-dojo')
  })

  it('renders a visible top marker and lets the player push and peek through the UI', () => {
    unlockArrays()
    expect(challengeStore.openSamuraiStackLesson()).toBe(true)
    for (let page = 0; page < 3; page += 1) challengeStore.advanceSamuraiStackLesson()
    for (const question of challengeStore.getSnapshot().quizQuestions) {
      challengeStore.answerSamuraiStackQuiz(question.correctAnswerIndex)
      challengeStore.advanceSamuraiStackQuiz()
    }
    const container = render(<QuizChallenge />)

    click(container, '[data-testid="samurai-stack-push-river"]')
    expect(container.textContent).toContain('River Scroll')
    expect(container.querySelector('[data-testid="samurai-stack-slot-0"]')?.textContent).toContain('TOP')
    click(container, '[data-testid="samurai-stack-push-mountain"]')
    click(container, '[data-testid="samurai-stack-peek"]')
    expect(container.textContent).toContain('Peek sees Mountain Scroll')
    expect(challengeStore.getSnapshot().samuraiStackProgress?.stack).toEqual(['river', 'mountain'])
  })
})
