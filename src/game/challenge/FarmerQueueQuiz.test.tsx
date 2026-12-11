import { act, type ReactNode } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { FarmerQueueQuiz } from './FarmerQueueQuiz'
import { challengeStore } from './challengeStore'
import { QUEUE_SUPPLY_STEPS } from './queueChallengeData'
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

function click(container: HTMLElement, testId: string): void {
  const found = container.querySelector<HTMLButtonElement>(`[data-testid="${testId}"]`)
  if (!found) throw new Error(`Button not found: ${testId}`)
  act(() => found.click())
}

function unlockEarlierTopics(): void {
  for (const topic of ['arrays', 'stack-operations'] as const) {
    expect(QuestManager.startTopic(topic)).toBe(true)
    expect(QuestManager.completeTopic(topic, {
      passed: true,
      masteryGrade: 'S',
      hintsUsed: 0,
    })).toBe(true)
  }
}

beforeEach(() => {
  vi.unstubAllEnvs()
  localStorage.clear()
  challengeStore.closeChallenge(false)
  QuestManager.reset()
})

afterEach(() => {
  if (root) act(() => root?.unmount())
  host?.remove()
  root = undefined
  host = undefined
  challengeStore.closeChallenge(false)
  QuestManager.reset()
  localStorage.clear()
  vi.unstubAllEnvs()
})

describe('Farmer Queue preview question control', () => {
  it('answers one current question per click and still uses the normal delivery handoff', () => {
    vi.stubEnv('VITE_ENABLE_PREVIEW_TEST_TOOLS', 'true')
    unlockEarlierTopics()
    expect(challengeStore.openFarmerQueueLesson()).toBe(true)
    for (let page = 0; page < 3; page += 1) challengeStore.advanceFarmerQueueLesson()
    challengeStore.beginFarmerQueueDelivery()
    for (const step of QUEUE_SUPPLY_STEPS) challengeStore.executeQueueOp(step.operation)
    challengeStore.closeChallenge(true)

    const container = render(<FarmerQueueQuiz />)
    expect(container.querySelector('[data-testid="preview-quiz-skip"]')?.textContent)
      .toBe('TEST — Skip Question')
    click(container, 'preview-quiz-skip')

    expect(challengeStore.getSnapshot().correctAnswers).toBe(1)
    expect(challengeStore.getSnapshot().currentQuestionIndex).toBe(1)
    expect(challengeStore.getSnapshot().quizStatus).toBe('in-progress')

    while (challengeStore.getSnapshot().quizStatus === 'in-progress') {
      click(container, 'preview-quiz-skip')
    }

    expect(container.querySelector('[data-testid="farmer-queue-quiz-passed"]')).not.toBeNull()
    expect(container.querySelector('[data-testid="preview-quiz-skip"]')).toBeNull()
    expect(container.querySelector('[data-testid="farmer-queue-continue-to-delivery"]')).not.toBeNull()
  })
})
