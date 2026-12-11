import { beforeEach, describe, expect, it, vi } from 'vitest'

class FakeAudio {
  static instances: FakeAudio[] = []
  static nextPlayPromise: Promise<void> | null = null
  paused = true
  preload = ''
  volume = 1
  currentTime = 0
  readyState = 4
  playCount = 0
  pauseCount = 0
  loadCount = 0
  readonly src: string
  private listeners = new Map<string, Array<() => void>>()

  constructor(src: string) {
    this.src = src
    FakeAudio.instances.push(this)
  }

  load() { this.loadCount += 1 }

  play(): Promise<void> {
    this.paused = false
    this.playCount += 1
    return FakeAudio.nextPlayPromise ?? Promise.resolve()
  }

  pause() {
    this.paused = true
    this.pauseCount += 1
  }

  addEventListener(type: string, listener: () => void) {
    const listeners = this.listeners.get(type) ?? []
    listeners.push(listener)
    this.listeners.set(type, listeners)
  }

  removeEventListener(type: string, listener: () => void) {
    const listeners = this.listeners.get(type) ?? []
    this.listeners.set(type, listeners.filter((candidate) => candidate !== listener))
  }

  listenerCount(type: string) {
    return this.listeners.get(type)?.length ?? 0
  }

  finish() {
    this.paused = true
    for (const listener of this.listeners.get('ended') ?? []) listener()
  }
}

async function loadEffects(settings: Record<string, number> = {}) {
  vi.resetModules()
  FakeAudio.instances = []
  FakeAudio.nextPlayPromise = null
  vi.stubGlobal('Audio', FakeAudio as unknown as typeof Audio)
  const { SETTINGS_KEY } = await import('./settingsDefaults')
  localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings))
  const music = await import('./music')
  const musicTracks = [...FakeAudio.instances]
  FakeAudio.instances = []
  const sounds = await import('./soundEffects')
  return Object.assign(sounds, { music, musicTracks })
}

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
      next[1](0)
    },
  }
}

beforeEach(() => {
  localStorage.clear()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

describe('game sound effects', () => {
  it('randomly plays one of the supplied achievement jingles at the Effects volume', async () => {
    const sounds = await loadEffects({ master: 40, effects: 50 })
    vi.spyOn(Math, 'random').mockReturnValue(0)

    sounds.playAchievementJingle()

    expect(FakeAudio.instances).toHaveLength(1)
    expect(FakeAudio.instances[0]?.src).toBe('/audio/jingles/LevelUp1.wav')
    expect(FakeAudio.instances[0]?.volume).toBeCloseTo(0.24)
    expect(FakeAudio.instances[0]?.paused).toBe(false)
  })

  it('preloads achievement jingles and reuses the selected element for playback', async () => {
    const sounds = await loadEffects()
    vi.spyOn(Math, 'random').mockReturnValue(0)

    sounds.preloadAchievementJingles()

    expect(FakeAudio.instances).toHaveLength(5)
    expect(FakeAudio.instances.every((audio) => audio.loadCount === 1)).toBe(true)

    sounds.playAchievementJingle()

    expect(FakeAudio.instances).toHaveLength(6)
    expect(FakeAudio.instances[0]?.src).toBe('/audio/jingles/LevelUp1.wav')
    expect(FakeAudio.instances[0]?.playCount).toBe(1)
  })

  it('signals reward presentation only after the selected cue starts', async () => {
    const sounds = await loadEffects()
    let resolvePlayback: (() => void) | undefined
    FakeAudio.nextPlayPromise = new Promise<void>((resolve) => {
      resolvePlayback = resolve
    })
    const onPlaybackStart = vi.fn()

    sounds.playAchievementJingle(onPlaybackStart)

    expect(onPlaybackStart).not.toHaveBeenCalled()
    resolvePlayback?.()
    await Promise.resolve()
    expect(onPlaybackStart).toHaveBeenCalledOnce()
  })

  it('randomly plays one of the four GameOver clips', async () => {
    const sounds = await loadEffects()
    vi.spyOn(Math, 'random').mockReturnValue(0.75)

    sounds.playGameOverJingle()

    expect(FakeAudio.instances).toHaveLength(1)
    expect(FakeAudio.instances[0]?.src).toBe('/audio/jingles/GameOver4.wav')
  })

  it('silences the active background track for a jingle and restores its volume when it ends', async () => {
    const sounds = await loadEffects({ master: 100, music: 70, effects: 80 })
    const adventure = sounds.musicTracks[1] as unknown as FakeAudio
    sounds.music.startAdventureMusic()
    expect(adventure.volume).toBeCloseTo(0.5)

    sounds.playAchievementJingle()
    expect(adventure.volume).toBe(0)
    expect(FakeAudio.instances[0]?.paused).toBe(false)

    FakeAudio.instances[0]?.finish()
    expect(adventure.volume).toBeCloseTo(0.5)
  })

  it('keeps music silent when a playing jingle is replaced, then restores after the replacement ends', async () => {
    const sounds = await loadEffects()
    const adventure = sounds.musicTracks[1] as unknown as FakeAudio
    const volumeTransitions: number[] = []
    let currentVolume = adventure.volume
    Object.defineProperty(adventure, 'volume', {
      configurable: true,
      get: () => currentVolume,
      set: (value: number) => {
        currentVolume = value
        volumeTransitions.push(value)
      },
    })
    sounds.music.startAdventureMusic()

    sounds.playAchievementJingle()
    volumeTransitions.length = 0
    sounds.playGameOverJingle()
    expect(FakeAudio.instances[0]?.pauseCount).toBe(1)
    expect(adventure.volume).toBe(0)
    expect(volumeTransitions).not.toContain(0.35)

    FakeAudio.instances[1]?.finish()
    expect(adventure.volume).toBeCloseTo(0.35)
  })

  it('restores background music when a one-shot effect is cancelled', async () => {
    const sounds = await loadEffects()
    const adventure = sounds.musicTracks[1] as unknown as FakeAudio
    sounds.music.startAdventureMusic()

    sounds.playAchievementJingle()
    expect(adventure.volume).toBe(0)

    sounds.stopSoundEffects()
    expect(FakeAudio.instances[0]?.paused).toBe(true)
    expect(adventure.volume).toBeCloseTo(0.35)
  })

  it('does not play effects when the master or Effects volume is zero', async () => {
    const sounds = await loadEffects({ master: 100, effects: 0 })
    sounds.playAchievementJingle()
    expect(FakeAudio.instances).toHaveLength(0)
  })


  it('keeps the dedicated cutscene cue separate from achievement jingles', async () => {
    const frames = stubAnimationFrames()
    const sounds = await loadEffects()
    vi.spyOn(Math, 'random').mockReturnValue(0)

    sounds.playAchievementJingle()
    const rewardJingle = FakeAudio.instances[0]
    sounds.playCutsceneJingle()

    expect(FakeAudio.instances).toHaveLength(2)
    expect(rewardJingle?.src).toBe('/audio/jingles/LevelUp1.wav')
    expect(rewardJingle?.pauseCount).toBe(0)
    expect(FakeAudio.instances[1]?.src).toBe('/audio/jingles/LevelUp2.wav')
    expect(FakeAudio.instances[1]?.paused).toBe(true)
    frames.flushNext()
    frames.flushNext()
    expect(FakeAudio.instances[1]?.paused).toBe(false)
  })

  it('preloads the cutscene cue once and reuses the buffered audio element', async () => {
    const frames = stubAnimationFrames()
    const sounds = await loadEffects()

    sounds.preloadCutsceneJingle()
    expect(FakeAudio.instances).toHaveLength(1)
    expect(FakeAudio.instances[0]?.src).toBe('/audio/jingles/LevelUp2.wav')
    expect(FakeAudio.instances[0]?.loadCount).toBe(1)

    sounds.playCutsceneJingle()

    expect(FakeAudio.instances).toHaveLength(1)
    expect(FakeAudio.instances[0]?.paused).toBe(true)
    frames.flushNext()
    frames.flushNext()
    expect(FakeAudio.instances[0]?.paused).toBe(false)
  })

  it('starts cutscene visuals before audio and waits two animation frames before playing the cue', async () => {
    const frames = stubAnimationFrames()
    const sounds = await loadEffects()
    const onEventStart = vi.fn()
    let resolvePlayback: (() => void) | undefined
    FakeAudio.nextPlayPromise = new Promise<void>((resolve) => {
      resolvePlayback = resolve
    })

    sounds.playCutsceneJingle(onEventStart)
    const audio = FakeAudio.instances[0]
    expect(onEventStart).toHaveBeenCalledOnce()
    expect(audio?.playCount).toBe(0)

    frames.flushNext()
    expect(audio?.playCount).toBe(0)
    frames.flushNext()
    expect(audio?.playCount).toBe(1)

    resolvePlayback?.()
    await Promise.resolve()
    expect(onEventStart).toHaveBeenCalledOnce()
  })

  it('attempts an unready cutscene cue and waits for playback instead of skipping it', async () => {
    const frames = stubAnimationFrames()
    const sounds = await loadEffects()
    const onEventStart = vi.fn()
    let resolvePlayback: (() => void) | undefined
    FakeAudio.nextPlayPromise = new Promise<void>((resolve) => {
      resolvePlayback = resolve
    })
    sounds.preloadCutsceneJingle()
    const audio = FakeAudio.instances[0]!
    audio.readyState = 0

    sounds.playCutsceneJingle(onEventStart)

    expect(audio.playCount).toBe(0)
    expect(onEventStart).toHaveBeenCalledOnce()
    frames.flushNext()
    frames.flushNext()
    expect(audio.playCount).toBe(1)
    resolvePlayback?.()
    await Promise.resolve()
    expect(onEventStart).toHaveBeenCalledOnce()
  })

  it('cancels a pending cutscene cue and restores music during scene teardown', async () => {
    let resolvePlayback: (() => void) | undefined
    const sounds = await loadEffects({ master: 100, music: 70, effects: 80 })
    const adventure = sounds.musicTracks[1] as unknown as FakeAudio
    sounds.music.startAdventureMusic()
    FakeAudio.nextPlayPromise = new Promise<void>((resolve) => {
      resolvePlayback = resolve
    })

    const frames = stubAnimationFrames()
    const onEventStart = vi.fn()
    sounds.playCutsceneJingle(onEventStart)
    const audio = FakeAudio.instances[0]
    expect(onEventStart).toHaveBeenCalledOnce()
    // Music is ducked only after the delayed cue actually begins playback.
    expect(adventure.volume).toBeCloseTo(0.5)

    sounds.stopSoundEffects()
    frames.flushNext()
    frames.flushNext()
    resolvePlayback?.()
    await Promise.resolve()

    expect(audio?.playCount).toBe(0)
    expect(audio?.paused).toBe(true)
    expect(audio?.currentTime).toBe(0)
    expect(adventure.volume).toBeCloseTo(0.5)
    expect(onEventStart).toHaveBeenCalledOnce()
  })

  it('removes interrupted cutscene listeners so repeated reveals do not retain stale callbacks', async () => {
    const sounds = await loadEffects()
    sounds.playCutsceneJingle()
    const audio = FakeAudio.instances[0]
    const endedListeners = audio?.listenerCount('ended') ?? 0
    const errorListeners = audio?.listenerCount('error') ?? 0
    expect(endedListeners).toBeGreaterThan(0)
    expect(errorListeners).toBeGreaterThan(0)

    sounds.stopSoundEffects()

    expect(audio?.listenerCount('ended')).toBe(0)
    expect(audio?.listenerCount('error')).toBe(1)
  })

  it('still starts cutscene choreography when effects are muted', async () => {
    const sounds = await loadEffects({ master: 100, effects: 0 })
    const onPlaybackStart = vi.fn()

    sounds.playCutsceneJingle(onPlaybackStart)

    expect(FakeAudio.instances).toHaveLength(0)
    expect(onPlaybackStart).toHaveBeenCalledTimes(1)
  })

  it('plays a longer, more audible success cue for an empty-scroll pickup', async () => {
    const sounds = await loadEffects({ master: 50, effects: 80 })

    sounds.playScrollPickupCue()

    expect(FakeAudio.instances).toHaveLength(1)
    expect(FakeAudio.instances[0]?.src).toBe('/audio/jingles/Success2.wav')
    expect(FakeAudio.instances[0]?.volume).toBeCloseTo(0.48)
    expect(FakeAudio.instances[0]?.paused).toBe(false)
  })

  it('keeps the very short success clip out of achievement rewards and raises reward volume modestly', async () => {
    const sounds = await loadEffects({ master: 50, effects: 80 })
    const random = vi.spyOn(Math, 'random').mockReturnValue(0.4)

    sounds.playAchievementJingle()

    expect(FakeAudio.instances[0]?.src).toBe('/audio/jingles/Success2.wav')
    expect(FakeAudio.instances[0]?.volume).toBeCloseTo(0.48)
    random.mockRestore()
  })

  it('stops the previous short effect before playing the next one', async () => {
    const sounds = await loadEffects()
    vi.spyOn(Math, 'random').mockReturnValue(0)

    sounds.playAchievementJingle()
    sounds.playGameOverJingle()

    expect(FakeAudio.instances).toHaveLength(2)
    expect(FakeAudio.instances[0]?.pauseCount).toBe(1)
    expect(FakeAudio.instances[1]?.paused).toBe(false)
  })
})
