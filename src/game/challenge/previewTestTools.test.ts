import { describe, expect, it } from 'vitest'
import { isPreviewTestToolsEnabled } from './previewTestTools'

describe('preview test tool gate', () => {
  it('enables tools when the Preview-only Vercel flag is true', () => {
    expect(isPreviewTestToolsEnabled('true')).toBe(true)
  })

  it('disables tools when the Preview-only Vercel flag is false', () => {
    expect(isPreviewTestToolsEnabled('false')).toBe(false)
  })

  it('disables tools when the Preview-only Vercel flag is missing', () => {
    expect(isPreviewTestToolsEnabled(undefined)).toBe(false)
  })

  it('excludes Production when its Preview-only configuration is absent or disabled', () => {
    expect(isPreviewTestToolsEnabled(undefined)).toBe(false)
    expect(isPreviewTestToolsEnabled('false')).toBe(false)
  })
})
