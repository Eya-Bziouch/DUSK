import { Bookmark, ListVideo, Play, X } from 'lucide-react';
import { useState } from 'react';
import type { Video } from '../../shared/types';
import { Button, IconButton, inputClass } from '../components/ui';
import { RemoveDialog } from './RemoveDialog';
import { attempt, useSound } from './store';

export function YouTubeTab() {
  const videos = useSound((s) => s.videos);
  const playingId = useSound((s) => s.playing?.video.id);
  const { playLink, replay, refreshLists } = useSound.getState();
  const [link, setLink] = useState('');
  const [busy, setBusy] = useState(false);
  const [removing, setRemoving] = useState<Video | null>(null);

  const change = (work: () => Promise<unknown>) =>
    void attempt(async () => {
      await work();
      await refreshLists();
    });

  const list = (title: string, items: Video[]) =>
    items.length > 0 && (
      <section aria-label={title}>
        <h3 className="mb-1 text-sm text-muted">{title}</h3>
        <ul>
          {items.map((v) => (
            <li key={v.id} className={`group flex items-center rounded-lg transition hover:bg-bg ${v.id === playingId ? 'bg-bg' : ''}`}>
              <button type="button" onClick={() => void replay(v)} className="flex h-9 min-w-0 flex-1 items-center gap-2.5 rounded-lg px-2 text-left" title={v.title}>
                {v.listId ? <ListVideo size={16} className="shrink-0 text-muted" /> : <Play size={16} className="shrink-0 text-muted" />}
                <span className="truncate">{v.title}</span>
              </button>
              <IconButton
                label={v.saved ? `Unsave ${v.title}` : `Save ${v.title}`}
                aria-pressed={v.saved}
                className="size-8"
                onClick={() => change(() => window.dusk.setVideoSaved(v.id, !v.saved))}
              >
                <Bookmark size={15} fill={v.saved ? 'currentColor' : 'none'} />
              </IconButton>
              <IconButton label={`Remove ${v.title}`} className="size-8" onClick={() => setRemoving(v)}><X size={15} /></IconButton>
            </li>
          ))}
        </ul>
      </section>
    );

  return (
    <div className="grid grid-cols-1 gap-4">
      <form
        className="flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          setBusy(true);
          void playLink(link).then((ok) => {
            if (ok) setLink('');
            setBusy(false);
          });
        }}
      >
        <input aria-label="YouTube link" className={`${inputClass} h-10!`} placeholder="Paste a YouTube link" value={link} onChange={(e) => setLink(e.target.value)} />
        <Button type="submit" disabled={!link.trim() || busy}>Play</Button>
      </form>
      {videos.length === 0 && <p className="text-muted">Videos and playlists you play are kept here, so you can start them again.</p>}
      {list('Saved', videos.filter((v) => v.saved))}
      {list('Recent', videos.filter((v) => !v.saved))}
      {removing && (
        <RemoveDialog
          name={removing.title}
          onCancel={() => setRemoving(null)}
          onRemove={() => {
            setRemoving(null);
            change(() => window.dusk.removeVideo(removing.id));
          }}
        />
      )}
    </div>
  );
}
