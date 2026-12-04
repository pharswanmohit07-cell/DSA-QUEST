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
  const filename = `${pageId}.jpg`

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

export const OPENING_STORY_VERSION = OPENING_MANGA_STORY.version
