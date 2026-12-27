import { X } from 'lucide-react';
import { useEffect } from 'react';
import { useApp } from '../state/app';
import { IconButton } from './ui';

export function Toast() {
  const toast = useApp((s) => s.toast);
  const { dismissToast, notify } = useApp.getState();
  useEffect(() => {
    if (!toast) return;
    const id = setTimeout(dismissToast, toast.undo || toast.error ? 10_000 : 4_000);
    return () => clearTimeout(id);
  }, [toast, dismissToast]);
  if (!toast) return null;
  return (
    <div
      role={toast.error ? 'alert' : 'status'}
      className="fixed bottom-6 left-1/2 z-10 flex max-w-lg -translate-x-1/2 items-center gap-3 rounded-2xl border border-raised bg-card py-2 pr-2 pl-5 shadow-lg shadow-black/20"
    >
      <span className={toast.error ? 'text-danger' : ''}>{toast.message}</span>
      {toast.undo && (
        <button
          type="button"
          className="h-9 rounded-lg px-3 font-semibold hover:bg-raised"
          onClick={() => {
            dismissToast();
            toast.undo?.().catch((e: unknown) => notify(String(e), { error: true }));
          }}
        >
          Undo
        </button>
      )}
      <IconButton label="Dismiss" onClick={dismissToast}><X size={16} /></IconButton>
    </div>
  );
}
