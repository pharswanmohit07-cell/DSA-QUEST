import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { challengeStore } from './challengeStore'
import { QuestManager } from '../quests/QuestManager'
import {
  RELIC_GUARDIANS,
  acceptRelicCollectionQuest,
  beginRelicTrial,
  claimEmptyScrolls,
  clearRelicCollection,
  getRelicCollectionSnapshot,
} from '../quests/relicInventory'
import { RELIC_REWARD_CLAIMED_EVENT } from '../quests/relicRewardEvents'

const soundEffectsMock = vi.hoisted(() => ({
  playAchievementJingle: vi.fn<(onPlaybackStart?: () => void) => void>(),
  playScrollPickupCue: vi.fn<(onPlaybackStart?: () => void) => void>(),
  playGameOverJingle: vi.fn(),
}))

vi.mock('../../audio/music', () => ({
  startAdventureMusic: vi.fn(),
  startKnowledgeTrialMusic: vi.fn(),
}))
vi.mock('../../audio/soundEffects', () => soundEffectsMock)

function completeTopic(topic: 'arrays' | 'stack-operations' | 'queues' | 'linked-lists') {
  expect(QuestManager.startTopic(topic)).toBe(true)
  expect(QuestManager.completeTopic(topic, { passed: true, masteryGrade: 'S', hintsUsed: 0 })).toBe(true)
}

beforeEach(() => {
  challengeStore.closeChallenge(false)
  localStorage.clear()
  QuestManager.reset()
  clearRelicCollection()
  expect(acceptRelicCollectionQuest()).toBe(true)
  expect(claimEmptyScrolls()).toBe('claimed')
  soundEffectsMock.playAchievementJingle.mockImplementation((onPlaybackStart) => onPlaybackStart?.())
  soundEffectsMock.playScrollPickupCue.mockImplementation((onPlaybackStart) => onPlaybackStart?.())
})

afterEach(() => {
  challengeStore.closeChallenge(false)
  clearRelicCollection()
  localStorage.clear()
  vi.restoreAllMocks()
})

describe('later guardian relic challenge', () => {
  it('awards each guardian relic once, then reveals it only after its cue starts', () => {
    const listener = vi.fn()
    const pendingReveals: Array<() => void> = []
    soundEffectsMock.playAchievementJingle.mockImplementation((onPlaybackStart) => {
      if (onPlaybackStart) pendingReveals.push(onPlaybackStart)
    })
    soundEffectsMock.playScrollPickupCue.mockImplementation((onPlaybackStart) => {
      if (onPlaybackStart) pendingReveals.push(onPlaybackStart)
    })
    window.addEventListener(RELIC_REWARD_CLAIMED_EVENT, listener)

    for (const [index, guardian] of RELIC_GUARDIANS.entries()) {
      const assigned = getRelicCollectionSnapshot().assignments[guardian]
      expect(beginRelicTrial(guardian, true)).toBe('ready')
      expect(challengeStore.completeGuardianRelicTrial(guardian, true))
        .toEqual({ status: 'awarded', reward: assigned })
      expect(challengeStore.completeGuardianRelicTrial(guardian, true).status).toBe('not-active')
      expect(listener).toHaveBeenCalledTimes(index)
      expect(pendingReveals[index]).toBeTypeOf('function')
      pendingReveals[index]?.()
      expect(listener).toHaveBeenCalledTimes(index + 1)
    }

    window.removeEventListener(RELIC_REWARD_CLAIMED_EVENT, listener)
    expect(getRelicCollectionSnapshot().emptyScrollsRemaining).toBe(0)
    expect(getRelicCollectionSnapshot().claimedGuardians).toEqual(RELIC_GUARDIANS)
    expect(listener.mock.calls.map(([event]) => (event as CustomEvent).detail))
      .toEqual(RELIC_GUARDIANS.map((guardian) => ({
        guardian,
        reward: getRelicCollectionSnapshot().assignments[guardian],
      })))
    const scrollCount = RELIC_GUARDIANS.filter((guardian) =>
      getRelicCollectionSnapshot().assignments[guardian].endsWith('-scroll'),
    ).length
    expect(soundEffectsMock.playScrollPickupCue).toHaveBeenCalledTimes(scrollCount)
    expect(soundEffectsMock.playAchievementJingle).toHaveBeenCalledTimes(RELIC_GUARDIANS.length - scrollCount)
  })

  it('consumes one empty scroll and reveals the guardian-assigned relic after a pass', () => {
    completeTopic('arrays')
    completeTopic('stack-operations')
    completeTopic('queues')
    completeTopic('linked-lists')
    const assigned = getRelicCollectionSnapshot().assignments['linked-lists']
    const listener = vi.fn()
    window.addEventListener(RELIC_REWARD_CLAIMED_EVENT, listener)

    expect(challengeStore.openGuardianRelicTrialExperience('linked-lists')).toBe(true)
    soundEffectsMock.playAchievementJingle.mockClear()
    expect(challengeStore.finishGuardianCampaignExperience('linked-lists', true, 0, 0)).toBe(true)
    expect(challengeStore.completeGuardianRelicTrial('linked-lists', true).status).toBe('not-active')

    window.removeEventListener(RELIC_REWARD_CLAIMED_EVENT, listener)
    expect(getRelicCollectionSnapshot().emptyScrollsRemaining).toBe(6)
    expect(getRelicCollectionSnapshot().claimedGuardians).toContain('linked-lists')
    expect(listener).toHaveBeenCalledOnce()
    expect((listener.mock.calls[0][0] as CustomEvent).detail).toEqual({ guardian: 'linked-lists', reward: assigned })
    expect(soundEffectsMock.playAchievementJingle).toHaveBeenCalledOnce()
  })

  it('releases the reserved empty scroll when the player leaves without passing', () => {
    completeTopic('arrays')
    completeTopic('stack-operations')
    completeTopic('queues')
    completeTopic('linked-lists')
    expect(challengeStore.openGuardianRelicTrialExperience('linked-lists')).toBe(true)
    expect(challengeStore.finishGuardianCampaignExperience('linked-lists', false, 0, 0)).toBe(false)
    expect(getRelicCollectionSnapshot().emptyScrollsRemaining).toBe(7)
    expect(getRelicCollectionSnapshot().claimedGuardians).not.toContain('linked-lists')
  })
})
