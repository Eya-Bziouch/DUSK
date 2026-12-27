import { DatabaseSync } from 'node:sqlite';
import { beforeEach, describe, expect, it } from 'vitest';
import { migrate } from '../electron/db/migrations';
import { Store } from '../electron/db/store';
import { parseSpotify, parseYouTube, spotifyPage, videoEmbed, videoPage } from '../shared/links';

const ID = 'M7lc1UVf-VE';
const LIST = 'PLRqwX-V7Uu6ZiZxtDDRCi6uhfTH4FilpH';

describe('YouTube links', () => {
  it.each([
    [`https://www.youtube.com/watch?v=${ID}`, { videoId: ID, listId: null, start: 0 }],
    [`youtube.com/watch?app=desktop&v=${ID}&t=1m30s`, { videoId: ID, listId: null, start: 90 }],
    [`https://youtu.be/${ID}?si=abc&t=75`, { videoId: ID, listId: null, start: 75 }],
    [`https://m.youtube.com/shorts/${ID}`, { videoId: ID, listId: null, start: 0 }],
    [`https://www.youtube.com/live/${ID}?t=1h2m3s`, { videoId: ID, listId: null, start: 3723 }],
    [`https://www.youtube.com/watch?v=${ID}&list=${LIST}&index=2`, { videoId: ID, listId: LIST, start: 0 }],
    [`https://music.youtube.com/playlist?list=${LIST}`, { videoId: null, listId: LIST, start: 0 }],
    [` https://www.youtube.com/watch?v=${ID}#t=20 `, { videoId: ID, listId: null, start: 20 }],
  ])('reads %s', (link, expected) => expect(parseYouTube(link)).toEqual(expected));

  it.each(['', 'hello', 'https://vimeo.com/1', 'https://youtube.com.evil.com/watch?v=' + ID, 'https://www.youtube.com/@channel', 'https://www.youtube.com/watch?v=short', 'javascript:alert(1)'])(
    'refuses %s', (link) => expect(parseYouTube(link)).toBeNull());

  it('builds page and player addresses', () => {
    expect(videoPage({ videoId: ID, listId: null, start: 90 })).toBe(`https://www.youtube.com/watch?v=${ID}&t=90s`);
    expect(videoEmbed({ videoId: null, listId: LIST, start: 0 })).toContain(`/embed/videoseries?`);
    expect(videoEmbed({ videoId: ID, listId: LIST, start: 5 })).toMatch(new RegExp(`/embed/${ID}\\?.*list=${LIST}&start=5`));
  });
});

it('reads Spotify links', () => {
  const uri = 'spotify:playlist:37i9dQZF1DWWQRwui0ExPn';
  expect(parseSpotify('https://open.spotify.com/playlist/37i9dQZF1DWWQRwui0ExPn?si=x')).toBe(uri);
  expect(parseSpotify('https://open.spotify.com/intl-fr/playlist/37i9dQZF1DWWQRwui0ExPn')).toBe(uri);
  expect(parseSpotify(uri)).toBe(uri);
  expect(parseSpotify('https://open.spotify.com/user/someone')).toBeNull();
  expect(parseSpotify('spotify:playlist:x & calc')).toBeNull();
  expect(spotifyPage(uri)).toBe('https://open.spotify.com/playlist/37i9dQZF1DWWQRwui0ExPn');
});

describe('stored sound data', () => {
  let store: Store;
  let now = 0;
  beforeEach(() => {
    const db = new DatabaseSync(':memory:');
    migrate(db);
    store = new Store(db, () => ++now);
  });
  const link = (n: number) => ({ videoId: `video${String(n).padStart(6, '0')}`, listId: null, start: 0 });

  it('keeps one entry per video, its title and its saved mark', () => {
    const first = store.playVideo(link(1), 'Lecture');
    store.setVideoSaved(first.id, true);
    expect(store.playVideo({ ...link(1), start: 30 }, null)).toEqual({ ...first, start: 30, saved: true });
    expect(store.listVideos()).toHaveLength(1);
  });
  it('forgets old recent videos but never saved ones', () => {
    store.setVideoSaved(store.playVideo(link(0), 'Saved').id, true);
    for (let i = 1; i <= 20; i++) store.playVideo(link(i), `Video ${i}`);
    const videos = store.listVideos();
    expect(videos).toHaveLength(16);
    expect(videos.slice(0, 2).map((v) => v.title)).toEqual(['Saved', 'Video 20']);
  });
  it('replaces a preset with the same name', () => {
    store.savePreset('Storm', { rain: 0.8 });
    store.savePreset('storm', { rain: 2, wind: 0.3 });
    expect(store.listPresets()).toMatchObject([{ name: 'Storm', mix: { rain: 1, wind: 0.3 } }]);
    expect(() => store.savePreset('Empty', {})).toThrow(/at least one/);
  });
  it('remembers settings and falls back to defaults', () => {
    expect(store.getSettings().pauseSpotifyForVideo).toBe(false);
    store.changeSettings({ pauseSpotifyForVideo: true });
    expect(store.getSettings()).toMatchObject({ pauseSpotifyForVideo: true, ambientVolumes: { rain: 0.6 } });
  });
});
