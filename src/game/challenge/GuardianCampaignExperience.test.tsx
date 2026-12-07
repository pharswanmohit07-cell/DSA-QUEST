import { act, type ReactNode } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { QuestManager } from '../quests/QuestManager'
import { getNpcCampaignStage, setNpcCampaignStage } from '../quests/npcCampaignStages'
import { acceptRelicCollectionQuest, claimEmptyScrolls, clearRelicCollection } from '../quests/relicInventory'
import { QuestTracker } from '../quests/QuestTracker'
import { GuardianCampaignExperience } from './GuardianCampaignExperience'
import { challengeStore } from './challengeStore'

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

function button(container: HTMLElement, label: string): HTMLButtonElement {
  const found = Array.from(container.querySelectorAll('button')).find(
    (candidate) => candidate.textContent?.trim() === label,
  )
  if (!found) throw new Error(`Expected button "${label}"`)
  return found
}

function click(container: HTMLElement, label: string): void {
  act(() => button(container, label).click())
}

function clickTestId(container: HTMLElement, testId: string): void {
  const found = container.querySelector<HTMLButtonElement>(`[data-testid="${testId}"]`)
  if (!found) throw new Error(`Expected button with test id "${testId}"`)
  act(() => found.click())
}

function answerQuiz(container: HTMLElement, answers: string[]): void {
  for (const [index, answer] of answers.entries()) {
    click(container, answer)
    click(container, 'Check answer')
    click(container, index === answers.length - 1 ? 'See practice result' : 'Next question')
  }
}

function completeTopic(topic: 'arrays' | 'stack-operations' | 'queues' | 'linked-lists'): void {
  expect(QuestManager.startTopic(topic)).toBe(true)
  expect(QuestManager.completeTopic(topic, {
    passed: true,
    masteryGrade: 'S',
    hintsUsed: 0,
  })).toBe(true)
  if (topic !== 'arrays') setNpcCampaignStage(topic, 'complete')
}

function completeThroughQueues(): void {
  expect(QuestManager.completeQuest('speak-with-elder')).toBe(true)
  expect(QuestManager.completeQuest('array-sorting-challenge')).toBe(true)
  completeTopic('arrays')
  completeTopic('stack-operations')
  completeTopic('queues')
}

function completeThroughLinkedLists(): void {
  completeThroughQueues()
  completeTopic('linked-lists')
}

function openTracker(container: HTMLElement): void {
  act(() => button(container, '!').click())
}

beforeEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllEnvs()
  localStorage.clear()
  clearRelicCollection()
  challengeStore.closeChallenge(false)
  QuestManager.reset()
})

afterEach(() => {
  if (root) act(() => root?.unmount())
  host?.remove()
  root = undefined
  host = undefined
  challengeStore.closeChallenge(false)
  clearRelicCollection()
  QuestManager.reset()
  localStorage.clear()
  vi.unstubAllEnvs()
  vi.restoreAllMocks()
})

describe('later guardian mastery experience stages', () => {
  it('uses TEST for one lesson page, quiz answer, and validated implementation step across all four topics', () => {
    vi.stubEnv('VITE_ENABLE_PREVIEW_TEST_TOOLS', 'true')
    completeThroughQueues()
    const container = render(<GuardianCampaignExperience />)
    const topics = ['linked-lists', 'searching', 'sorting', 'trees'] as const

    for (const topic of topics) {
      act(() => { expect(challengeStore.openGuardianCampaignExperience(topic)).toBe(true) })
      expect(container.querySelector('[data-testid="preview-quiz-skip"]')?.textContent)
        .toBe('TEST — Skip Step')

      clickTestId(container, 'preview-quiz-skip')
      expect(container.textContent).toContain('Lesson 2 of 2')
      clickTestId(container, 'preview-quiz-skip')
      expect(container.textContent).toContain('Question 1 of 3')

      for (let question = 0; question < 3; question += 1) {
        clickTestId(container, 'preview-quiz-skip')
      }
      expect(container.querySelector('[data-testid="guardian-exp-quiz-result"]')).not.toBeNull()
      expect(container.querySelector('[data-testid="preview-quiz-skip"]')).toBeNull()
      click(container, 'Start implementation challenge')

      if (topic === 'linked-lists') {
        const values = () => Array.from(container.querySelectorAll('.guardian-exp-node-list strong'))
          .map((node) => node.textContent)
        expect(values()).toEqual(['12', '7', '21'])
        clickTestId(container, 'preview-quiz-skip')
        expect(values()).toEqual(['7', '12', '21'])
      } else if (topic === 'searching') {
        clickTestId(container, 'preview-quiz-skip')
        expect(container.textContent).toContain('Inspected index 0: 4.')
      } else if (topic === 'sorting') {
        clickTestId(container, 'preview-quiz-skip')
        expect(container.querySelector('.guardian-exp-values')?.textContent).toBe('3751')
      } else {
        clickTestId(container, 'preview-quiz-skip')
        expect(container.querySelector('.guardian-exp-tree-values')?.textContent).toContain('8')
      }

      let safety = 0
      while (!container.querySelector('[data-testid="guardian-exp-success"]') && safety < 100) {
        clickTestId(container, 'preview-quiz-skip')
        safety += 1
      }
      expect(safety).toBeLessThan(100)
      expect(container.querySelector('[data-testid="preview-quiz-skip"]')).toBeNull()
      click(container, 'Complete guardian trial')
      expect(QuestManager.getCampaign().topics[topic].status).toBe('completed')
    }
  })

  it('shows TEST only for active questions and preserves the implementation handoff', () => {
    vi.stubEnv('VITE_ENABLE_PREVIEW_TEST_TOOLS', 'true')
    completeThroughQueues()
    act(() => {
      expect(challengeStore.openGuardianCampaignExperience('linked-lists')).toBe(true)
    })
    const container = render(<GuardianCampaignExperience />)

    expect(container.querySelector('[data-testid="preview-quiz-skip"]')?.textContent)
      .toBe('TEST — Skip Step')
    click(container, 'Next lesson')
    click(container, 'Start practice questions')
    expect(container.querySelector('[data-testid="preview-quiz-skip"]')).not.toBeNull()

    for (let question = 0; question < 3; question += 1) {
      clickTestId(container, 'preview-quiz-skip')
    }

    expect(container.querySelector('[data-testid="guardian-exp-quiz-result"]')).not.toBeNull()
    expect(getNpcCampaignStage('linked-lists')).toBe('practice')
    expect(container.querySelector('[data-testid="preview-quiz-skip"]')).toBeNull()
    click(container, 'Start implementation challenge')
    expect(getNpcCampaignStage('linked-lists')).toBe('implement')
    expect(container.querySelector('[data-testid="preview-quiz-skip"]')?.textContent)
      .toBe('TEST — Skip Step')
    expect(container.textContent).toContain('Reconnect the nodes in this order')
  })

  it('persists Learn, Practice, and Implement, resumes incomplete progress, and completes only after the trial', () => {
    completeThroughQueues()
    act(() => {
      expect(challengeStore.openGuardianCampaignExperience('linked-lists')).toBe(true)
    })
    const container = render(<GuardianCampaignExperience />)

    expect(container.querySelector('.campaign-challenge-stage-line')?.textContent).toContain('Learn')
    click(container, 'Next lesson')
    click(container, 'Start practice questions')
    expect(getNpcCampaignStage('linked-lists')).toBe('practice')
    expect(container.querySelector('.campaign-challenge-stage-line')?.textContent).toContain('Practice')

    answerQuiz(container, ['The last node', 'The head', 'B → A only'])
    expect(container.textContent).toContain('One more practice round')
    expect(getNpcCampaignStage('linked-lists')).toBe('practice')
    click(container, 'Retry practice questions')
    expect(container.querySelector('.campaign-challenge-stage-line')?.textContent).toContain('Practice')

    answerQuiz(container, ['The first node', 'Null', 'A → new and new → B'])
    click(container, 'Start implementation challenge')
    expect(getNpcCampaignStage('linked-lists')).toBe('implement')
    expect(container.querySelector('.campaign-challenge-stage-line')?.textContent).toContain('Implement')

    act(() => container.querySelector<HTMLButtonElement>('[data-testid="guardian-exp-close"]')?.click())
    expect(getNpcCampaignStage('linked-lists')).toBe('implement')
    expect(QuestManager.getCampaign().topics['linked-lists'].status).not.toBe('completed')

    act(() => {
      expect(challengeStore.openGuardianCampaignExperience('linked-lists')).toBe(true)
    })
    expect(container.querySelector('.campaign-challenge-stage-line')?.textContent).toContain('Implement')
    expect(container.textContent).toContain('Reconnect the nodes in this order')

    const rows = () => Array.from(container.querySelectorAll('.guardian-exp-node-list li'))
    act(() => rows()[0]?.querySelectorAll('button')[1]?.click())
    click(container, 'Confirm links')
    const moveNode21Up = () => {
      const row = rows().find((item) => item.querySelector('strong')?.textContent === '21')
      act(() => row?.querySelectorAll('button')[0]?.click())
    }
    moveNode21Up()
    moveNode21Up()
    click(container, 'Confirm links')

    expect(container.textContent).toContain('You have mastered The Living Chain.')
    expect(getNpcCampaignStage('linked-lists')).toBe('implement')
    click(container, 'Complete guardian trial')
    expect(getNpcCampaignStage('linked-lists')).toBe('complete')
    expect(QuestManager.getCampaign().topics['linked-lists'].status).toBe('completed')
  })
})

describe('later guardian Relic experience isolation', () => {
  function prepareRelicTrial(): HTMLDivElement {
    completeThroughLinkedLists()
    expect(acceptRelicCollectionQuest()).toBe(true)
    expect(claimEmptyScrolls()).toBe('claimed')
    return render(
      <>
        <GuardianCampaignExperience />
        <QuestTracker />
      </>,
    )
  }

  it('runs a real Relic quiz and reward flow without changing mastery or the next campaign objective', () => {
    vi.stubEnv('VITE_ENABLE_PREVIEW_TEST_TOOLS', 'true')
    const container = prepareRelicTrial()
    openTracker(container)
    expect(container.textContent).toContain('Merchant — Searching')
    const campaignBefore = QuestManager.getCampaign()
    const xpBefore = QuestManager.getSnapshot().xp

    act(() => {
      expect(challengeStore.openGuardianRelicTrialExperience('linked-lists')).toBe(true)
    })
    expect(getNpcCampaignStage('linked-lists')).toBe('complete')
    expect(container.textContent).toContain('Knowledge Scroll')
    expect(container.querySelector('[data-testid="preview-quiz-skip"]')).not.toBeNull()
    for (let question = 0; question < 3; question += 1) {
      clickTestId(container, 'preview-quiz-skip')
    }
    expect(container.querySelector('[data-testid="preview-quiz-skip"]')).toBeNull()
    expect(getNpcCampaignStage('linked-lists')).toBe('complete')
    click(container, 'Continue to knowledge reward')
    expect(container.textContent).toContain('The blank scroll is filled.')
    expect(getNpcCampaignStage('linked-lists')).toBe('complete')
    click(container, 'Claim guardian reward')

    expect(QuestManager.getCampaign().topics).toEqual(campaignBefore.topics)
    expect(QuestManager.getCampaign().activeTopicId).toBe(campaignBefore.activeTopicId)
    expect(QuestManager.getSnapshot().xp).toBe(xpBefore)
    expect(getNpcCampaignStage('linked-lists')).toBe('complete')
    expect(container.textContent).toContain('Merchant — Searching')
    expect(QuestManager.getCampaign().topics.searching.status).not.toBe('completed')
  })

  it('closes an active Relic experience without completing or advancing the campaign', () => {
    const container = prepareRelicTrial()
    const campaignBefore = QuestManager.getCampaign()
    act(() => {
      expect(challengeStore.openGuardianRelicTrialExperience('linked-lists')).toBe(true)
    })
    expect(getNpcCampaignStage('linked-lists')).toBe('complete')
    act(() => container.querySelector<HTMLButtonElement>('[data-testid="guardian-exp-close"]')?.click())

    expect(QuestManager.getCampaign().topics).toEqual(campaignBefore.topics)
    expect(QuestManager.getCampaign().activeTopicId).toBe(campaignBefore.activeTopicId)
    expect(getNpcCampaignStage('linked-lists')).toBe('complete')
    expect(QuestManager.getCampaign().topics.searching.status).not.toBe('completed')
  })
})
