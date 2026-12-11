export function isPreviewTestToolsEnabled(
  configuredValue: string | undefined = import.meta.env.VITE_ENABLE_PREVIEW_TEST_TOOLS,
): boolean {
  return configuredValue === 'true'
}
