const MEDIA_BASE_URL = (import.meta.env.PUBLIC_MEDIA_BASE_URL || "").trim().replace(/\/+$/, "")

/**
 * Resolve a video asset path (e.g. "/videos/work-01.mp4") against PUBLIC_MEDIA_BASE_URL when configured.
 * Falls back to the local public path during development when PUBLIC_MEDIA_BASE_URL is empty.
 */
export function resolveVideoUrl(path: string): string {
  if (/^https?:\/\//i.test(path)) return path
  const normalized = path.startsWith("/") ? path : `/${path}`
  return MEDIA_BASE_URL ? `${MEDIA_BASE_URL}${normalized}` : normalized
}

/**
 * Resolve an HLS playlist path (e.g. "/hls/showreel-v4/master.m3u8") against PUBLIC_MEDIA_BASE_URL.
 * Returns undefined when PUBLIC_MEDIA_BASE_URL is unset so local dev cleanly uses public/videos/*.mp4.
 */
export function resolveHlsUrl(path?: string): string | undefined {
  if (!path) return undefined
  if (/^https?:\/\//i.test(path)) return path
  if (!MEDIA_BASE_URL) return undefined
  const normalized = path.startsWith("/") ? path : `/${path}`
  return `${MEDIA_BASE_URL}${normalized}`
}
