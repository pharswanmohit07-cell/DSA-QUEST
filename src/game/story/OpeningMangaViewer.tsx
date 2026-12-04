import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { CSSProperties } from 'react'
import type { OpeningMangaPanel as OpeningMangaPanelData, OpeningMangaStory, OpeningStoryOutcome } from './openingMangaManifest'
import { OPENING_MANGA_STORY } from './openingMangaManifest'
import { startHomeMusic } from '../../audio/music'
import { playCutsceneJingle, preloadCutsceneJingle } from '../../audio/soundEffects'
import leafParticleUrl from '../../assets/effects/Leaf.png'
import sparkParticleUrl from '../../assets/effects/Spark.png'
import './openingMangaViewer.css'

type OpeningMangaViewerProps = {
  usePlaceholders: boolean
  errorMessage?: string
  onExitStory: (outcome: OpeningStoryOutcome) => boolean
  story?: OpeningMangaStory
}

type Scene = {
  id: string
  eyebrow: string
  title: string
  range: [number, number]
  tone: 'dawn' | 'festival' | 'rupture' | 'lore' | 'awakening'
}

const SCENES: readonly Scene[] = [
  { id: 'village', eyebrow: 'PROLOGUE', title: 'The Village of Knowledge', range: [0, 3], tone: 'dawn' },
  { id: 'festival', eyebrow: 'CHAPTER I', title: 'A Festival Under Strange Skies', range: [4, 6], tone: 'festival' },
  { id: 'lore', eyebrow: 'CHAPTER II', title: 'The Elder and the Shards', range: [7, 10], tone: 'lore' },
  { id: 'awakening', eyebrow: 'CHAPTER III', title: 'When Power Answers', range: [11, 16], tone: 'awakening' },
  { id: 'quest', eyebrow: 'EPILOGUE', title: 'Your Turn Begins', range: [17, 20], tone: 'rupture' },
]

function sceneForPage(index: number) {
  return SCENES.find((scene) => index >= scene.range[0] && index <= scene.range[1]) ?? SCENES[0]
}

function MangaPageImage({
  panel,
  pageNumber,
  usePlaceholder,
  sceneTone,
}: {
  panel: OpeningMangaPanelData
  pageNumber: number
  usePlaceholder: boolean
  sceneTone: Scene['tone']
}) {
  const [imageFailed, setImageFailed] = useState(false)
  const [imageLoaded, setImageLoaded] = useState(false)
  const hasCopy = Boolean(panel.narration || panel.dialogue || panel.caption)

  return (
    <figure className={'opening-manga-frame opening-manga-panel tone-' + sceneTone} data-page-id={panel.id} data-page-number={pageNumber}>
      {usePlaceholder || imageFailed ? (
        <div
          className={'opening-manga-art-fallback' + (usePlaceholder ? ' is-development-placeholder' : '')}
          role="img"
          aria-label={usePlaceholder ? 'Development placeholder for page ' + pageNumber : 'Artwork unavailable for page ' + pageNumber}
        >
          <span className="opening-manga-panel-number">{String(pageNumber).padStart(2, '0')}</span>
          <span>{usePlaceholder ? 'Development placeholder — not final artwork' : 'Artwork unavailable'}</span>
        </div>
      ) : (
        <img
          className="opening-manga-art"
          src={panel.src}
          alt={panel.caption || 'Kramgram manga page ' + pageNumber}
          onLoad={() => setImageLoaded(true)}
          onError={() => setImageFailed(true)}
        />
      )}
      {!usePlaceholder && !imageFailed && !imageLoaded && <div className="opening-manga-loading" role="status">Loading scene…</div>}
      {hasCopy && (
        <figcaption className="opening-manga-copy">
          {panel.narration && <p>{panel.narration}</p>}
          {panel.dialogue && <p>{panel.dialogue.speaker ? panel.dialogue.speaker + ': ' : ''}{panel.dialogue.text}</p>}
          {panel.caption && <p>{panel.caption}</p>}
        </figcaption>
      )}
    </figure>
  )
}

export function OpeningMangaViewer({
  usePlaceholders,
  errorMessage,
  onExitStory,
  story = OPENING_MANGA_STORY,
}: OpeningMangaViewerProps) {
  const [pageIndex, setPageIndex] = useState(0)
  const [isPlaying, setIsPlaying] = useState(true)
  const [sceneIntro, setSceneIntro] = useState(true)
  const exitingRef = useRef(false)
  const exitPendingRef = useRef(false)
  const previousSceneRef = useRef('')
  const page = story.pages[pageIndex]
  const currentScene = sceneForPage(pageIndex)
  const isFirstPage = pageIndex === 0
  const isLastPage = story.pages.length > 0 && pageIndex === story.pages.length - 1
  const progress = story.pages.length > 0 ? ((pageIndex + 1) / story.pages.length) * 100 : 0
  const panelOffset = story.pages.slice(0, pageIndex).reduce((total, previousPage) => total + previousPage.panels.length, 0)
  const sceneStyle: CSSProperties = {
    '--opening-manga-leaf': `url("${leafParticleUrl}")`,
    '--opening-manga-spark': `url("${sparkParticleUrl}")`,
  } as CSSProperties

  const finish = useCallback((outcome: OpeningStoryOutcome) => {
    if (exitingRef.current || exitPendingRef.current) return
    exitPendingRef.current = true
    const exited = onExitStory(outcome)
    exitPendingRef.current = false
    if (exited) exitingRef.current = true
  }, [onExitStory])

  const advance = useCallback(() => {
    if (isLastPage) finish('completed')
    else if (story.pages.length > 0) setPageIndex((index) => Math.min(story.pages.length - 1, index + 1))
  }, [finish, isLastPage, story.pages.length])

  const moveToPage = useCallback((nextIndex: number) => {
    setPageIndex(Math.max(0, Math.min(story.pages.length - 1, nextIndex)))
    setIsPlaying(false)
  }, [story.pages.length])

  useEffect(() => {
    startHomeMusic()
    preloadCutsceneJingle()
  }, [])

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'ArrowLeft') {
        event.preventDefault()
        moveToPage(pageIndex - 1)
      } else if (event.key === 'ArrowRight' || event.key === 'Enter') {
        event.preventDefault()
        advance()
      } else if (event.key === ' ' || event.key.toLowerCase() === 'p') {
        event.preventDefault()
        setIsPlaying((playing) => !playing)
      } else if (event.key === 'Escape') {
        event.preventDefault()
        finish('skipped')
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [advance, finish, moveToPage, pageIndex])

  useEffect(() => {
    const sceneChanged = previousSceneRef.current !== currentScene.id
    previousSceneRef.current = currentScene.id
    setSceneIntro(sceneChanged)
    if (sceneChanged && pageIndex > 0) playCutsceneJingle()
    const introTimer = window.setTimeout(() => setSceneIntro(false), 1200)
    return () => window.clearTimeout(introTimer)
  }, [currentScene.id, pageIndex])

  useEffect(() => {
    if (!isPlaying || isLastPage || story.pages.length === 0) return
    const timer = window.setTimeout(advance, 7000)
    return () => window.clearTimeout(timer)
  }, [advance, isLastPage, isPlaying, pageIndex, story.pages.length])

  const sceneMarkers = useMemo(() => SCENES.map((scene) => ({ ...scene, active: scene.id === currentScene.id })), [currentScene.id])

  return (
    <main
      className={'opening-manga cinematic-stage tone-' + currentScene.tone + (sceneIntro ? ' is-scene-intro' : '') + (!isPlaying ? ' is-paused is-camera-paused' : '')}
      aria-labelledby="opening-manga-title"
      style={sceneStyle}
    >
      <div className="opening-manga-backdrop" aria-hidden="true" />
      <div className="opening-manga-atmosphere" aria-hidden="true">
        <span className="opening-manga-particle particle-one" />
        <span className="opening-manga-particle particle-two" />
        <span className="opening-manga-particle particle-three" />
      </div>
      <div className="opening-manga-letterbox opening-manga-letterbox-top" aria-hidden="true" />
      <div className="opening-manga-letterbox opening-manga-letterbox-bottom" aria-hidden="true" />

      <header className="opening-manga-header">
        <div className="opening-manga-brand">
          <span className="opening-manga-seal" aria-hidden="true">✦</span>
          <div className="opening-manga-brand-copy">
            <p className="opening-manga-kicker">THE KRAMGRAM CHRONICLES</p>
            <h1 id="opening-manga-title">{story.title}</h1>
          </div>
        </div>
        <div className="opening-manga-header-actions">
          <span className="opening-manga-chapter">{currentScene.eyebrow}</span>
          <button type="button" className="opening-manga-skip" aria-label="Skip Story" onClick={() => finish('skipped')}>
            Skip Story <kbd>ESC</kbd>
          </button>
        </div>
      </header>

      <aside className="opening-manga-scene-rail" aria-label="Story chapters">
        {sceneMarkers.map((scene) => (
          <button key={scene.id} type="button" className={scene.active ? 'is-active' : ''} onClick={() => moveToPage(scene.range[0])}>
            <span className="scene-rail-dot" aria-hidden="true" />
            <span>{scene.eyebrow}</span>
          </button>
        ))}
      </aside>

      <section className="opening-manga-scene-copy" aria-live="polite">
        <span className="opening-manga-scene-eyebrow">{currentScene.eyebrow}</span>
        <h2>{currentScene.title}</h2>
        <p>Scene {String(pageIndex + 1).padStart(2, '0')} <span aria-hidden="true">·</span> {isPlaying ? 'Playing' : 'Paused'}</p>
      </section>

      <section
        className="opening-manga-page opening-manga-stage"
        aria-label={'Page ' + (pageIndex + 1) + ' of ' + story.pages.length}
        aria-live="polite"
      >
        {page
          ? page.panels.map((panel, index) => (
              <MangaPageImage
                key={panel.id}
                panel={panel}
                pageNumber={panelOffset + index + 1}
                usePlaceholder={usePlaceholders}
                sceneTone={currentScene.tone}
              />
            ))
          : <p className="opening-manga-empty">No story pages are configured yet.</p>}
      </section>

      {sceneIntro && <div className="opening-manga-scene-card" aria-hidden="true"><span>{currentScene.eyebrow}</span><strong>{currentScene.title}</strong></div>}
      {errorMessage && <p className="opening-manga-error" role="alert">{errorMessage}</p>}

      <footer className="opening-manga-footer">
        <div className="opening-manga-progress-track" role="progressbar" aria-label="Opening story progress" aria-valuemin={0} aria-valuemax={story.pages.length} aria-valuenow={page ? pageIndex + 1 : 0}>
          <span className="opening-manga-progress-fill" style={{ width: progress + '%' }} />
        </div>
        <div className="opening-manga-controls">
          <div className="opening-manga-progress-copy">
            <span className="opening-manga-page-number">{String(page ? pageIndex + 1 : 0).padStart(2, '0')}</span>
            <span className="opening-manga-page-total">/ {String(story.pages.length).padStart(2, '0')}</span>
            <span className="opening-manga-progress-label">KRAMGRAM OPENING</span>
          </div>
          <div className="opening-manga-navigation">
            <button type="button" className="opening-manga-motion" onClick={() => setIsPlaying((playing) => !playing)} aria-label={isPlaying ? 'Pause camera motion' : 'Resume camera motion'} aria-pressed={!isPlaying}>
              {isPlaying ? 'Pause motion' : 'Resume motion'}
            </button>
            <button type="button" onClick={() => moveToPage(pageIndex - 1)} disabled={isFirstPage || story.pages.length === 0} aria-label="Previous page">‹ Previous</button>
            <button type="button" className="opening-manga-next" onClick={advance} disabled={story.pages.length === 0} aria-label={isLastPage ? 'Next page and enter village' : 'Next page'}>
              {isLastPage ? 'Enter village' : 'Next page'}
            </button>
          </div>
        </div>
        <p className="opening-manga-page-count" aria-live="polite">Page {page ? pageIndex + 1 : 0} / {story.pages.length}</p>
      </footer>
    </main>
  )
}
