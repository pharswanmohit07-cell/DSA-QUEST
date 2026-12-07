export type OpeningStoryOutcome = 'completed' | 'skipped'

export type OpeningMangaPanel = {
  id: string
  filename: string
  src: string
  narration?: string
  dialogue?: {
    speaker?: string
    text: string
  }
  caption?: string
}

export type OpeningMangaPage = {
  id: string
  panels: readonly OpeningMangaPanel[]
}

export type OpeningMangaStory = {
  version: string
  title: string
  pages: readonly OpeningMangaPage[]
}

const pages: OpeningMangaPage[] = Array.from({ length: 21 }, (_, index) => {
  const number = index + 1
  const pageId = `page-${String(number).padStart(2, '0')}`
  const filename = `${pageId}.webp`

  return {
    id: pageId,
    panels: [
      {
        id: `${pageId}-art`,
        filename,
        src: `/assets/opening-manga/${filename}`,
      },
    ],
  }
})

export const OPENING_MANGA_STORY: OpeningMangaStory = {
  version: 'kramgram-opening-v1',
  title: 'Kramgram: The DSA Quest',
  pages,
}

let mangaPreloadStarted = false

/** Warm the browser cache in the background while the player is on the home screen. */
export function preloadOpeningMangaAssets(story: OpeningMangaStory = OPENING_MANGA_STORY): void {
  if (mangaPreloadStarted || typeof window === 'undefined') return
  mangaPreloadStarted = true
  for (const panel of story.pages.flatMap((page) => page.panels)) {
    const image = new Image()
    image.decoding = 'async'
    image.loading = 'eager'
    image.src = panel.src
  }
}

export const OPENING_STORY_VERSION = OPENING_MANGA_STORY.version
