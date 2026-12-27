import { useEffect, useRef, useState, type PointerEvent, type ReactNode } from 'react';

export interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}

const HEADER = 40;
/** Space kept free for the sound bar. */
const BAR = 64;
const EDGE = 8;

const clamp = (v: number, min: number, max: number) => Math.max(min, Math.min(v, Math.max(min, max)));

/** Keeps the whole window reachable, also after the app window shrinks. */
function fit(r: Rect, min: { width: number; height: number }): Rect {
  const width = clamp(r.width, min.width, innerWidth - 2 * EDGE);
  const height = clamp(r.height, min.height, innerHeight - BAR - EDGE);
  return {
    width,
    height,
    x: clamp(r.x, EDGE, innerWidth - width - EDGE),
    y: clamp(r.y, EDGE, innerHeight - BAR - height),
  };
}

const corner = (size: { width: number; height: number }): Rect => ({ ...size, x: innerWidth, y: innerHeight });

function stored(key: string): Rect | null {
  try {
    const r = JSON.parse(localStorage.getItem(key) ?? 'null') as Rect | null;
    return r && [r.x, r.y, r.width, r.height].every(Number.isFinite) ? r : null;
  } catch {
    return null;
  }
}

interface Props {
  name: string;
  title: string;
  /** Total size, including the title bar. */
  size: { width: number; height: number };
  /** Smallest size when it can be resized. Leave out for a fixed size. */
  minSize?: { width: number; height: number };
  /** Shrinks to the smallest size in the corner. The previous place comes back afterwards. */
  minimised?: boolean;
  actions: ReactNode;
  children: ReactNode;
}

export function FloatingWindow({ name, title, size, minSize, minimised = false, actions, children }: Props) {
  const key = `window-${name}`;
  const min = minSize ?? size;
  const [rect, setRect] = useState(() => fit(minSize ? (stored(key) ?? corner(size)) : { ...(stored(key) ?? corner(size)), ...size }, min));
  const [small, setSmall] = useState<Rect | null>(null);
  const [moving, setMoving] = useState(false);
  const drag = useRef<{ kind: 'move' | 'resize'; x: number; y: number; from: Rect } | null>(null);

  const [, redraw] = useState(0);
  useEffect(() => {
    const onResize = () => redraw((n) => n + 1);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  const shown = minimised ? fit(small ?? corner(min), min) : fit(rect, min);
  const place = (r: Rect) => {
    const next = fit(r, min);
    if (minimised) return setSmall(next);
    setRect(next);
    localStorage.setItem(key, JSON.stringify(next));
  };

  const start = (kind: 'move' | 'resize') => (e: PointerEvent<HTMLElement>) => {
    if (e.button !== 0 || (e.target as Element).closest('button')) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = { kind, x: e.clientX, y: e.clientY, from: shown };
    setMoving(true);
  };
  const move = (e: PointerEvent) => {
    const d = drag.current;
    if (!d) return;
    const dx = e.clientX - d.x;
    const dy = e.clientY - d.y;
    if (d.kind === 'move') place({ ...d.from, x: d.from.x + dx, y: d.from.y + dy });
    else {
      place({
        ...d.from,
        width: Math.min(d.from.width + dx, innerWidth - EDGE - d.from.x),
        height: Math.min(d.from.height + dy, innerHeight - BAR - d.from.y),
      });
    }
  };
  const end = () => {
    drag.current = null;
    setMoving(false);
  };
  const handlers = { onPointerMove: move, onPointerUp: end, onPointerCancel: end };

  return (
    <section
      aria-label={title}
      className="fixed z-30 flex flex-col overflow-hidden rounded-2xl border border-raised bg-card shadow-xl shadow-black/30"
      style={{ left: shown.x, top: shown.y, width: shown.width, height: shown.height }}
    >
      <header
        tabIndex={0}
        aria-label={`Move ${title} with the arrow keys`}
        onPointerDown={start('move')}
        {...handlers}
        onKeyDown={(e) => {
          if (e.target !== e.currentTarget) return;
          const step = { ArrowLeft: [-24, 0], ArrowRight: [24, 0], ArrowUp: [0, -24], ArrowDown: [0, 24] }[e.key];
          if (!step) return;
          e.preventDefault();
          place({ ...shown, x: shown.x + step[0]!, y: shown.y + step[1]! });
        }}
        className={`flex shrink-0 touch-none items-center gap-1 pr-1 pl-4 -outline-offset-2 ${moving ? 'cursor-grabbing' : 'cursor-grab'}`}
        style={{ height: HEADER }}
      >
        <span className="min-w-0 flex-1 truncate text-sm font-medium" title={title}>{title}</span>
        {actions}
      </header>
      {/* While dragging, the video must not swallow the pointer. */}
      <div className={`min-h-0 flex-1 ${moving ? 'pointer-events-none' : ''}`}>{children}</div>
      {minSize && !minimised && (
        <div aria-hidden onPointerDown={start('resize')} {...handlers} className="group absolute right-0 bottom-0 size-5 cursor-nwse-resize touch-none">
          <span className="absolute right-1 bottom-1 size-2.5 rounded-br-md border-r-2 border-b-2 border-muted group-hover:border-text" />
        </div>
      )}
    </section>
  );
}
