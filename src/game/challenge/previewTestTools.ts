export function isPreviewTestToolsEnabled(
  configuredValue: string | undefined = import.meta.env.VITE_ENABLE_PREVIEW_TEST_TOOLS,
  vercelEnvironment: string | undefined = import.meta.env.VERCEL_ENV,
): boolean {
  return configuredValue === 'true' && vercelEnvironment !== 'production'
}
