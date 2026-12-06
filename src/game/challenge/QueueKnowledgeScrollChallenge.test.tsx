import { act, type ReactNode } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { QuizChallenge } from './QuizChallenge'
import { challengeStore } from './challengeStore'
import { QuestManager } from '../quests/QuestManager'
import { clearKnowledgeScrolls, hasKnowledgeScroll } from '../quests/knowledgeScrolls'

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

function click(container: HTMLElement, selector: string) {
  const button = container.querySelector<HTMLButtonElement>(selector)
  if (!button) throw new Error('Button not found: ' + selector)
  act(() => button.click())
}

function unlockQueueTopic() {
  expect(QuestManager.startTopic('arrays')).toBe(true)
  expect(QuestManager.completeTopic('arrays', { passed: true, masteryGrade: 'S', hintsUsed: 0 })).toBe(true)
  expect(QuestManager.startTopic('stack-operations')).toBe(true)
  expect(QuestManager.completeTopic('stack-operations', { passed: true, masteryGrade: 'S', hintsUsed: 0 })).toBe(true)
  expect(QuestManager.startTopic('queues')).toBe(true)
  expect(QuestManager.completeTopic('queues', { passed: true, masteryGrade: 'S', hintsUsed: 0 })).toBe(true)
}

beforeEach(() => {
  challengeStore.closeChallenge(false)
  localStorage.clear()
  QuestManager.reset()
  clearKnowledgeScrolls()
  vi.unstubAllEnvs()
})

afterEach(() => {
  if (root) act(() => root?.unmount())
  host?.remove()
  root = undefined
  host = undefined
  challengeStore.closeChallenge(false)
  localStorage.clear()
  clearKnowledgeScrolls()
  vi.unstubAllEnvs()
})

describe('Queue Knowledge Scroll playable trial', () => {
  it('explains circular FIFO controls and shows all five ring slots before play', () => {
    unlockQueueTopic()
    challengeStore.openChallenge('queue-knowledge-scroll')
    const container = render(<QuizChallenge />)

    expect(container.querySelector('[data-testid="campaign-challenge-frame"]')).not.toBeNull()
    expect(container.textContent).toContain('HOW TO PLAY')
    expect(container.textContent).toContain('Enqueue adds the next arrival at REAR')
    expect(container.textContent).toContain('Dequeue removes only the FRONT item')
    expect(container.textContent).toContain('Inspect reads FRONT or REAR without changing the queue')
    expect(container.textContent).toContain('0 / 7 ARRIVED')
    expect(container.textContent).toContain('12')
    expect(container.textContent).toContain('96')
    expect(container.querySelectorAll('[data-testid^="queue-scroll-slot-"]')).toHaveLength(5)
  })

  it('runs the full wrap-around, overflow, inspection, FIFO and underflow relay before claiming', () => {
    unlockQueueTopic()
    challengeStore.openChallenge('queue-knowledge-scroll')
    const container = render(<QuizChallenge />)

    for (let index = 0; index < 4; index += 1) click(container, '[data-testid="queue-scroll-enqueue-next"]')
    for (let index = 0; index < 2; index += 1) click(container, '[data-testid="queue-scroll-dequeue-front"]')
    for (let index = 0; index < 3; index += 1) click(container, '[data-testid="queue-scroll-enqueue-next"]')
    click(container, '[data-testid="queue-scroll-overflow-proof"]')
    click(container, '[data-testid="queue-scroll-inspect-front"]')
    click(container, '[data-testid="queue-scroll-inspect-rear"]')
    for (let index = 0; index < 5; index += 1) click(container, '[data-testid="queue-scroll-dequeue-front"]')

    expect(container.textContent).toContain('7 / 7 DELIVERED')
    expect(container.textContent).toContain('FRONT and REAR inspected')
    click(container, '[data-testid="queue-scroll-underflow-proof"]')
    expect(container.querySelector('[data-testid="queue-scroll-success"]')).not.toBeNull()
    expect(hasKnowledgeScroll('queues')).toBe(false)

    click(container, '[data-testid="queue-scroll-claim"]')
    expect(hasKnowledgeScroll('queues')).toBe(true)
  })

  it('uses one valid relay action per TEST click and keeps the optional Scroll claim separate', () => {
    vi.stubEnv('VITE_ENABLE_PREVIEW_TEST_TOOLS', 'true')
    unlockQueueTopic()
    challengeStore.openChallenge('queue-knowledge-scroll')
    const container = render(<QuizChallenge />)

    click(container, '[data-testid="preview-quiz-skip"]')
    expect(container.textContent).toContain('1 / 7 ARRIVED')
    expect(container.textContent).toContain('1 / 5 SLOTS USED')
    expect(container.querySelector('[data-testid="preview-quiz-skip"]')?.textContent)
      .toBe('TEST — Skip Step')

    let safety = 0
    let deliveredOrder = ''
    while (container.querySelector('[data-testid="preview-quiz-skip"]') && safety < 40) {
      click(container, '[data-testid="preview-quiz-skip"]')
      deliveredOrder = container.querySelector('.queue-scroll-delivered span')?.textContent ?? deliveredOrder
      safety += 1
    }

    expect(safety).toBeLessThan(40)
    expect(container.querySelector('[data-testid="queue-scroll-success"]')).not.toBeNull()
    expect(deliveredOrder).toBe('12 → 24 → 36 → 48 → 60 → 72 → 84')
    expect(container.querySelector('[data-testid="preview-quiz-skip"]')).toBeNull()
    expect(container.querySelector('[data-testid="queue-scroll-claim"]')).not.toBeNull()
    expect(hasKnowledgeScroll('queues')).toBe(false)
  })
})
