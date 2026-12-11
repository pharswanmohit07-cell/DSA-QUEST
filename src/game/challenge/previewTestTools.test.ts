import { describe, expect, it } from 'vitest'
import { isPreviewTestToolsEnabled } from './previewTestTools'

describe('preview test tool gate', () => {
  it('honors an explicit enabled flag', () => {
    expect(isPreviewTestToolsEnabled('true', 'dsa-quest-delta.vercel.app')).toBe(true)
  })

  it('honors an explicit disabled flag even on a preview host', () => {
    expect(isPreviewTestToolsEnabled('false', 'dsa-quest-git-fix.vercel.app')).toBe(false)
  })

  it('enables an unconfigured branch preview on a Vercel preview hostname', () => {
    expect(isPreviewTestToolsEnabled(undefined, 'dsa-quest-git-fix.vercel.app')).toBe(true)
  })

  it('never enables the hostname fallback on the production alias', () => {
    expect(isPreviewTestToolsEnabled(undefined, 'dsa-quest-delta.vercel.app')).toBe(false)
  })

  it('does not enable the hostname fallback on local or custom production hosts', () => {
    expect(isPreviewTestToolsEnabled(undefined, 'localhost')).toBe(false)
    expect(isPreviewTestToolsEnabled(undefined, 'dsaquest.example.com')).toBe(false)
  })
})
