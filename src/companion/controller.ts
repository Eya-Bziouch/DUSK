import { Animator } from './animator';
import { advance, begin, react, resume, wake, WATER_TEXT, wakeAt, type Action, type Brain, type World } from './brain';

export interface View {
  world: World;
  music: boolean;
  night: boolean;
  /** Reduced motion: only the resting poses. */
  still: boolean;
  /** Speech bubbles are allowed. */
  bubbles: boolean;
}

export const BUBBLE_MS = 7000;
const CEREMONIES: readonly Action[] = ['start', 'celebrate'];

/** Joins the behaviour to the drawing. It sleeps between two events, and completely while the window is hidden. */
export class Controller {
  private readonly animator: Animator;
  private brain: Brain | null = null;
  private view: View | null = null;
  private current: { action: Action; until: number } | null = null;
  private timer: ReturnType<typeof setTimeout> | undefined;
  private bubble: ReturnType<typeof setTimeout> | undefined;

  constructor(box: HTMLElement, private readonly say: (text: string | null) => void, private readonly onAction: (action: Action) => void) {
    this.animator = new Animator(box);
    document.addEventListener('visibilitychange', this.onVisibility);
  }

  /** `first` is the mood to begin from, when something should be seen to happen. */
  update(view: View, first = view.world.mood): void {
    const before = this.view;
    this.view = view;
    this.brain ??= wake({ ...view.world, mood: first }, Date.now());
    if (view.still && !before?.still) this.animator.stop();
    if (!before || before.world.mood !== view.world.mood || before.night !== view.night || before.still !== view.still) {
      this.animator.rest(view.world.mood, view.night, before !== null && !view.still);
    }
    if (!view.bubbles) this.hush();
    this.animator.breathe(!view.still);
    this.animator.nod(view.music && !view.still && view.world.mood !== 'done');
    if (before && before.world.pace !== view.world.pace) this.brain = resume(this.brain, view.world, Date.now());
    if (document.hidden) this.animator.freeze();
    else this.step();
  }

  /** Answers a click with one of the small reactions. */
  pet(): void {
    if (!this.brain || !this.view || this.view.still) return;
    const now = Date.now();
    if (this.current && now < this.current.until && CEREMONIES.includes(this.current.action)) return;
    const { brain, action } = react(this.brain, this.view.world, now);
    this.brain = brain;
    this.perform(action);
    this.schedule();
  }

  /** Plays an action now. Only the preview page asks for this. */
  play(action: Action): void {
    if (!this.brain || !this.view) return;
    if (action === 'yawn') this.speak(WATER_TEXT);
    if (this.view.still) return;
    this.brain = begin(this.brain, action, this.view.world, Date.now());
    this.perform(action);
    this.schedule();
  }

  destroy(): void {
    document.removeEventListener('visibilitychange', this.onVisibility);
    clearTimeout(this.timer);
    clearTimeout(this.bubble);
    this.animator.stop();
  }

  private step(): void {
    const { brain, cues } = advance(this.brain!, this.view!.world, Date.now());
    this.brain = brain;
    for (const cue of cues) {
      if (cue.type === 'say') this.speak(cue.text);
      // Without movement it still counts as done, so a reminder is not given twice.
      else if (this.view!.still) {
        if (cue.type === 'action') this.onAction(cue.action);
      } else if (cue.type === 'blink') this.animator.blink(cue.twice);
      else this.perform(cue.action);
    }
    this.schedule();
  }

  private schedule(): void {
    clearTimeout(this.timer);
    if (document.hidden) return;
    this.timer = setTimeout(() => this.step(), Math.max(20, wakeAt(this.brain!, this.view!.world) - Date.now()));
  }

  private perform(action: Action): void {
    this.current = { action, until: this.brain!.busyUntil };
    this.animator.play(action, this.view!.night);
    this.onAction(action);
  }

  private speak(text: string): void {
    if (!this.view!.bubbles) return;
    clearTimeout(this.bubble);
    this.say(text);
    this.bubble = setTimeout(() => this.say(null), BUBBLE_MS);
  }

  private hush(): void {
    clearTimeout(this.bubble);
    this.say(null);
  }

  private readonly onVisibility = () => {
    if (!this.brain || !this.view) return;
    if (document.hidden) {
      clearTimeout(this.timer);
      this.animator.freeze();
    } else {
      this.animator.thaw();
      this.brain = resume(this.brain, this.view.world, Date.now());
      this.schedule();
    }
  };
}
