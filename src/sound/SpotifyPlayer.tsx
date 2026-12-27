import { Music, Pause, Play, SkipBack, SkipForward } from 'lucide-react';
import type { SpotifyState } from '../../shared/types';
import { Button, IconButton } from '../components/ui';
import { useNow } from '../lib/useNow';
import { attempt, useSound } from './store';

type Track = Extract<SpotifyState, { status: 'track' }>;

const minutes = (ms: number) => `${Math.floor(ms / 60_000)}:${String(Math.floor(ms / 1000) % 60).padStart(2, '0')}`;
export const control = (command: 'playpause' | 'next' | 'previous') => void attempt(() => window.dusk.controlSpotify(command));

export function Cover({ track, className }: { track: Track | null; className: string }) {
  return track?.cover ? (
    <img src={track.cover} alt="" className={`shrink-0 object-cover ${className}`} />
  ) : (
    <span className={`grid shrink-0 place-items-center bg-raised text-muted ${className}`}><Music size={18} /></span>
  );
}

/** The song playing in the Spotify app, with its controls. Used in the panel and the pop-out. */
export function SpotifyPlayer() {
  const spotify = useSound((s) => s.spotify);
  if (spotify.status !== 'track') {
    return (
      <div className="grid justify-items-start gap-3">
        <p className="text-muted">
          {spotify.status === 'closed'
            ? 'Nothing is playing in Spotify. Open it and start a song to control it from here.'
            : 'Windows’ media controls are not responding. Restart the app to try again.'}
        </p>
        <Button onClick={() => void attempt(() => window.dusk.openSpotify(null))}>Open Spotify</Button>
      </div>
    );
  }
  return (
    <div>
      <div className="flex items-center gap-4">
        <Cover track={spotify} className="size-20 rounded-xl" />
        <div className="min-w-0 flex-1">
          <p className="line-clamp-2 leading-snug font-semibold" title={spotify.title}>{spotify.title}</p>
          <p className="truncate text-sm text-muted" title={spotify.artist}>{spotify.artist}</p>
        </div>
      </div>
      <Progress track={spotify} />
      <div className="mt-1 flex items-center justify-center gap-2">
        <IconButton label="Previous song" disabled={!spotify.canPrevious} onClick={() => control('previous')}><SkipBack size={18} fill="currentColor" /></IconButton>
        <button
          type="button"
          aria-label={spotify.playing ? 'Pause Spotify' : 'Play Spotify'}
          onClick={() => control('playpause')}
          className="grid size-11 place-items-center rounded-full bg-selected text-on-selected transition hover:brightness-110"
        >
          {spotify.playing ? <Pause size={19} fill="currentColor" /> : <Play size={19} fill="currentColor" />}
        </button>
        <IconButton label="Next song" disabled={!spotify.canNext} onClick={() => control('next')}><SkipForward size={18} fill="currentColor" /></IconButton>
      </div>
    </div>
  );
}

function Progress({ track }: { track: Track }) {
  const now = useNow(track.playing, 500);
  if (track.durationMs <= 0) return null;
  const position = Math.min(track.durationMs, track.positionMs + (track.playing ? Math.max(0, now - track.updatedAt) : 0));
  return (
    <div className="mt-4">
      <div className="h-1.5 overflow-hidden rounded-full bg-bg">
        <div className="h-full rounded-full bg-accent" style={{ width: `${(position / track.durationMs) * 100}%` }} />
      </div>
      <div className="digits mt-1 flex justify-between text-xs text-muted">
        <span>{minutes(position)}</span>
        <span>{minutes(track.durationMs)}</span>
      </div>
    </div>
  );
}
