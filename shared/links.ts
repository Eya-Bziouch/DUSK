export interface VideoLink {
  videoId: string | null;
  listId: string | null;
  start: number;
}

const VIDEO_ID = /^[\w-]{11}$/;
const LIST_ID = /^[\w-]{10,64}$/;

/** 90, 90s, 1m30s or 1h2m3s, in seconds. */
function seconds(value: string | null): number {
  if (!value) return 0;
  if (/^\d+$/.test(value)) return Number(value);
  const m = /^(?:(\d+)h)?(?:(\d+)m)?(?:(\d+)s)?$/.exec(value);
  return m ? Number(m[1] ?? 0) * 3600 + Number(m[2] ?? 0) * 60 + Number(m[3] ?? 0) : 0;
}

function toUrl(text: string): URL | null {
  const trimmed = text.trim();
  const full = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  return URL.canParse(full) ? new URL(full) : null;
}

/** Understands watch, youtu.be, shorts, live, embed and playlist links. */
export function parseYouTube(text: string): VideoLink | null {
  const url = toUrl(text);
  if (!url) return null;
  const host = url.hostname.replace(/^(www|m|music)\./, '');
  const parts = url.pathname.split('/').filter(Boolean);

  let id: string | null | undefined = null;
  if (host === 'youtu.be') id = parts[0];
  else if (host === 'youtube.com' || host === 'youtube-nocookie.com') {
    if (['shorts', 'live', 'embed', 'v'].includes(parts[0] ?? '')) id = parts[1];
    else if (parts[0] === 'watch') id = url.searchParams.get('v');
    else if (parts[0] !== 'playlist') return null;
  } else return null;

  const list = url.searchParams.get('list');
  const videoId = id && VIDEO_ID.test(id) ? id : null;
  const listId = list && LIST_ID.test(list) ? list : null;
  if (!videoId && !listId) return null;
  const time = url.searchParams.get('t') ?? url.searchParams.get('start') ?? /^#t=(.+)$/.exec(url.hash)?.[1] ?? null;
  return { videoId, listId, start: videoId ? seconds(time) : 0 };
}

export function videoPage({ videoId, listId, start }: VideoLink): string {
  const query = new URLSearchParams();
  if (videoId) query.set('v', videoId);
  if (listId) query.set('list', listId);
  if (start) query.set('t', `${start}s`);
  return `https://www.youtube.com/${videoId ? 'watch' : 'playlist'}?${query}`;
}

export function videoEmbed({ videoId, listId, start }: VideoLink): string {
  const query = new URLSearchParams({ autoplay: '1', playsinline: '1', enablejsapi: '1' });
  if (listId) query.set('list', listId);
  if (start) query.set('start', String(start));
  return `https://www.youtube.com/embed/${videoId ?? 'videoseries'}?${query}`;
}

const SPOTIFY_KINDS = 'playlist|album|track|artist|show|episode';

/** Turns a Spotify link into the address the desktop app opens, such as spotify:playlist:abc. */
export function parseSpotify(text: string): string | null {
  const uri = new RegExp(`^spotify:(${SPOTIFY_KINDS}):([A-Za-z0-9]{22})$`).exec(text.trim());
  if (uri) return uri[0];
  const url = toUrl(text);
  if (url?.hostname !== 'open.spotify.com') return null;
  const path = new RegExp(`^/(?:intl-[\\w-]+/)?(${SPOTIFY_KINDS})/([A-Za-z0-9]{22})/?$`).exec(url.pathname);
  return path ? `spotify:${path[1]}:${path[2]}` : null;
}

export const spotifyPage = (uri: string) => uri.replace(/^spotify:(\w+):/, 'https://open.spotify.com/$1/');
