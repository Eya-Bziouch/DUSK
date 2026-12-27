import { net } from 'electron';

/** Asks YouTube or Spotify for the public title of a link. Returns null when offline or not found. */
export async function lookUpTitle(service: 'youtube' | 'spotify', page: string): Promise<string | null> {
  const endpoint = service === 'youtube' ? 'https://www.youtube.com/oembed' : 'https://open.spotify.com/oembed';
  try {
    const response = await net.fetch(`${endpoint}?${new URLSearchParams({ url: page, format: 'json' })}`, {
      signal: AbortSignal.timeout(5000),
      credentials: 'omit',
    });
    if (!response.ok) return null;
    const { title } = (await response.json()) as { title?: unknown };
    return typeof title === 'string' && title.trim() ? title.trim().slice(0, 200) : null;
  } catch {
    return null;
  }
}
