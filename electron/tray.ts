import { Menu, Tray, type MenuItemConstructorOptions } from 'electron';
import { APP_NAME } from '../shared/app';
import { formatClock, formatRemaining } from '../shared/time';
import { phaseOf } from '../shared/timer';
import type { TimerState } from '../shared/types';

interface Actions {
  state(): TimerState;
  open(): void;
  /** Pauses, or continues after a pause or a break. */
  toggle(): void;
  stop(): void;
  quit(): void;
}

const LABELS = { stopwatch: '', focus: 'Focus', break: 'Break', breakOver: 'Break is over', countdown: '', timeUp: 'Time is up' };
/** Windows cuts longer tooltips. */
const MAX_TOOLTIP = 127;

/** What the tray says about the session, for example "Focus 00:24:10, Indexes (paused)". */
export function trayText({ active }: TimerState, now: number): string {
  if (!active) return 'No session';
  const { name, ms } = phaseOf(active, now);
  const time = name === 'stopwatch' ? formatClock(ms) : formatRemaining(ms);
  const paused = active.status !== 'running' && name !== 'break' && name !== 'breakOver' && name !== 'timeUp';
  return `${LABELS[name]} ${time}, ${active.topicName}${paused ? ' (paused)' : ''}`.trim();
}

export function trayMenu(actions: Actions, now: number): MenuItemConstructorOptions[] {
  const state = actions.state();
  const { active } = state;
  const items: MenuItemConstructorOptions[] = [{ label: `Open ${APP_NAME}`, click: actions.open }, { type: 'separator' }];
  if (active) {
    const { name } = phaseOf(active, now);
    const toggle = { stopwatch: 'Pause', focus: 'Pause', countdown: 'Pause', break: 'Skip the break', breakOver: 'Start the next focus', timeUp: '' }[name];
    // `&` would underline the next letter.
    items.push({ label: trayText(state, now).replaceAll('&', '&&'), enabled: false });
    // These questions can only be answered in the window.
    if (!state.needsRecovery && !state.gap) {
      if (toggle) items.push({ label: toggle === 'Pause' && active.status !== 'running' ? 'Resume' : toggle, click: actions.toggle });
      items.push({ label: 'Stop and write note', click: actions.stop });
    }
    items.push({ type: 'separator' });
  }
  items.push({ label: 'Quit', click: actions.quit });
  return items;
}

/** The icon next to the clock. Its tooltip follows the timer. */
export class AppTray {
  private readonly tray: Tray;
  private readonly actions: Actions;
  private readonly timer: NodeJS.Timeout;

  constructor(icon: string, actions: Actions) {
    this.actions = actions;
    this.tray = new Tray(icon);
    this.tray.on('click', actions.open);
    // Built when it opens, so it shows the time at that moment.
    this.tray.on('right-click', () => this.tray.popUpContextMenu(Menu.buildFromTemplate(trayMenu(actions, Date.now()))));
    this.timer = setInterval(() => this.update(), 1000);
    this.update();
  }

  private update(): void {
    const state = this.actions.state();
    const text = state.active ? `${APP_NAME}: ${trayText(state, Date.now())}` : APP_NAME;
    this.tray.setToolTip(text.slice(0, MAX_TOOLTIP));
  }

  close(): void {
    clearInterval(this.timer);
    this.tray.destroy();
  }
}
