import { useEffect, useRef, useState } from 'react'
import './homeScreen.css'
import { markPerformance } from '../game/performance/performanceDiagnostics'
import { SettingsScreen } from './SettingsScreen'
import { StatsPanel } from './StatsPanel'
import { AdminPanel } from '../game/account/AdminPanel'
import type { Settings } from './SettingsScreen'
import { QuestManager } from '../game/quests/QuestManager'
import homeReferenceUrl from '../../docs/screenshots/home-screen.webp'
import {
  muteHomeMusic,
  preloadCutsceneMusic,
  setMusicVolume,
  startHomeMusic,
  stopAllMusic,
  unmuteHomeMusic,
} from '../audio/music'
import { readAudioSettings, SETTINGS_KEY } from '../audio/settingsDefaults'
import { preloadOpeningMangaAssets } from '../game/story/openingMangaManifest'

export type HomeScreenProps = {
  isAdmin?: boolean
  guestMode?: boolean
  isAuthenticated?: boolean
  displayName?: string
  newAdventureError?: string
  onRequestLogin?: () => void
  onStartGame: () => boolean
  onContinueGame: () => void
}

export function HomeScreen({
  isAdmin = false,
  guestMode = false,
  isAuthenticated = false,
  displayName = 'Hero',
  newAdventureError = '',
  onRequestLogin,
  onStartGame,
  onContinueGame,
}: HomeScreenProps) {
  const hasSavedProgress = QuestManager.getSave() !== null
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [profileOpen, setProfileOpen] = useState(false)
  const [adminOpen, setAdminOpen] = useState(false)
  const [settings, setSettings] = useState<Settings>(() => readAudioSettings())
  const [soundOn, setSoundOn] = useState(true)
  const [isLaunching, setIsLaunching] = useState(false)
  const launchingRef = useRef(false)

  useEffect(() => {
    markPerformance('home-rendered')
    // Start home music by default. If autoplay is blocked, music.ts retries
    // when the player first interacts with the page.
    unmuteHomeMusic()

    // Begin warming the game assets and the heavy Phaser scene after the menu
    // has painted. requestIdleCallback keeps this work off the critical render
    // path; importing the scene ahead of a click lets GameWorld reuse the
    // already-fetched module instead of making the player wait for its chunk.
    type IdleWindow = Window & {
      requestIdleCallback?: (callback: () => void, options?: { timeout: number }) => number
      cancelIdleCallback?: (id: number) => void
    }
    const idleWindow = window as IdleWindow
    let idleHandle: number | undefined
    let fallbackTimer: number | undefined
    const prefetchMainScene = () => {
      preloadOpeningMangaAssets()
      preloadCutsceneMusic()
      void import('../game/scenes/MainScene').catch((error: unknown) => {
        console.warn('[DSA Quest] Background game-module prefetch skipped; it will load on demand.', error)
      })
    }

    if (idleWindow.requestIdleCallback) {
      idleHandle = idleWindow.requestIdleCallback(prefetchMainScene, { timeout: 1400 })
    } else {
      fallbackTimer = window.setTimeout(prefetchMainScene, 900)
    }

    void Promise.all([
      import('../game/preloadGameAssets')
        .then(({ preloadGameAssets }) => preloadGameAssets()),
      import('../game/map/villageTilesetCache')
        .then(({ warmVillageTileExtrusionCache }) => warmVillageTileExtrusionCache()),
    ]).catch((error: unknown) => {
      console.warn('[DSA Quest] Background asset prewarm skipped; game launch will retry preparation.', error)
    })

    return () => {
      if (idleHandle !== undefined) idleWindow.cancelIdleCallback?.(idleHandle)
      if (fallbackTimer !== undefined) window.clearTimeout(fallbackTimer)
    }
  }, [])

  const updateSetting = (key: keyof Settings, value: number) => {
    const next = { ...settings, [key]: value }
    setSettings(next)
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(next))
    setMusicVolume()
  }

  const handleSoundToggle = () => {
    if (soundOn) {
      muteHomeMusic()
      setSoundOn(false)
    } else {
      unmuteHomeMusic()
      startHomeMusic()
      setSoundOn(true)
    }
  }

  const startNewAdventure = () => {
    if (launchingRef.current) return
    markPerformance('game-start-requested')
    launchingRef.current = true
    setIsLaunching(true)
    if (!onStartGame()) {
      launchingRef.current = false
      setIsLaunching(false)
      return
    }
    stopAllMusic()
  }

  const continueAdventure = () => {
    if (launchingRef.current) return
    markPerformance('game-start-requested')
    launchingRef.current = true
    setIsLaunching(true)
    stopAllMusic()
    onContinueGame()
  }

  if (settingsOpen) {
    return (
      <main className="home-screen village-home settings-home">
        <div className="home-artwork-frame">
          <div className="village-art" style={{ backgroundImage: `url("${homeReferenceUrl}")` }} aria-hidden="true" />
          <SettingsScreen
            settings={settings}
            onSettingChange={updateSetting}
            onCloseSettings={() => setSettingsOpen(false)}
          />
        </div>
      </main>
    )
  }

  return (
    <main className="home-screen village-home">
      <div className="home-artwork-frame">
        <div className="village-art" style={{ backgroundImage: `url("${homeReferenceUrl}")` }} aria-hidden="true" />
        <div className="home-welcome-chip" aria-live="polite">{hasSavedProgress ? `WELCOME BACK, ${displayName.toUpperCase()}` : "YOUR ADVENTURE STARTS HERE"}</div>
        <div className="hero-patrol" aria-hidden="true" data-adventurer={displayName}>
          <div className="hero-sprite facing-right" />
          <div className="hero-shadow" />
        </div>

        <section className="menu-card stone-menu-wrapper stone-slab-click-overlay stone-menu-interactive-overlay" aria-label="Main menu">
          <button
            type="button"
            className="menu-button primary play-button button-play"
            onClick={hasSavedProgress ? continueAdventure : startNewAdventure}
            onPointerDown={(event) => {
              event.preventDefault()
              hasSavedProgress ? continueAdventure() : startNewAdventure()
            }}
          >
            <span className="menu-button-icon" aria-hidden="true">{hasSavedProgress ? '↻' : '▶'}</span><span>{hasSavedProgress ? 'CONTINUE' : 'START QUEST'}</span><b aria-hidden="true">›</b>
          </button>
          <button
            type="button"
            className="menu-button secondary button-continue"
            disabled={!hasSavedProgress}
            aria-label={hasSavedProgress ? 'Start a new adventure' : 'Continue unavailable: no saved progress yet'}
            onClick={startNewAdventure}
            onPointerDown={(event) => {
              event.preventDefault()
              startNewAdventure()
            }}
          >
            <span className="menu-button-icon" aria-hidden="true">{hasSavedProgress ? '＋' : '↻'}</span><span className="menu-button-copy"><span>{hasSavedProgress ? 'NEW ADVENTURE' : 'CONTINUE'}</span><small>{hasSavedProgress ? 'START OVER FROM THE BEGINNING' : 'NO SAVE YET'}</small></span><b aria-hidden="true">›</b>
          </button>
          <button
            type="button"
            className="menu-button settings-button button-settings"
            onClick={() => setSettingsOpen(true)}
          >
            <span className="menu-button-icon" aria-hidden="true">⚙</span><span>SETTINGS</span><b aria-hidden="true">›</b>
          </button>
        </section>

        {newAdventureError && <p className="new-adventure-error" role="alert">{newAdventureError}</p>}

        {isLaunching && (
          <div className="launch-loading" role="status" aria-live="polite">
            <span className="launch-loading-spinner" aria-hidden="true" />
            <span className="launch-loading-text">LOADING DSA QUEST…</span>
            <small className="launch-loading-hint">Preparing the village, its paths and its people.</small>
          </div>
        )}

        {isAdmin && (
          <button type="button" className="home-admin-button" onClick={() => setAdminOpen(true)}>
            ADMIN TOOLS
          </button>
        )}
      </div>

      <div className="home-account-actions" aria-label="Account controls">
        {!isAuthenticated && <button type="button" className="home-login-button" onClick={onRequestLogin}>
          <span aria-hidden="true">♙</span> LOGIN / SIGN-UP
        </button>}
        <button type="button" className="home-stats-button" onClick={() => setProfileOpen(true)} aria-label="Open player profile and stats">
          <span className="home-stats-icon" aria-hidden="true">★</span>
          <span className="home-stats-label">PROFILE</span>
        </button>
      </div>

      <button type="button" className={`sound-toggle ${soundOn ? 'is-on' : 'is-off'}`} onClick={handleSoundToggle} aria-label={soundOn ? 'Mute home music' : 'Unmute home music'}>
        <span aria-hidden="true">{soundOn ? '♪' : '×'}</span> {soundOn ? 'SOUND ON' : 'SOUND OFF'}
      </button>


      {profileOpen && <StatsPanel isAdmin={isAdmin} guestMode={guestMode} isAuthenticated={isAuthenticated} displayName={displayName} onRequestLogin={onRequestLogin} onClose={() => setProfileOpen(false)} />}
      {adminOpen && isAdmin && <AdminPanel onClose={() => setAdminOpen(false)} />}

      <footer>© DSA QUEST  •  A PIXEL ADVENTURE IN ALGORITHMS</footer>
    </main>
  )
}
