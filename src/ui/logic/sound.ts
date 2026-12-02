import type { SiegeEvent } from './siege';

/** Sound effects synthesized in the browser: no audio files, works offline. */

const MUTED_KEY = 'cybershield.muted.v1';

let context: AudioContext | null = null;

function audio(): AudioContext | null {
  try {
    context ??= new AudioContext();
    // Browsers start it suspended until the first touch or key.
    if (context.state === 'suspended') void context.resume();
    return context;
  } catch {
    return null;
  }
}

interface Tone {
  from: number;
  to: number;
  seconds: number;
  type?: OscillatorType;
  gain?: number;
  delay?: number;
}

function tone(
  ctx: AudioContext,
  { from, to, seconds, type = 'sine', gain = 0.2, delay = 0 }: Tone,
) {
  const start = ctx.currentTime + delay;
  const oscillator = ctx.createOscillator();
  const volume = ctx.createGain();
  oscillator.type = type;
  oscillator.frequency.setValueAtTime(from, start);
  oscillator.frequency.exponentialRampToValueAtTime(to, start + seconds);
  volume.gain.setValueAtTime(gain, start);
  volume.gain.exponentialRampToValueAtTime(0.001, start + seconds);
  oscillator.connect(volume).connect(ctx.destination);
  oscillator.start(start);
  oscillator.stop(start + seconds);
}

// A feint sounds exactly like an attack: sound must not give it away.
const effects: Record<SiegeEvent, Tone[]> = {
  launch: [{ from: 220, to: 520, seconds: 0.18, type: 'sawtooth', gain: 0.08 }],
  raise: [{ from: 500, to: 900, seconds: 0.12, type: 'triangle' }],
  block: [
    { from: 900, to: 300, seconds: 0.15, type: 'square', gain: 0.1 },
    { from: 660, to: 660, seconds: 0.25, type: 'triangle', delay: 0.05 },
  ],
  perfect: [
    { from: 660, to: 660, seconds: 0.18, type: 'triangle' },
    { from: 880, to: 880, seconds: 0.18, type: 'triangle', delay: 0.1 },
    { from: 1320, to: 1320, seconds: 0.4, type: 'triangle', delay: 0.2 },
  ],
  fade: [{ from: 700, to: 120, seconds: 0.3, type: 'sine', gain: 0.12 }],
  whiff: [{ from: 180, to: 90, seconds: 0.22, type: 'square', gain: 0.07 }],
  breach: [
    { from: 160, to: 35, seconds: 0.8, type: 'sawtooth', gain: 0.25 },
    { from: 900, to: 60, seconds: 0.35, type: 'square', gain: 0.08 },
  ],
  surge: [
    { from: 440, to: 880, seconds: 0.3, type: 'sawtooth', gain: 0.1 },
    { from: 440, to: 880, seconds: 0.3, type: 'sawtooth', gain: 0.1, delay: 0.32 },
  ],
  heartbeat: [
    { from: 80, to: 45, seconds: 0.14, gain: 0.35 },
    { from: 70, to: 40, seconds: 0.16, gain: 0.25, delay: 0.2 },
  ],
  defenderWins: [523, 659, 784, 1047].map((from, i) => ({
    from,
    to: from,
    seconds: 0.35,
    type: 'triangle' as const,
    delay: i * 0.13,
  })),
  attackerWins: [392, 330, 262, 131].map((from, i) => ({
    from,
    to: from,
    seconds: 0.4,
    type: 'sawtooth' as const,
    gain: 0.12,
    delay: i * 0.18,
  })),
};

export function playSound(event: SiegeEvent): void {
  const ctx = audio();
  if (!ctx) return;
  for (const item of effects[event]) tone(ctx, item);
}

/** Storage can be blocked (private mode, file://): sound is then on by default. */
export function loadMuted(): boolean {
  try {
    return window.localStorage.getItem(MUTED_KEY) === '1';
  } catch {
    return false;
  }
}

export function saveMuted(muted: boolean): void {
  try {
    window.localStorage.setItem(MUTED_KEY, muted ? '1' : '0');
  } catch {
    // Blocked storage: the choice just lives for this match.
  }
}
