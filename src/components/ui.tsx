import { useEffect, useRef, type ButtonHTMLAttributes, type ReactNode, type Ref } from 'react';

const VARIANTS = {
  primary: 'bg-primary text-on-primary hover:brightness-95',
  secondary: 'bg-selected text-on-selected hover:brightness-110',
  quiet: 'text-muted hover:bg-raised hover:text-text',
  danger: 'bg-danger text-on-danger hover:brightness-95',
};

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & { ref?: Ref<HTMLButtonElement>; variant?: keyof typeof VARIANTS };

export function Button({ variant = 'secondary', className = '', ...props }: ButtonProps) {
  return (
    <button
      type="button"
      data-variant={variant}
      className={`inline-flex h-10 shrink-0 items-center justify-center gap-2 rounded-2xl px-4 font-display font-semibold whitespace-nowrap transition enabled:active:translate-y-0.5 enabled:active:scale-[0.97] disabled:opacity-50 ${VARIANTS[variant]} ${className}`}
      {...props}
    />
  );
}

export function IconButton({ label, className = '', ...props }: ButtonHTMLAttributes<HTMLButtonElement> & { label: string }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      className={`grid size-9 shrink-0 place-items-center rounded-xl text-muted transition enabled:active:translate-y-px enabled:active:scale-95 hover:bg-raised hover:text-text ${className}`}
      {...props}
    />
  );
}

interface DialogProps {
  title: string;
  children: ReactNode;
  actions: ReactNode;
  /** Leave out when the question must be answered. */
  onCancel?: () => void;
}

export function Dialog({ title, children, actions, onCancel }: DialogProps) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current;
    dialog?.showModal();
    dialog?.querySelector<HTMLElement>('[data-variant="primary"]')?.focus();
    return () => dialog?.close();
  }, []);
  return (
    <dialog
      ref={ref}
      aria-label={title}
      onCancel={(e) => {
        e.preventDefault();
        onCancel?.();
      }}
      // Chromium closes a dialog on a second Escape even when the first was refused.
      onKeyDown={(e) => {
        if (e.key === 'Escape' && !onCancel) e.preventDefault();
      }}
      className="m-auto w-full max-w-md rounded-2xl border border-raised bg-card p-6 text-text"
    >
      <h2 className="font-display text-2xl">{title}</h2>
      <div className="mt-2 text-muted">{children}</div>
      {actions && <div className="mt-6 flex flex-wrap justify-end gap-2">{actions}</div>}
    </dialog>
  );
}

export const inputClass =
  'h-11 w-full rounded-xl border border-raised bg-bg px-3.5 text-text placeholder:text-muted focus:border-accent';

export function Dot({ color, className = '' }: { color: string; className?: string }) {
  return <span aria-hidden className={`inline-block size-2.5 shrink-0 rounded-full ${className}`} style={{ background: color }} />;
}
