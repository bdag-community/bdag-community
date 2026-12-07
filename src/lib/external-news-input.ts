export const EXTERNAL_NEWS_COVER_BUCKET = "external-news-covers";
export const EXTERNAL_NEWS_COVER_MAX_BYTES = 750 * 1024;

export function normalizeExternalNewsUrl(input: string): string | null {
  const url = input.trim();
  if (!/^https?:\/\/[^/]/i.test(url) || /[\s\\]/.test(url) || url.length > 2048) return null;
  try {
    const parsed = new URL(url);
    if (!parsed.hostname || parsed.username || parsed.password || parsed.href.length > 2048) return null;
    return parsed.href;
  } catch {
    return null;
  }
}

export function isExternalNewsCoverPath(path: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}\.webp$/.test(path);
}

export function externalNewsCoverUrl(path: string): string {
  // Use a fresh URL because the previous public cache rule could retain 404s.
  return `/api/external-news/cover/${encodeURIComponent(path)}?v=2`;
}
