import { useCallback, useEffect, useRef, useState } from 'react'
import type { CSSProperties } from 'react'
import type { OpeningMangaPanel as OpeningMangaPanelData, OpeningMangaStory, OpeningStoryOutcome } from './openingMangaManifest'
import { OPENING_MANGA_STORY } from './openingMangaManifest'
import { startCutsceneMusic } from '../../audio/music'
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

function optimizedImageSrc(src: string) {
  return src.endsWith('.jpg') ? src.replace(/\.jpg$/i, '.webp') : src
}

function preloadPanels(panels: readonly OpeningMangaPanelData[]) {
  return panels.map((panel) => {
    const image = new Image()
    image.decoding = 'async'
    image.src = optimizedImageSrc(panel.src)
    return image
  })
}

function MangaPageImage({
  panel,
  pageNumber,
  usePlaceholder,
  sceneTone,
  frameRef,
  onArtworkReady,
  onFrameScroll,
}: {
  panel: OpeningMangaPanelData
  pageNumber: number
  usePlaceholder: boolean
  sceneTone: Scene['tone']
  frameRef?: (element: HTMLElement | null) => void
  onArtworkReady?: () => void
  onFrameScroll?: () => void
}) {
  const [imageFailed, setImageFailed] = useState(false)
  const [imageLoaded, setImageLoaded] = useState(false)
  const hasCopy = Boolean(panel.narration || panel.dialogue || panel.caption)

  return (
    <figure ref={frameRef} onScroll={onFrameScroll} className={'opening-manga-frame opening-manga-panel tone-' + sceneTone} data-page-id={panel.id} data-page-number={pageNumber}>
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
        <picture className="opening-manga-art-picture">
          {panel.src.endsWith('.jpg') && <source type="image/webp" srcSet={optimizedImageSrc(panel.src)} />}
          <img
            className="opening-manga-art"
            src={panel.src}
            alt={panel.caption || 'Kramgram manga page ' + pageNumber}
            decoding="async"
            loading="eager"
            onLoad={() => { setImageLoaded(true); onArtworkReady?.() }}
            onError={() => { setImageFailed(true); onArtworkReady?.() }}
          />
        </picture>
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
  const [pageRead, setPageRead] = useState(true)
  const exitingRef = useRef(false)
  const exitPendingRef = useRef(false)
  const previousSceneRef = useRef('')
  const pageFrameRef = useRef<HTMLElement | null>(null)
  const page = story.pages[pageIndex]
  const currentScene = sceneForPage(pageIndex)
  const isFirstPage = pageIndex === 0
  const isLastPage = story.pages.length > 0 && pageIndex === story.pages.length - 1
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

  const syncPageRead = useCallback(() => {
    const frame = pageFrameRef.current
    if (!frame) return
    const hasScrollablePage = frame.scrollHeight > frame.clientHeight + 8
    const reachedBottom = frame.scrollTop + frame.clientHeight >= frame.scrollHeight - 12
    setPageRead(!hasScrollablePage || reachedBottom)
  }, [])

  useEffect(() => {
    startCutsceneMusic()
    preloadCutsceneJingle()
    // Keep initial loading light: fetch the current shot and only the next two
    // pages up front. Further pages are warmed as the player advances.
    const preloaders = preloadPanels(story.pages.slice(0, 3).flatMap((storyPage) => storyPage.panels))
    const previousOverflow = document.body.style.overflow
    const previousDocumentOverflow = document.documentElement.style.overflow
    document.body.style.overflow = 'hidden'
    document.documentElement.style.overflow = 'hidden'
    return () => {
      preloaders.forEach((image) => { image.onload = null; image.onerror = null })
      document.body.style.overflow = previousOverflow
      document.documentElement.style.overflow = previousDocumentOverflow
    }
  }, [story])

  useEffect(() => {
    const nextPages = story.pages.slice(pageIndex + 1, pageIndex + 3)
    const preloaders = preloadPanels(nextPages.flatMap((storyPage) => storyPage.panels))
    return () => {
      preloaders.forEach((image) => { image.onload = null; image.onerror = null })
    }
  }, [pageIndex, story])

  useEffect(() => {
    const frame = pageFrameRef.current
    if (frame) frame.scrollTop = 0
    const measure = window.requestAnimationFrame(syncPageRead)
    return () => window.cancelAnimationFrame(measure)
  }, [pageIndex, syncPageRead, usePlaceholders])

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

  return (
    <main
      className={'opening-manga cinematic-stage tone-' + currentScene.tone + (sceneIntro ? ' is-scene-intro' : '') + (!isPlaying ? ' is-paused is-camera-paused' : '')}
      aria-labelledby="opening-manga-title"
      style={sceneStyle}
    >
      <div className="opening-manga-backdrop" aria-hidden="true" />
      <div className="opening-manga-letterbox opening-manga-letterbox-top" aria-hidden="true" />
      <div className="opening-manga-letterbox opening-manga-letterbox-bottom" aria-hidden="true" />

      <header className="opening-manga-header">
        <h1 id="opening-manga-title" className="opening-manga-sr-only">{story.title}</h1>
        <div className="opening-manga-header-actions">
          <button type="button" className="opening-manga-skip" aria-label="Skip Story" onClick={() => finish('skipped')}>
            Skip <kbd>ESC</kbd>
          </button>
        </div>
      </header>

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
                frameRef={index === 0 ? (element) => { pageFrameRef.current = element } : undefined}
                onArtworkReady={index === 0 ? syncPageRead : undefined}
                onFrameScroll={index === 0 ? syncPageRead : undefined}
              />
            ))
          : <p className="opening-manga-empty">No story pages are configured yet.</p>}
      </section>

      {errorMessage && <p className="opening-manga-error" role="alert">{errorMessage}</p>}

      <footer className="opening-manga-footer">
        <div className="opening-manga-controls">
          <span className="opening-manga-sr-only">Opening scene</span>
          <div className="opening-manga-navigation">
            <button type="button" className="opening-manga-motion opening-manga-sr-only" onClick={() => setIsPlaying((playing) => !playing)} aria-label={isPlaying ? 'Pause camera motion' : 'Resume camera motion'} aria-pressed={!isPlaying}>
              {isPlaying ? 'Pause motion' : 'Resume motion'}
            </button>
            <button type="button" onClick={() => moveToPage(pageIndex - 1)} disabled={isFirstPage || story.pages.length === 0} aria-label="Previous page">‹ Previous</button>
            <button type="button" className="opening-manga-next" onClick={advance} disabled={story.pages.length === 0 || !pageRead} hidden={!pageRead} aria-label={isLastPage ? 'Next page and enter village' : 'Next page'}>
              {isLastPage ? 'Enter village' : 'Next page'}
            </button>
          </div>
        </div>
        <p className="opening-manga-page-count opening-manga-sr-only" aria-live="polite">Page {page ? pageIndex + 1 : 0} / {story.pages.length}</p>
      </footer>
    </main>
  )
}
