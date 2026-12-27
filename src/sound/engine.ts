import type { AmbientSound } from '../../shared/types';

const FADE_SECONDS = 0.25;

interface Voice {
  node: AudioWorkletNode;
  gain: GainNode;
}

let context: AudioContext | null = null;
let output: AudioNode | null = null;
let ready: Promise<void> | null = null;
const voices = new Map<AmbientSound, Voice>();
/** What should be playing. Checked again after loading, in case it changed meanwhile. */
const wanted = new Map<AmbientSound, number>();

// Hearing is not linear: squaring makes the slider feel even from end to end.
const toGain = (volume: number) => volume ** 2 * 1.8;

async function prepare(): Promise<AudioContext> {
  if (!context) {
    context = new AudioContext();
    // Keeps several loud sounds together from distorting.
    const limiter = new DynamicsCompressorNode(context, { threshold: -6, knee: 6, ratio: 12, attack: 0.005, release: 0.2 });
    limiter.connect(context.destination);
    output = limiter;
    ready = context.audioWorklet.addModule('/ambient-worklet.js');
  }
  await ready;
  if (context.state === 'suspended') await context.resume();
  return context;
}

/** Starts a sound, or changes its volume if it is already playing. */
export async function play(sound: AmbientSound, volume: number): Promise<void> {
  wanted.set(sound, volume);
  const audio = await prepare();
  const target = wanted.get(sound);
  if (target === undefined) return;
  let voice = voices.get(sound);
  if (!voice) {
    const node = new AudioWorkletNode(audio, 'ambient', {
      numberOfInputs: 0,
      outputChannelCount: [2],
      processorOptions: { sound },
    });
    const gain = new GainNode(audio, { gain: 0 });
    node.connect(gain).connect(output!);
    voice = { node, gain };
    voices.set(sound, voice);
  }
  voice.gain.gain.setTargetAtTime(toGain(target), audio.currentTime, FADE_SECONDS / 3);
}

export function stop(sound: AmbientSound): void {
  wanted.delete(sound);
  const voice = voices.get(sound);
  if (!voice || !context) return;
  voices.delete(sound);
  voice.gain.gain.setTargetAtTime(0, context.currentTime, FADE_SECONDS / 3);
  setTimeout(() => {
    voice.node.port.postMessage('stop');
    voice.node.disconnect();
    voice.gain.disconnect();
    if (voices.size === 0) void context?.suspend();
  }, FADE_SECONDS * 4000);
}
