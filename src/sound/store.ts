import { create } from 'zustand';
import {
  AMBIENT_SOUNDS,
  DEFAULT_SETTINGS,
  type AmbientSound,
  type Mix,
  type Playlist,
  type Preset,
  type Settings,
  type SpotifyState,
  type Video,
} from '../../shared/types';
import { messageOf, useApp } from '../state/app';
import * as engine from './engine';

export type SoundTab = 'spotify' | 'ambient' | 'youtube';

interface SoundState {
  /** The open tab, or null when the panel is collapsed to its bar. */
  tab: SoundTab | null;
  spotify: SpotifyState;
  popOut: boolean;
  playlists: Playlist[];
  mix: Mix;
  /** The mix to bring back after pausing everything. */
  pausedMix: Mix | null;
  presets: Preset[];
  videos: Video[];
  /** `turn` changes on every start, so choosing the same video again restarts it. */
  playing: { video: Video; turn: number } | null;
  settings: Settings;

  load(): Promise<void>;
  toggleTab(tab: SoundTab): void;
  setPopOut(popOut: boolean): void;
  toggleSound(sound: AmbientSound): void;
  setVolume(sound: AmbientSound, volume: number): void;
  playMix(mix: Mix): void;
  toggleMix(): void;
  refreshLists(): Promise<void>;
  playLink(link: string): Promise<boolean>;
  replay(video: Video): Promise<void>;
  closeVideo(): void;
  videoStarted(): void;
  changeSettings(changes: Partial<Settings>): Promise<void>;
}

/** Shows an error instead of failing silently. A later success clears it. */
export async function attempt(work: () => Promise<unknown>): Promise<boolean> {
  try {
    await work();
    const { toast, dismissToast } = useApp.getState();
    if (toast?.error) dismissToast();
    return true;
  } catch (e) {
    useApp.getState().notify(messageOf(e), { error: true });
    return false;
  }
}

let turn = 0;
let saveVolumes: ReturnType<typeof setTimeout> | undefined;

export const useSound = create<SoundState>((set, get) => ({
  tab: null,
  spotify: { status: 'closed' },
  popOut: localStorage.getItem('spotify-pop-out') === 'yes',
  playlists: [],
  mix: {},
  pausedMix: null,
  presets: [],
  videos: [],
  playing: null,
  settings: DEFAULT_SETTINGS,

  load: async () => {
    await attempt(async () => {
      const [spotify, settings] = await Promise.all([window.dusk.getSpotify(), window.dusk.getSettings()]);
      set({ spotify, settings });
      await get().refreshLists();
    });
  },
  toggleTab: (tab) => set({ tab: get().tab === tab ? null : tab }),
  setPopOut: (popOut) => {
    localStorage.setItem('spotify-pop-out', popOut ? 'yes' : 'no');
    set({ popOut });
  },

  toggleSound: (sound) => {
    const { [sound]: current, ...others } = get().mix;
    if (current === undefined) get().playMix({ ...others, [sound]: get().settings.ambientVolumes[sound] });
    else get().playMix(others);
  },
  setVolume: (sound, volume) => {
    const settings = { ...get().settings, ambientVolumes: { ...get().settings.ambientVolumes, [sound]: volume } };
    set({ settings });
    if (get().mix[sound] !== undefined) get().playMix({ ...get().mix, [sound]: volume });
    clearTimeout(saveVolumes);
    saveVolumes = setTimeout(() => void attempt(() => window.dusk.changeSettings({ ambientVolumes: get().settings.ambientVolumes })), 400);
  },
  playMix: (mix) => {
    for (const sound of AMBIENT_SOUNDS) {
      const volume = mix[sound];
      if (volume === undefined) engine.stop(sound);
      else void attempt(() => engine.play(sound, volume));
    }
    const { settings } = get();
    set({ mix, pausedMix: null, settings: { ...settings, ambientVolumes: { ...settings.ambientVolumes, ...mix } } });
  },
  toggleMix: () => {
    const { mix, pausedMix, playMix } = get();
    if (pausedMix) return playMix(pausedMix);
    playMix({});
    set({ pausedMix: mix });
  },

  refreshLists: async () => {
    const [playlists, videos, presets] = await Promise.all([
      window.dusk.listPlaylists(),
      window.dusk.listVideos(),
      window.dusk.listPresets(),
    ]);
    set({ playlists, videos, presets });
  },
  playLink: (link) =>
    attempt(async () => {
      // The panel closes so it does not cover the video.
      set({ playing: { video: await window.dusk.addVideo(link), turn: ++turn }, tab: null });
      await get().refreshLists();
    }),
  replay: async (video) => {
    await attempt(async () => {
      set({ playing: { video: await window.dusk.replayVideo(video.id), turn: ++turn }, tab: null });
      await get().refreshLists();
    });
  },
  closeVideo: () => set({ playing: null }),
  videoStarted: () => {
    const { settings, spotify } = get();
    if (settings.pauseSpotifyForVideo && spotify.status === 'track' && spotify.playing) {
      void attempt(() => window.dusk.controlSpotify('pause'));
    }
  },
  changeSettings: async (changes) => {
    await attempt(async () => set({ settings: await window.dusk.changeSettings(changes) }));
  },
}));
