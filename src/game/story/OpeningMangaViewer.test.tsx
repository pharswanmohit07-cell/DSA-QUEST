import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { OPENING_MANGA_STORY } from './openingMangaManifest'
import type { OpeningMangaStory } from './openingMangaManifest'
import { OpeningMangaViewer } from './OpeningMangaViewer'

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })

const alternateStory: OpeningMangaStory = {
  version: 'sample-flexibility-test',
  title: 'Alternate Sample Story',
  pages: [
    {
      id: 'alternate-page-a',
      panels: [
        {
          id: 'alternate-panel-1',
          filename: 'alternate-01.png',
          src: '/sample/alternate-01.png',
          narration: 'First page narration.',
          caption: 'An optional first-page caption.',
        },
      ],
    },
    {
      id: 'alternate-page-b',
      panels: [
        {
          id: 'alternate-panel-2',
          filename: 'alternate-02.png',
          src: '/sample/alternate-02.png',
          dialogue: { speaker: 'Sample speaker', text: 'Dialogue stays in the UI.' },
        },
        {
          id: 'alternate-panel-3',
          filename: 'alternate-03.png',
          src: '/sample/alternate-03.png',
          narration: 'Third panel narration.',
        },
        {
          id: 'alternate-panel-4',
          filename: 'alternate-04.png',
          src: '/sample/alternate-04.png',
          caption: 'A standalone caption.',
        },
      ],
    },
    {
      id: 'alternate-page-c',
      panels: [
        {
          id: 'alternate-panel-5',
          filename: 'alternate-05.png',
          src: '/sample/alternate-05.png',
        },
        {
          id: 'alternate-panel-6',
          filename: 'alternate-06.png',
          src: '/sample/alternate-06.png',
        },
      ],
    },
  ],
}

let host: HTMLDivElement
let root: Root

function mountViewer(
  usePlaceholders = true,
  onExitStory = vi.fn(() => true),
  story = OPENING_MANGA_STORY,
) {
  host = document.createElement('div')
  document.body.append(host)
  root = createRoot(host)
  act(() => {
    root.render(
      <OpeningMangaViewer
        usePlaceholders={usePlaceholders}
        onExitStory={onExitStory}
        story={story}
      />,
    )
  })
  return onExitStory
}

function clickButton(name: string | RegExp) {
  const button = Array.from(host.querySelectorAll('button')).find((candidate) =>
    typeof name === 'string'
      ? candidate.getAttribute('aria-label') === name || candidate.textContent?.trim() === name
      : name.test(candidate.textContent ?? ''),
  )
  if (!button) throw new Error(`Button not found: ${String(name)}`)
  act(() => button.click())
}

afterEach(() => {
  if (root) act(() => root.unmount())
  host?.remove()
})

describe('opening manga viewer', () => {
  it('keeps all supplied Kramgram page images in manifest reading order', () => {
    const panels = OPENING_MANGA_STORY.pages.flatMap((page) => page.panels)
    expect(OPENING_MANGA_STORY.title).toBe('Kramgram: The DSA Quest')
    expect(OPENING_MANGA_STORY.pages).toHaveLength(21)
    expect(panels).toHaveLength(21)
    expect(panels.map((panel) => panel.filename))
      .toEqual(Array.from({ length: 21 }, (_, index) =>
        `page-${String(index + 1).padStart(2, '0')}.webp`,
      ))
    expect(panels.map((panel) => panel.src))
      .toEqual(Array.from({ length: 21 }, (_, index) =>
        `/assets/opening-manga/page-${String(index + 1).padStart(2, '0')}.webp`,
      ))
    expect(panels.every((panel) =>
      !panel.narration && !panel.dialogue && !panel.caption,
    )).toBe(true)
    expect(OPENING_MANGA_STORY.pages.every((page) => page.panels.length === 1)).toBe(true)
  })

  it('renders one complete manga page without duplicate dialogue overlays', () => {
    mountViewer(false)

    const image = host.querySelector<HTMLImageElement>('[data-page-number="1"] img')
    expect(image?.getAttribute('src')).toBe('/assets/opening-manga/page-01.webp')
    expect(image?.getAttribute('alt')).toBe('Kramgram manga page 1')
    expect(host.querySelectorAll('.opening-manga-panel')).toHaveLength(1)
    expect(host.querySelector('.opening-manga-copy')).toBeNull()

    clickButton('Next page')
    const nextImage = host.querySelector<HTMLImageElement>('[data-page-number="2"] img')
    expect(nextImage?.getAttribute('src')).toBe('/assets/opening-manga/page-02.webp')
    expect(host.querySelector('.opening-manga-copy')).toBeNull()
  })

  it('allows the cinematic camera movement to be paused and resumed', () => {
    mountViewer()
    expect(host.querySelector<HTMLButtonElement>('[aria-label="Pause camera motion"]')?.getAttribute('aria-pressed')).toBe('false')
    clickButton('Pause motion')
    expect(host.querySelector('.opening-manga')?.classList.contains('is-camera-paused')).toBe(true)
    expect(host.querySelector<HTMLButtonElement>('[aria-label="Resume camera motion"]')?.getAttribute('aria-pressed')).toBe('true')
    clickButton('Resume motion')
    expect(host.querySelector('.opening-manga')?.classList.contains('is-camera-paused')).toBe(false)
  })

  it('moves between pages and disables previous and next at the correct boundaries', () => {
    mountViewer()

    expect(host.querySelector('.opening-manga-page')?.getAttribute('aria-label')).toBe('Page 1 of 21')
    expect(host.querySelector<HTMLButtonElement>('[aria-label="Previous page"]')?.disabled).toBe(true)

    clickButton('Next page')
    expect(host.querySelector('.opening-manga-page')?.getAttribute('aria-label')).toBe('Page 2 of 21')
    expect(host.querySelector<HTMLButtonElement>('[aria-label="Previous page"]')?.disabled).toBe(false)

    act(() => window.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft', bubbles: true })))
    expect(host.querySelector('.opening-manga-page')?.getAttribute('aria-label')).toBe('Page 1 of 21')
  })

  it('renders and navigates an alternate story with irregular panel counts', () => {
    const onExit = vi.fn(() => true)
    mountViewer(true, onExit, alternateStory)

    expect(host.querySelector('#opening-manga-title')?.textContent).toBe('Alternate Sample Story')
    expect(host.querySelector('.opening-manga-page')?.getAttribute('aria-label')).toBe('Page 1 of 3')
    expect(host.querySelectorAll('.opening-manga-panel')).toHaveLength(1)
    expect(host.querySelector('.opening-manga-panel')?.getAttribute('data-page-id'))
      .toBe('alternate-panel-1')
    expect(host.textContent).toContain('An optional first-page caption.')

    clickButton('Next page')
    expect(host.querySelector('.opening-manga-page')?.getAttribute('aria-label')).toBe('Page 2 of 3')
    expect(Array.from(host.querySelectorAll('.opening-manga-panel')).map((panel) =>
      panel.getAttribute('data-page-id'),
    )).toEqual(['alternate-panel-2', 'alternate-panel-3', 'alternate-panel-4'])
    expect(host.querySelectorAll('.opening-manga-panel')).toHaveLength(3)
    expect(host.textContent).toContain('Sample speaker')
    expect(host.textContent).toContain('Dialogue stays in the UI.')

    clickButton('Next page')
    expect(host.querySelector('.opening-manga-page')?.getAttribute('aria-label')).toBe('Page 3 of 3')
    expect(Array.from(host.querySelectorAll('.opening-manga-panel')).map((panel) =>
      panel.getAttribute('data-page-id'),
    )).toEqual(['alternate-panel-5', 'alternate-panel-6'])
    expect(host.querySelector('.opening-manga-page-count')?.textContent).toBe('Page 3 / 3')

    clickButton('Next page and enter village')
    expect(onExit).toHaveBeenCalledWith('completed')
  })

  it('exits as skipped when Skip Story is activated and guards duplicate exits', () => {
    const onExit = mountViewer()

    clickButton('Skip Story')
    clickButton('Skip Story')

    expect(onExit).toHaveBeenCalledTimes(1)
    expect(onExit).toHaveBeenCalledWith('skipped')
  })

  it('uses Escape to skip the story', () => {
    const onExit = mountViewer()

    act(() => window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })))

    expect(onExit).toHaveBeenCalledWith('skipped')
  })

  it('completes only when Next is pressed on the final page', () => {
    const onExit = mountViewer()

    for (let page = 1; page < OPENING_MANGA_STORY.pages.length; page += 1) {
      clickButton('Next page')
    }
    const finalPageNumber = OPENING_MANGA_STORY.pages.length
    expect(host.querySelector('.opening-manga-page')?.getAttribute('aria-label'))
      .toBe(`Page ${finalPageNumber} of ${finalPageNumber}`)
    expect(onExit).not.toHaveBeenCalled()

    clickButton('Next page and enter village')
    expect(onExit).toHaveBeenCalledTimes(1)
    expect(onExit).toHaveBeenCalledWith('completed')
  })

  it('shows numbered development placeholders instead of broken images in preview mode', () => {
    mountViewer(true)

    expect(host.querySelectorAll('img')).toHaveLength(0)
    expect(host.querySelectorAll('.is-development-placeholder'))
      .toHaveLength(OPENING_MANGA_STORY.pages[0].panels.length)
    expect(host.textContent).toContain('Development placeholder — not final artwork')
  })

  it('replaces a failed artwork image with an accessible fallback', () => {
    mountViewer(false)
    const image = host.querySelector<HTMLImageElement>('[data-page-number="1"] img')
    expect(image).not.toBeNull()
    expect(host.querySelector('[data-page-number="1"] .opening-manga-loading')).not.toBeNull()

    act(() => image?.dispatchEvent(new Event('error')))

    expect(host.querySelector('[data-page-number="1"] img')).toBeNull()
    expect(host.querySelector('[aria-label="Artwork unavailable for page 1"]')).not.toBeNull()
    expect(host.textContent).toContain('Artwork unavailable')
  })

  it('clears the loading state when an illustration loads', () => {
    mountViewer(false)
    const image = host.querySelector<HTMLImageElement>('[data-page-number="1"] img')
    expect(host.querySelector('[data-page-number="1"] .opening-manga-loading')).not.toBeNull()

    act(() => image?.dispatchEvent(new Event('load')))

    expect(host.querySelector('[data-page-number="1"] .opening-manga-loading')).toBeNull()
  })
})
