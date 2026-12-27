import { ExternalLink, Maximize2, Minimize2, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { videoEmbed } from '../../shared/links';
import type { Video } from '../../shared/types';
import { Button, IconButton } from '../components/ui';
import { FloatingWindow } from './FloatingWindow';
import { SpotifyPlayer } from './SpotifyPlayer';
import { attempt, useSound } from './store';

/** Lives above all pages, so players keep going when the page changes. In Focus view (`quiet`) only a video stays, as YouTube requires. */
export function PlayerWindows({ quiet }: { quiet: boolean }) {
  const popOut = useSound((s) => s.popOut);
  const playing = useSound((s) => s.playing);
  return (
    <>
      {popOut && !quiet && (
        <FloatingWindow
          name="spotify"
          title="Spotify"
          size={{ width: 320, height: 236 }}
          actions={<IconButton label="Close Spotify window" className="size-8" onClick={() => useSound.getState().setPopOut(false)}><X size={16} /></IconButton>}
        >
          <div className="px-4 pt-1"><SpotifyPlayer /></div>
        </FloatingWindow>
      )}
      {playing && <VideoWindow video={playing.video} turn={playing.turn} />}
    </>
  );
}

const ORIGIN = 'https://www.youtube.com';
const PLAYING = 1;

function problemOf(code: number): string {
  if (code === 101 || code === 150) return 'This video cannot be played here. Its owner may have blocked playback outside YouTube.';
  if (code === 100) return 'This video was removed or is private.';
  return 'YouTube could not play this video here.';
}

function VideoWindow({ video, turn }: { video: Video; turn: number }) {
  const [minimised, setMinimised] = useState(false);
  const openInBrowser = () => void attempt(() => window.dusk.openVideoInBrowser(video.id));
  return (
    <FloatingWindow
      name="youtube"
      title={video.title}
      size={{ width: 480, height: 310 }}
      // YouTube does not allow players smaller than 200 by 200 pixels.
      minSize={{ width: 356, height: 242 }}
      minimised={minimised}
      actions={
        <>
          <IconButton label="Open in browser" className="size-8" onClick={openInBrowser}><ExternalLink size={15} /></IconButton>
          <IconButton label={minimised ? 'Restore video' : 'Minimise video'} className="size-8" onClick={() => setMinimised(!minimised)}>
            {minimised ? <Maximize2 size={15} /> : <Minimize2 size={15} />}
          </IconButton>
          <IconButton label="Close video" className="size-8" onClick={() => useSound.getState().closeVideo()}><X size={16} /></IconButton>
        </>
      }
    >
      <Player key={turn} video={video} onOpenInBrowser={openInBrowser} />
    </FloatingWindow>
  );
}

function Player({ video, onOpenInBrowser }: { video: Video; onOpenInBrowser: () => void }) {
  const frame = useRef<HTMLIFrameElement>(null);
  const [error, setError] = useState<number | null>(null);
  // Fixed for the life of this player: a new title must not reload the video.
  const [src] = useState(() => videoEmbed(video));

  useEffect(() => {
    let started = false;
    // Asks the player to report what it does, until it answers: it ignores requests while it is loading.
    const asking = setInterval(() => {
      frame.current?.contentWindow?.postMessage(JSON.stringify({ event: 'listening', id: 1, channel: 'widget' }), '*');
    }, 250);
    const onMessage = (e: MessageEvent) => {
      if (e.origin !== ORIGIN || e.source !== frame.current?.contentWindow || typeof e.data !== 'string') return;
      clearInterval(asking);
      let message: { event?: string; info?: unknown };
      try {
        message = JSON.parse(e.data) as typeof message;
      } catch {
        return;
      }
      if (message.event === 'onError') setError(Number(message.info));
      const state = message.event === 'onStateChange' ? message.info : (message.info as { playerState?: number } | null)?.playerState;
      if (state === PLAYING) {
        setError(null);
        if (!started) useSound.getState().videoStarted();
        started = true;
      }
    };
    window.addEventListener('message', onMessage);
    return () => {
      clearInterval(asking);
      window.removeEventListener('message', onMessage);
    };
  }, []);

  return (
    <div className="relative h-full bg-bg">
      <iframe
        ref={frame}
        title={video.title}
        src={src}
        allow="autoplay; encrypted-media; fullscreen; picture-in-picture"
        referrerPolicy="strict-origin-when-cross-origin"
        className="size-full"
      />
      {error !== null && (
        <div role="alert" className="absolute inset-0 grid place-content-center justify-items-center gap-4 bg-card p-6 text-center">
          <p className="max-w-xs">{problemOf(error)}</p>
          <Button onClick={onOpenInBrowser}><ExternalLink size={16} /> Open in browser</Button>
        </div>
      )}
    </div>
  );
}
