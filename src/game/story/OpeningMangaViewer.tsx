import { useCallback, useEffect, useRef, useState } from 'react'
import type { CSSProperties } from 'react'
import type {
  OpeningMangaPanel as OpeningMangaPanelData,
  OpeningMangaStory,
  OpeningStoryOutcome,
} from './openingMangaManifest'
import { OPENING_MANGA_STORY } from './openingMangaManifest'
import './openingMangaViewer.css'

type OpeningMangaViewerProps = {
  usePlaceholders: boolean
  errorMessage?: string
  onExitStory: (outcome: OpeningStoryOutcome) => boolean
  story?: OpeningMangaStory
}

type CameraMode = 'pan' | 'center'

function MangaPageImage({
  panel,
  pageNumber,
  usePlaceholder,
  cameraMode,
}: {
  panel: OpeningMangaPanelData
  pageNumber: number
  usePlaceholder: boolean
  cameraMode: CameraMode
}) {
  const [imageFailed, setImageFailed] = useState(false)
  const [imageLoaded, setImageLoaded] = useState(false)
  const copy = panel.narration || panel.dialogue || panel.caption
    ? (
      <figcaption className="opening-manga-copy">
        {panel.narration && <p><span>Narration</span>{panel.narration}</p>}
        {panel.dialogue && (
          <p>
            <span>Dialogue{panel.dialogue.speaker ? ' — ' + panel.dialogue.speaker : ''}</span>
            {panel.dialogue.text}
          </p>
        )}
        {panel.caption && <p className="opening-manga-caption"><span>Caption</span>{panel.caption}</p>}
      </figcaption>
    )
    : null

  return (
    <figure
      className={'opening-manga-panel' + (cameraMode === 'center' ? ' is-center-camera' : '')}
      data-page-id={panel.id}
      data-page-number={pageNumber}
      data-camera-mode={cameraMode}
    >
      {usePlaceholder || imageFailed ? (
        <div
          className={'opening-manga-art-fallback' + (usePlaceholder ? ' is-development-placeholder' : '')}
          role="img"
          aria-label={usePlaceholder
            ? 'Development placeholder for page ' + pageNumber
            : 'Artwork unavailable for page ' + pageNumber}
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
      {!usePlaceholder && !imageFailed && !imageLoaded && (
        <div className="opening-manga-loading" role="status">Preparing the scene…</div>
      )}
      {copy}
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
  const [cameraPaused, setCameraPaused] = useState(false)
  const exitingRef = useRef(false)
  const exitPendingRef = useRef(false)
  const isFirstPage = pageIndex === 0
  const isLastPage = story.pages.length > 0 && pageIndex === story.pages.length - 1

  const finish = useCallback((outcome: OpeningStoryOutcome) => {
    if (exitingRef.current || exitPendingRef.current) return
    exitPendingRef.current = true
    const exited = onExitStory(outcome)
    exitPendingRef.current = false
    if (exited) exitingRef.current = true
  }, [onExitStory])

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'ArrowLeft' && !isFirstPage) {
        event.preventDefault()
        setPageIndex((index) => Math.max(0, index - 1))
      } else if (event.key === 'ArrowRight' && story.pages.length > 0 && !isLastPage) {
        event.preventDefault()
        setPageIndex((index) => Math.min(story.pages.length - 1, index + 1))
      } else if (event.key === 'Escape') {
        event.preventDefault()
        finish('skipped')
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [finish, isFirstPage, isLastPage, story.pages.length])

  const page = story.pages[pageIndex]
  const panelOffset = story.pages.slice(0, pageIndex)
    .reduce((total, previousPage) => total + previousPage.panels.length, 0)
  const progress = story.pages.length > 0 ? ((pageIndex + 1) / story.pages.length) * 100 : 0
  const cameraMode: CameraMode = page?.id === 'page-09' || page?.id === 'page-11' ? 'center' : 'pan'
  const isMultiPanelPage = Boolean(page && page.panels.length > 1)
  const sceneStyle: CSSProperties = page?.panels[0]?.src
    ? ({ '--opening-manga-scene': 'url("' + page.panels[0].src + '")' } as CSSProperties)
    : {}

  return (
    <main
      className={'opening-manga' + (cameraPaused ? ' is-camera-paused' : '')}
      aria-labelledby="opening-manga-title"
      style={sceneStyle}
    >
      <div className="opening-manga-backdrop" aria-hidden="true" />
      <div className="opening-manga-atmosphere" aria-hidden="true" />

      <section
        className={'opening-manga-page opening-manga-stage' + (isMultiPanelPage ? ' is-multi-panel' : '')}
        aria-label={'Page ' + (page ? pageIndex + 1 : 0) + ' of ' + story.pages.length}
        aria-live="polite"
      >
        {page
          ? page.panels.map((panel, index) => (
              <MangaPageImage
                key={panel.id}
                panel={panel}
                pageNumber={panelOffset + index + 1}
                usePlaceholder={usePlaceholders}
                cameraMode={cameraMode}
              />
            ))
          : <p className="opening-manga-empty">No story pages are configured yet.</p>}
      </section>

      <header className="opening-manga-header">
        <div className="opening-manga-brand">
          <span className="opening-manga-seal" aria-hidden="true">✦</span>
          <div className="opening-manga-brand-copy">
            <p className="opening-manga-kicker">THE KRAMGRAM CHRONICLES</p>
            <h1 id="opening-manga-title">{story.title}</h1>
          </div>
        </div>
        <div className="opening-manga-header-actions">
          <span className="opening-manga-chapter">
            {pageIndex === 0 ? 'PROLOGUE' : 'CHAPTER ' + String(pageIndex).padStart(2, '0')}
          </span>
          <button
            type="button"
            className="opening-manga-skip"
            aria-label="Skip Story"
            onClick={() => finish('skipped')}
          >
            Skip Story <kbd>ESC</kbd>
          </button>
        </div>
      </header>

      {errorMessage && <p className="opening-manga-error" role="alert">{errorMessage}</p>}

      <footer className="opening-manga-footer">
        <div
          className="opening-manga-progress-track"
          role="progressbar"
          aria-label="Opening story progress"
          aria-valuemin={0}
          aria-valuemax={story.pages.length}
          aria-valuenow={page ? pageIndex + 1 : 0}
        >
          <span className="opening-manga-progress-fill" style={{ width: progress + '%' }} />
        </div>
        <div className="opening-manga-controls">
          <div className="opening-manga-progress-copy">
            <span className="opening-manga-page-number">{String(page ? pageIndex + 1 : 0).padStart(2, '0')}</span>
            <span className="opening-manga-page-total">/ {String(story.pages.length).padStart(2, '0')}</span>
            <span className="opening-manga-progress-label">THE OPENING STORY</span>
          </div>
          <div className="opening-manga-navigation">
            <button
              type="button"
              className="opening-manga-motion"
              onClick={() => setCameraPaused((paused) => !paused)}
              aria-label={cameraPaused ? 'Resume camera motion' : 'Pause camera motion'}
              aria-pressed={cameraPaused}
            >
              {cameraPaused ? 'Resume motion' : 'Pause motion'}
            </button>
            <button
              type="button"
              onClick={() => setPageIndex((index) => Math.max(0, index - 1))}
              disabled={isFirstPage || story.pages.length === 0}
              aria-label="Previous page"
            >
              <span aria-hidden="true">←</span> Previous
            </button>
            <button
              type="button"
              className="opening-manga-next"
              onClick={() => {
                if (isLastPage) finish('completed')
                else if (story.pages.length > 0) setPageIndex((index) => Math.min(story.pages.length - 1, index + 1))
              }}
              disabled={story.pages.length === 0}
              aria-label={isLastPage ? 'Next page and enter village' : 'Next page'}
            >
              {isLastPage ? 'Enter village' : 'Next page'} <span aria-hidden="true">→</span>
            </button>
          </div>
        </div>
        <p className="opening-manga-page-count" aria-live="polite">
          Page {page ? pageIndex + 1 : 0} / {story.pages.length}
        </p>
      </footer>
    </main>
  )
}
