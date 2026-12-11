const PRODUCTION_HOSTS = new Set([
  'dsa-quest-delta.vercel.app',
])

/**
 * Preview-only test tools may be enabled explicitly by Vercel's Preview env,
 * or by the non-production *.vercel.app hostname used for a branch preview.
 * The production alias is always excluded from the hostname fallback.
 */
export function isPreviewTestToolsEnabled(
  configuredValue: string | undefined = import.meta.env.VITE_ENABLE_PREVIEW_TEST_TOOLS,
  hostname: string = typeof window === 'undefined' ? '' : window.location.hostname,
): boolean {
  if (configuredValue === 'true') return true
  if (configuredValue === 'false') return false
  return hostname.endsWith('.vercel.app') && !PRODUCTION_HOSTS.has(hostname)
}
