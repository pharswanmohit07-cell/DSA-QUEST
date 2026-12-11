import { DEFAULT_EFFECTS_VOLUME, DEFAULT_MASTER_VOLUME, SETTINGS_KEY } from './settingsDefaults'
import { acquireMusicDuck } from './musicDucking'

let audioContext: AudioContext | null = null
let lastFootstepAt = 0
let lastVoiceCueAt = 0
let cueIndex = 0

const FOOTSTEP_COOLDOWN_MS = 310
const VOICE_CUE_COOLDOWN_MS = 90

function readEffectsVolume(): number {
  try {
    const value = JSON.parse(localStorage.getItem(SETTINGS_KEY) ?? '{}') as {
      master?: unknown
      effects?: unknown
    }
    const master = typeof value.master === 'number' && Number.isFinite(value.master)
      ? Math.max(0, Math.min(100, value.master))
      : DEFAULT_MASTER_VOLUME
    const effects = typeof value.effects === 'number' && Number.isFinite(value.effects)
      ? Math.max(0, Math.min(100, value.effects))
      : DEFAULT_EFFECTS_VOLUME
    return (master / 100) * (effects / 100)
  } catch {
    return (DEFAULT_MASTER_VOLUME / 100) * (DEFAULT_EFFECTS_VOLUME / 100)
  }
}

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined' || !window.AudioContext || readEffectsVolume() <= 0) return null
  try {
    audioContext ??= new window.AudioContext()
    if (audioContext.state === 'suspended') void audioContext.resume().catch(() => undefined)
    return audioContext
  } catch {
    return null
  }
}

function tone(frequency: number, duration: number, volume: number, type: OscillatorType = 'sine') {
  const context = getAudioContext()
  if (!context) return
  const effectiveVolume = volume * readEffectsVolume()
  if (effectiveVolume <= 0) return

  try {
    const oscillator = context.createOscillator()
    const gain = context.createGain()
    oscillator.type = type
    oscillator.frequency.setValueAtTime(frequency, context.currentTime)
    gain.gain.setValueAtTime(0.0001, context.currentTime)
    gain.gain.exponentialRampToValueAtTime(effectiveVolume, context.currentTime + 0.012)
    gain.gain.exponentialRampToValueAtTime(0.0001, context.currentTime + duration)
    oscillator.connect(gain)
    gain.connect(context.destination)
    oscillator.start()
    oscillator.stop(context.currentTime + duration + 0.02)
    oscillator.onended = () => {
      oscillator.disconnect()
      gain.disconnect()
    }
  } catch {
    // Audio is an enhancement; unsupported or interrupted audio must not break gameplay.
  }
}

/** Quiet footstep cue with cooldown to avoid noisy continuous movement. */
export function playFootstep(now: number) {
  if (!Number.isFinite(now) || now - lastFootstepAt < FOOTSTEP_COOLDOWN_MS) return
  lastFootstepAt = now
  tone(cueIndex % 2 === 0 ? 105 : 125, 0.055, 0.018, 'triangle')
  cueIndex += 1
}

/** Short dialogue cue, throttled to prevent rapid repeated UI actions from spamming audio. */
export function playVoiceCue() {
  const now = typeof performance !== 'undefined' ? performance.now() : Date.now()
  if (now - lastVoiceCueAt < VOICE_CUE_COOLDOWN_MS) return
  lastVoiceCueAt = now
  tone(cueIndex % 2 === 0 ? 520 : 460, 0.045, 0.012, 'sine')
  cueIndex += 1
}

const ACHIEVEMENT_JINGLES = [
  '/audio/jingles/LevelUp1.wav',
  '/audio/jingles/LevelUp3.wav',
  '/audio/jingles/Success1.wav',
  '/audio/jingles/Success2.wav',
  '/audio/jingles/Success3.wav',
  '/audio/jingles/Success4.wav',
] as const

const GAME_OVER_JINGLES = [
  '/audio/jingles/GameOver.wav',
  '/audio/jingles/GameOver2.wav',
  '/audio/jingles/GameOver3.wav',
  '/audio/jingles/GameOver4.wav',
] as const

const preloadedEffectAudio = new Map<string, HTMLAudioElement>()
const EFFECT_PLAYBACK_START_TIMEOUT_MS = 2200
const CUTSCENE_PLAYBACK_START_TIMEOUT_MS = 4500

/** Plays one achievement or success cue after the scene has warmed the clips. */
function getOrCreateEffectAudio(source: string): HTMLAudioElement {
  const existing = preloadedEffectAudio.get(source)
  if (existing) return existing

  const audio = new Audio(source)
  audio.preload = 'auto'
  audio.volume = 0
  preloadedEffectAudio.set(source, audio)
  audio.addEventListener('error', () => {
    if (preloadedEffectAudio.get(source) === audio) preloadedEffectAudio.delete(source)
  }, { once: true })
  audio.load()
  return audio
}

/** Preloads the existing achievement pool during the village scene load. */
export function preloadAchievementJingles(): void {
  if (typeof Audio === 'undefined' || readEffectsVolume() <= 0) return
  for (const source of ACHIEVEMENT_JINGLES) getOrCreateEffectAudio(source)
}

let activeEffect: HTMLAudioElement | null = null
let releaseActiveEffectDuck: (() => void) | null = null
let removeActiveEffectListeners: (() => void) | null = null
let activeEffectStartCallback: (() => void) | null = null
let activeEffectStartTimeout: ReturnType<typeof setTimeout> | null = null
let preloadedCutsceneAudio: HTMLAudioElement | null = null
let activeCutsceneEffect: HTMLAudioElement | null = null
let releaseActiveCutsceneDuck: (() => void) | null = null
let removeActiveCutsceneListeners: (() => void) | null = null
let cutscenePlaybackId = 0
let activeCutscenePlaybackId: number | null = null

/**
 * Fetch the short story cue while the village scene loads, not when the gate
 * is already open. Reusing this element avoids a cold download/decode mid-reveal.
 */
export function preloadCutsceneJingle(): void {
  if (typeof Audio === 'undefined' || preloadedCutsceneAudio) return

  try {
    const audio = new Audio('/audio/jingles/LevelUp2.wav')
    audio.preload = 'auto'
    audio.volume = 0
    preloadedCutsceneAudio = audio
    audio.addEventListener('error', () => {
      if (preloadedCutsceneAudio === audio) preloadedCutsceneAudio = null
    }, { once: true })
    audio.load()
  } catch {
    preloadedCutsceneAudio = null
  }
}

function stopActiveEffect() {
  const audio = activeEffect
  const releaseMusicDuck = releaseActiveEffectDuck
  const removeListeners = removeActiveEffectListeners
  const pendingStart = activeEffectStartCallback

  activeEffect = null
  releaseActiveEffectDuck = null
  removeActiveEffectListeners = null
  activeEffectStartCallback = null
  if (activeEffectStartTimeout !== null) clearTimeout(activeEffectStartTimeout)
  activeEffectStartTimeout = null

  removeListeners?.()
  audio?.pause()
  if (audio) {
    try {
      audio.currentTime = 0
    } catch {
      // A stale media element should not block scene teardown.
    }
  }
  releaseMusicDuck?.()
  // If another sound replaces this cue, do not leave its reward reveal waiting.
  pendingStart?.()
}

function stopActiveCutsceneEffect() {
  cutscenePlaybackId += 1
  const audio = activeCutsceneEffect
  const releaseMusicDuck = releaseActiveCutsceneDuck
  const removeListeners = removeActiveCutsceneListeners
  activeCutsceneEffect = null
  activeCutscenePlaybackId = null
  releaseActiveCutsceneDuck = null
  removeActiveCutsceneListeners = null
  removeListeners?.()
  audio?.pause()
  if (audio) {
    try {
      audio.currentTime = 0
    } catch {
      // A stale media element should not block scene teardown.
    }
  }
  releaseMusicDuck?.()
}

function playRandomEffect(sources: readonly string[], onPlaybackStart?: () => void) {
  const continueWithoutAudio = () => onPlaybackStart?.()
  if (typeof Audio === 'undefined' || sources.length === 0) {
    continueWithoutAudio()
    return
  }

  const volume = readEffectsVolume()
  if (volume <= 0) {
    continueWithoutAudio()
    return
  }

  const index = Math.min(sources.length - 1, Math.floor(Math.random() * sources.length))
  const source = sources[index]
  if (!source) {
    continueWithoutAudio()
    return
  }

  const audio = getOrCreateEffectAudio(source)
  // Acquire the replacement mute lease before releasing the previous one,
  // so background music never flashes back between consecutive jingles.
  const releaseMusicDuck = acquireMusicDuck()
  stopActiveEffect()
  audio.volume = volume
  try {
    audio.currentTime = 0
  } catch {
    // A reused media element may not be seekable until its metadata is ready.
  }

  activeEffect = audio
  releaseActiveEffectDuck = releaseMusicDuck

  let released = false
  let notified = false
  let removeListeners: () => void = () => {}

  const notifyPlaybackStart = () => {
    if (notified) return
    notified = true
    if (activeEffect === audio && activeEffectStartCallback === notifyPlaybackStart) {
      activeEffectStartCallback = null
      if (activeEffectStartTimeout !== null) clearTimeout(activeEffectStartTimeout)
      activeEffectStartTimeout = null
    }
    onPlaybackStart?.()
  }

  const release = () => {
    if (released) return
    released = true
    removeListeners()
    if (activeEffect === audio) {
      activeEffect = null
      releaseActiveEffectDuck = null
      removeActiveEffectListeners = null
      if (activeEffectStartCallback === notifyPlaybackStart) activeEffectStartCallback = null
      if (activeEffectStartTimeout !== null) clearTimeout(activeEffectStartTimeout)
      activeEffectStartTimeout = null
    }
    releaseMusicDuck()
  }

  const onEnded = () => {
    notifyPlaybackStart()
    release()
  }
  const onError = () => {
    if (preloadedEffectAudio.get(source) === audio) preloadedEffectAudio.delete(source)
    release()
    notifyPlaybackStart()
  }

  audio.addEventListener('ended', onEnded, { once: true })
  audio.addEventListener('error', onError, { once: true })
  removeListeners = () => {
    audio.removeEventListener('ended', onEnded)
    audio.removeEventListener('error', onError)
  }
  removeActiveEffectListeners = removeListeners
  activeEffectStartCallback = notifyPlaybackStart
  activeEffectStartTimeout = setTimeout(() => {
    if (notified || released) return
    audio.pause()
    try {
      audio.currentTime = 0
    } catch {
      // If playback never starts, do not let a late cue play over the next screen.
    }
    release()
    notifyPlaybackStart()
  }, EFFECT_PLAYBACK_START_TIMEOUT_MS)

  try {
    const playback = audio.play()
    if (playback && typeof playback.then === 'function') {
      void playback.then(notifyPlaybackStart, () => {
        release()
        notifyPlaybackStart()
      })
    } else {
      notifyPlaybackStart()
    }
  } catch {
    release()
    notifyPlaybackStart()
  }
}

/** Plays one random Level Up or Success clip for a completed milestone. */
export function playAchievementJingle(onPlaybackStart?: () => void) {
  playRandomEffect(ACHIEVEMENT_JINGLES, onPlaybackStart)
}

/** Plays one random Game Over clip after the player exhausts all hearts. */
export function playGameOverJingle() {
  playRandomEffect(GAME_OVER_JINGLES)
}

/** Plays the Ninja Adventure success cue when the player receives blank scroll supplies. */
export function playScrollPickupCue(onPlaybackStart?: () => void) {
  playRandomEffect(['/audio/jingles/Success1.wav'], onPlaybackStart)
}

/**
 * Dedicated story/cutscene channel. LevelUp2 is never selected as a random
 * reward jingle and cannot be replaced by an ordinary achievement cue.
 */
export function playCutsceneJingle(onEventStart?: () => void) {
  stopActiveCutsceneEffect()
  const playbackId = cutscenePlaybackId
  let visualsStarted = false
  let released = false
  let releaseMusicDuck: (() => void) | null = null
  let startTimeout: ReturnType<typeof setTimeout> | null = null
  let removeListeners: () => void = () => {}

  const startVisuals = () => {
    if (visualsStarted || playbackId !== cutscenePlaybackId) return
    visualsStarted = true
    if (startTimeout !== null) clearTimeout(startTimeout)
    startTimeout = null
    onEventStart?.()
  }

  if (typeof Audio === 'undefined') {
    startVisuals()
    return
  }

  const volume = readEffectsVolume()
  if (volume <= 0) {
    startVisuals()
    return
  }

  preloadCutsceneJingle()
  const audio = preloadedCutsceneAudio ?? new Audio('/audio/jingles/LevelUp2.wav')
  try {
    audio.pause()
    audio.currentTime = 0
  } catch {
    // A stale media element should not block the reveal.
  }
  audio.volume = volume

  activeCutsceneEffect = audio
  activeCutscenePlaybackId = playbackId

  const release = () => {
    if (released) return
    released = true
    removeListeners()
    if (removeActiveCutsceneListeners === removeListeners) {
      removeActiveCutsceneListeners = null
    }
    if (activeCutsceneEffect === audio && activeCutscenePlaybackId === playbackId) {
      activeCutsceneEffect = null
      activeCutscenePlaybackId = null
      releaseActiveCutsceneDuck = null
    }
    releaseMusicDuck?.()
  }

  const onEnded = () => release()
  const onError = () => {
    if (preloadedCutsceneAudio === audio) preloadedCutsceneAudio = null
    release()
    startVisuals()
  }

  const onPlaybackStart = () => {
    if (released || playbackId !== cutscenePlaybackId) {
      audio.pause()
      return
    }
    // The play() promise resolves when playback has actually begun. Duck the
    // village music at that point so the cue and reveal start together.
    releaseMusicDuck = acquireMusicDuck()
    releaseActiveCutsceneDuck = releaseMusicDuck
    startVisuals()
  }

  removeListeners = () => {
    audio.removeEventListener('ended', onEnded)
    audio.removeEventListener('error', onError)
    if (startTimeout !== null) clearTimeout(startTimeout)
    startTimeout = null
  }
  removeActiveCutsceneListeners = removeListeners

  audio.addEventListener('ended', onEnded, { once: true })
  audio.addEventListener('error', onError, { once: true })

  // Try playback even while the preloaded file is still becoming ready.
  // The visual reveal waits for playback, but cannot be blocked indefinitely.
  startTimeout = setTimeout(() => {
    if (visualsStarted || released) return
    audio.pause()
    try {
      audio.currentTime = 0
    } catch {
      // A late-loading cue must not play over a later scene.
    }
    release()
    startVisuals()
  }, CUTSCENE_PLAYBACK_START_TIMEOUT_MS)

  try {
    const playback = audio.play()
    if (playback && typeof playback.then === 'function') {
      void playback.then(onPlaybackStart, () => {
        release()
        startVisuals()
      })
    } else {
      onPlaybackStart()
    }
  } catch {
    release()
    startVisuals()
  }
}

/** Short synthesized UI confirmation; it does not replace another jingle. */
export function playUiConfirm() {
  tone(740, 0.065, 0.025, 'sine')
}

/** Stops the reward and cutscene channels during scene teardown. */
export function stopSoundEffects() {
  stopActiveEffect()
  stopActiveCutsceneEffect()
}
