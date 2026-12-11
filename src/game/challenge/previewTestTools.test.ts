import { describe, expect, it } from 'vitest'
import { isPreviewTestToolsEnabled } from './previewTestTools'

describe('preview test tool gate', () => {
  it('enables tools when the Preview-only Vercel flag is true', () => {
    expect(isPreviewTestToolsEnabled('true', 'preview')).toBe(true)
  })

  it('disables tools when the Preview-only Vercel flag is false', () => {
    expect(isPreviewTestToolsEnabled('false', 'preview')).toBe(false)
  })

  it('disables tools when the Preview-only Vercel flag is missing', () => {
    expect(isPreviewTestToolsEnabled(undefined, 'preview')).toBe(false)
  })

  it('excludes Production even if the Preview flag is accidentally configured there', () => {
    expect(isPreviewTestToolsEnabled('true', 'production')).toBe(false)
  })
})
