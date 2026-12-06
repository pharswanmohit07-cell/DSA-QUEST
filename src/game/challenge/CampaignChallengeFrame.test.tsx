import { act, type ReactNode } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { PreviewQuizSkipButton } from './CampaignChallengeFrame'

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })

let host: HTMLDivElement | undefined
let root: Root | undefined

function render(node: ReactNode): HTMLDivElement {
  host = document.createElement('div')
  document.body.append(host)
  root = createRoot(host)
  act(() => root?.render(node))
  return host
}

beforeEach(() => {
  vi.unstubAllEnvs()
})

afterEach(() => {
  if (root) act(() => root?.unmount())
  host?.remove()
  root = undefined
  host = undefined
  vi.unstubAllEnvs()
})

describe('preview TEST control', () => {
  it('is hidden unless preview tools are explicitly enabled', () => {
    const container = render(<PreviewQuizSkipButton onSkip={() => undefined} />)

    expect(container.querySelector('[data-testid="preview-quiz-skip"]')).toBeNull()
  })

  it('uses the requested question or step label and ignores a double-click', () => {
    vi.stubEnv('VITE_ENABLE_PREVIEW_TEST_TOOLS', 'true')
    const onSkip = vi.fn()
    const container = render(<PreviewQuizSkipButton label="Step" onSkip={onSkip} />)
    const button = container.querySelector<HTMLButtonElement>('[data-testid="preview-quiz-skip"]')
    expect(button?.textContent).toBe('TEST — Skip Step')
    expect(button?.getAttribute('aria-label')).toBe('TEST: skip the current step')

    act(() => {
      button?.dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 1 }))
      button?.dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 2 }))
    })

    expect(onSkip).toHaveBeenCalledOnce()
  })
})
