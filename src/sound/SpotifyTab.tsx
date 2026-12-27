import { ListMusic, PictureInPicture2, X } from 'lucide-react';
import { useState } from 'react';
import type { Playlist } from '../../shared/types';
import { Button, IconButton, inputClass } from '../components/ui';
import { RemoveDialog } from './RemoveDialog';
import { SpotifyPlayer } from './SpotifyPlayer';
import { attempt, useSound } from './store';

export function SpotifyTab() {
  const popOut = useSound((s) => s.popOut);
  const playlists = useSound((s) => s.playlists);
  const { setPopOut, refreshLists } = useSound.getState();
  const [link, setLink] = useState('');
  /** Set when the name could not be looked up and must be typed. */
  const [name, setName] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [removing, setRemoving] = useState<Playlist | null>(null);

  const add = async () => {
    setBusy(true);
    await attempt(async () => {
      const added = await window.dusk.addPlaylist(link, name ?? '');
      if (!added) return setName('');
      setLink('');
      setName(null);
      await refreshLists();
    });
    setBusy(false);
  };

  return (
    <div className="grid grid-cols-1 gap-5">
      {popOut ? (
        <div className="flex items-center justify-between gap-3">
          <p className="text-muted">The player is in its own window.</p>
          <Button onClick={() => setPopOut(false)}>Bring it back</Button>
        </div>
      ) : (
        <div className="relative">
          <SpotifyPlayer />
          <IconButton label="Pop out the player" className="absolute right-0 bottom-0" onClick={() => setPopOut(true)}>
            <PictureInPicture2 size={17} />
          </IconButton>
        </div>
      )}
      <section aria-label="Favourite playlists">
        <h3 className="mb-2 text-sm text-muted">Favourite playlists</h3>
        <ul className="mb-2">
          {playlists.map((p) => (
            <li key={p.id} className="group flex items-center rounded-lg transition hover:bg-bg">
              <button
                type="button"
                title="Open in Spotify"
                onClick={() => void attempt(() => window.dusk.openSpotify(p.id))}
                className="flex h-9 min-w-0 flex-1 items-center gap-2.5 rounded-lg px-2 text-left"
              >
                <ListMusic size={16} className="shrink-0 text-muted" />
                <span className="truncate">{p.title}</span>
              </button>
              <IconButton label={`Remove ${p.title}`} className="size-8 opacity-0 group-hover:opacity-100 focus-visible:opacity-100" onClick={() => setRemoving(p)}><X size={15} /></IconButton>
            </li>
          ))}
        </ul>
        <form
          className="grid gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            void add();
          }}
        >
          <div className="flex gap-2">
            <input
              aria-label="Spotify link"
              className={`${inputClass} h-10!`}
              placeholder="Paste a Spotify link"
              value={link}
              onChange={(e) => {
                setLink(e.target.value);
                setName(null);
              }}
            />
            {name === null && <Button type="submit" disabled={!link.trim() || busy}>Add</Button>}
          </div>
          {name !== null && (
            <div className="grid gap-1.5">
              <label htmlFor="playlist-name" className="text-sm text-muted">Its name could not be found. Type one:</label>
              <div className="flex gap-2">
                <input id="playlist-name" autoFocus className={`${inputClass} h-10!`} maxLength={100} value={name} onChange={(e) => setName(e.target.value)} />
                <Button type="submit" disabled={!name.trim() || busy}>Add</Button>
              </div>
            </div>
          )}
        </form>
      </section>
      {removing && (
        <RemoveDialog
          name={removing.title}
          onCancel={() => setRemoving(null)}
          onRemove={() => {
            setRemoving(null);
            void attempt(async () => {
              await window.dusk.removePlaylist(removing.id);
              await refreshLists();
            });
          }}
        />
      )}
    </div>
  );
}
