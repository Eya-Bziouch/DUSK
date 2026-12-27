import { ChevronDown, CloudRain, Music, Pause, Play } from 'lucide-react';
import type { ReactNode } from 'react';
import { AMBIENT_SOUNDS } from '../../shared/types';
import { IconButton } from '../components/ui';
import { AmbientTab } from './AmbientTab';
import { SOUND_INFO } from './labels';
import { control, Cover } from './SpotifyPlayer';
import { SpotifyTab } from './SpotifyTab';
import { useSound, type SoundTab } from './store';
import { YouTubeTab } from './YouTubeTab';

const TITLES: Record<SoundTab, string> = { spotify: 'Spotify', ambient: 'Ambient', youtube: 'YouTube' };

/** Always at the bottom of the window. Shows what is playing; each part opens its tab above. */
export function SoundBar() {
  const tab = useSound((s) => s.tab);
  const spotify = useSound((s) => s.spotify);
  const mix = useSound((s) => s.mix);
  const pausedMix = useSound((s) => s.pausedMix);
  const playing = useSound((s) => s.playing);
  const { toggleTab, toggleMix } = useSound.getState();
  const track = spotify.status === 'track' ? spotify : null;
  const shownMix = pausedMix ?? mix;
  const sounds = AMBIENT_SOUNDS.filter((s) => shownMix[s] !== undefined);

  return (
    <footer className="relative grid h-14 shrink-0 grid-cols-3 gap-2 border-t border-raised bg-card px-5">
      {tab && (
        <section
          id="sound-panel"
          aria-label={TITLES[tab]}
          onKeyDown={(e) => {
            if (e.key === 'Escape' && !document.querySelector('dialog[open]')) toggleTab(tab);
          }}
          className={`absolute bottom-full z-35 mb-3 flex max-h-[min(34rem,calc(100vh-9rem))] w-[25rem] flex-col rounded-2xl border border-raised bg-card shadow-lg shadow-black/25 ${
            { spotify: 'left-5', ambient: 'left-1/2 -translate-x-1/2', youtube: 'right-5' }[tab]
          }`}
        >
          <header className="flex items-center justify-between py-3 pr-3 pl-5">
            <h2 className="font-display text-xl">{TITLES[tab]}</h2>
            <IconButton label="Close panel" onClick={() => toggleTab(tab)}><ChevronDown size={18} /></IconButton>
          </header>
          <div className="min-h-0 overflow-y-auto px-5 pb-5">
            {{ spotify: <SpotifyTab />, ambient: <AmbientTab />, youtube: <YouTubeTab /> }[tab]}
          </div>
        </section>
      )}
      <Part
        id="spotify"
        icon={track ? <Cover track={track} className="size-8 rounded-md" /> : <Music size={17} />}
        detail={track && `${track.title}, ${track.artist}`}
        action={
          track && (
            <IconButton label={track.playing ? 'Pause song' : 'Play song'} onClick={() => control('playpause')}>
              {track.playing ? <Pause size={16} fill="currentColor" /> : <Play size={16} fill="currentColor" />}
            </IconButton>
          )
        }
      />
      <Part
        id="ambient"
        icon={<CloudRain size={17} />}
        detail={sounds.length > 0 && sounds.map((s) => SOUND_INFO[s].label).join(', ')}
        action={
          sounds.length > 0 && (
            <IconButton label={pausedMix ? 'Play ambient sounds' : 'Pause ambient sounds'} onClick={toggleMix}>
              {pausedMix ? <Play size={16} fill="currentColor" /> : <Pause size={16} fill="currentColor" />}
            </IconButton>
          )
        }
      />
      <Part id="youtube" icon={<Play size={17} />} detail={playing?.video.title} />
    </footer>
  );
}

function Part({ id, icon, detail, action }: { id: SoundTab; icon: ReactNode; detail?: string | false | null; action?: ReactNode }) {
  const open = useSound((s) => s.tab === id);
  return (
    <div className="flex min-w-0 items-center gap-1">
      <button
        type="button"
        aria-expanded={open}
        aria-controls="sound-panel"
        onClick={() => useSound.getState().toggleTab(id)}
        className={`flex h-11 min-w-0 items-center gap-3 rounded-lg px-2.5 text-left transition hover:bg-bg ${open ? 'bg-bg' : ''}`}
      >
        <span className="shrink-0 text-muted">{icon}</span>
        <span className="min-w-0 text-sm leading-tight">
          <span className={`block font-display font-semibold ${detail ? '' : 'text-muted'}`}>{TITLES[id]}</span>
          {detail && <span className="block truncate text-muted" title={detail}>{detail}</span>}
        </span>
      </button>
      {action}
    </div>
  );
}
