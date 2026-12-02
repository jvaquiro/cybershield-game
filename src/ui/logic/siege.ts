import type { SubstationData } from '../../data/schema';
import type { ControlState, Intrusion, SiegeConfig, SiegeState } from '../../engine/siege';
import { es } from '../../i18n/es';
import { segmentMidpoint, type MapLayout, type Point } from './mapLayout';

export const COUNTDOWN_FROM = 3;
export const COUNTDOWN_STEP_MS = 900;
/** The final position stays on screen this long before the result. */
export const END_PAUSE_MS = 2_600;

/** Keyboard fallback for the laptop: both players share it, one hand zone each. */
export const CONTROL_KEYS = ['1', '2', '3', '4', '5', '6'];
export const ATTACK_KEYS = ['i', 'o', 'p'];
export const FEINT_KEYS = ['k', 'l', 'm'];

export type SiegeAction =
  | { type: 'raise'; controlId: string; seenAt?: number }
  | { type: 'launch'; routeId: string; feint: boolean };

/** Action bound to a key, or null. */
export function actionForKey(data: SubstationData, rawKey: string): SiegeAction | null {
  const key = rawKey.toLowerCase();
  const control = data.controls[CONTROL_KEYS.indexOf(key)];
  if (control) return { type: 'raise', controlId: control.id };
  const attack = data.routes[ATTACK_KEYS.indexOf(key)];
  if (attack) return { type: 'launch', routeId: attack.id, feint: false };
  const feint = data.routes[FEINT_KEYS.indexOf(key)];
  if (feint) return { type: 'launch', routeId: feint.id, feint: true };
  return null;
}

function lerp(a: Point, b: Point, t: number): Point {
  return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t };
}

/**
 * Where an intrusion is drawn: entry point → gate → asset → gate → asset... The gate of each step
 * is the middle of its segment, crossed at the same moment the engine checks the controls.
 */
export function intrusionPosition(
  data: SubstationData,
  layout: MapLayout,
  intrusion: Intrusion,
  timeMs: number,
  config: SiegeConfig,
): Point {
  const route = data.routes.find((item) => item.id === intrusion.routeId);
  const routeLayout = layout.routes.find((item) => item.routeId === intrusion.routeId);
  if (!route || !routeLayout) throw new Error(`Unknown route id: ${intrusion.routeId}`);
  const center = (step: number): Point => {
    const box = layout.assets[route.steps[step]!]!;
    return { x: box.x, y: box.y };
  };
  if (intrusion.status === 'breached') return center(route.steps.length - 1);
  const step = intrusion.reached;
  const segment = routeLayout.segments[step]!;
  const gate = segmentMidpoint(segment);
  if (intrusion.status !== 'moving') return gate;

  const from = step === 0 ? segment.from : center(step - 1);
  const elapsed = timeMs - intrusion.launchedAt - step * config.stepMs;
  const fraction = Math.min(Math.max(elapsed / config.stepMs, 0), 1);
  const gateAt = config.gatePercent / 100;
  return fraction < gateAt
    ? lerp(from, gate, fraction / gateAt)
    : lerp(gate, center(step), (fraction - gateAt) / (1 - gateAt));
}

/** Route an intrusion has burned so far, from the entry point to where it is. */
export function intrusionTrail(
  data: SubstationData,
  layout: MapLayout,
  intrusion: Intrusion,
  timeMs: number,
  config: SiegeConfig,
): Point[] {
  const route = data.routes.find((item) => item.id === intrusion.routeId)!;
  const routeLayout = layout.routes.find((item) => item.routeId === intrusion.routeId)!;
  return [
    routeLayout.segments[0]!.from,
    ...route.steps.slice(0, intrusion.reached).map((id) => {
      const { x, y } = layout.assets[id]!;
      return { x, y };
    }),
    intrusionPosition(data, layout, intrusion, timeMs, config),
  ];
}

export interface Gate extends Point {
  key: string;
  controlId: string;
  routeId: string;
  stepIndex: number;
  /** Number shown on the map and on the defender's panel. */
  number: number;
}

/** Separation between gates that share a step (map units). */
const GATE_SPACING = 70;

/** One gate per control block; gates on the same step are placed side by side. */
export function computeGates(data: SubstationData, layout: MapLayout): Gate[] {
  const used = new Map<string, number>();
  return data.controls.flatMap((control, index) =>
    control.blocks.map(({ routeId, stepIndex }) => {
      const key = `${routeId}-${stepIndex}`;
      const taken = used.get(key) ?? 0;
      used.set(key, taken + 1);
      const route = layout.routes.find((item) => item.routeId === routeId)!;
      const mid = segmentMidpoint(route.segments[stepIndex]!);
      return {
        key: `${control.id}-${key}`,
        controlId: control.id,
        routeId,
        stepIndex,
        number: index + 1,
        x: mid.x + taken * GATE_SPACING,
        y: mid.y,
      };
    }),
  );
}

/** A gate warns this long before an intrusion crosses it. */
export const WARN_MS = 1_200;

/** Time until the closest intrusion crosses this gate, or null if none is within WARN_MS. */
export function approachTime(
  state: SiegeState,
  gate: Pick<Gate, 'routeId' | 'stepIndex'>,
  timeMs: number,
  config: SiegeConfig,
): number | null {
  const gateAt = (gate.stepIndex + config.gatePercent / 100) * config.stepMs;
  let closest: number | null = null;
  for (const item of state.intrusions) {
    if (item.status !== 'moving' || item.routeId !== gate.routeId) continue;
    const left = item.launchedAt + gateAt - timeMs;
    if (left > 0 && left <= WARN_MS && (closest === null || left < closest)) closest = left;
  }
  return closest;
}

/** Match time of the last breach, or null. */
export function lastBreachAt(state: SiegeState): number | null {
  return state.intrusions.reduce<number | null>(
    (last, item) =>
      item.status === 'breached' && (last === null || item.endedAt! > last) ? item.endedAt : last,
    null,
  );
}

const HIT_STOP_MS = 50;
const HIT_STOP_SPEED = 0.2;
const SLOW_MOTION_MS = 250;
const SLOW_MOTION_SPEED = 0.45;

/** A parry almost stops time, then plays in slow motion for a moment. */
export function matchSpeed(state: SiegeState): number {
  let age = Infinity;
  for (const item of state.intrusions) {
    if (item.perfect) age = Math.min(age, state.timeMs - item.endedAt!);
  }
  if (age < HIT_STOP_MS) return HIT_STOP_SPEED;
  return age < SLOW_MOTION_MS ? SLOW_MOTION_SPEED : 1;
}

export type SiegeEvent =
  | 'launch'
  | 'raise'
  | 'block'
  | 'perfect'
  | 'fade'
  | 'whiff'
  | 'breach'
  | 'surge'
  | 'heartbeat'
  | 'defenderWins'
  | 'attackerWins';

const HEARTBEAT_MS = 10_000;

/** What happened between two states of the same match (for sounds). */
export function siegeEvents(
  before: SiegeState,
  after: SiegeState,
  config: SiegeConfig,
): SiegeEvent[] {
  if (before === after) return [];
  const events: SiegeEvent[] = [];
  after.intrusions.forEach((item, i) => {
    const old = before.intrusions[i];
    if (!old) events.push('launch');
    if (item.status === (old?.status ?? 'moving')) return;
    if (item.status === 'blocked') events.push(item.perfect ? 'perfect' : 'block');
    else if (item.status === 'faded') events.push('fade');
    else if (item.status === 'breached') events.push('breach');
  });
  for (const [id, control] of Object.entries(after.controls)) {
    const old = before.controls[id];
    if (control.raisedAt !== old?.raisedAt) events.push('raise');
    if (control.whiffAt !== old?.whiffAt) events.push('whiff');
  }
  const left = (state: SiegeState) => config.durationMs - state.timeMs;
  if (left(before) > config.surgeMs && left(after) <= config.surgeMs) events.push('surge');
  if (after.winner !== null && before.winner === null) {
    events.push(after.winner === 'defender' ? 'defenderWins' : 'attackerWins');
  } else if (
    left(after) <= HEARTBEAT_MS &&
    Math.ceil(left(after) / 1000) !== Math.ceil(left(before) / 1000)
  ) {
    events.push('heartbeat');
  }
  return events;
}

/** A whiff is shown on the gate for this long. */
export const WHIFF_MS = 900;

export function whiffed(control: ControlState, timeMs: number): boolean {
  return control.whiffAt !== null && timeMs - control.whiffAt < WHIFF_MS;
}

/** How long a finished intrusion stays on the map, with its result. */
export const LINGER_MS = 1_200;

/** Intrusions to draw now: the moving ones and those that just ended. */
export function visibleIntrusions(state: SiegeState): Intrusion[] {
  return state.intrusions.filter(
    (item) => item.endedAt === null || state.timeMs - item.endedAt < LINGER_MS,
  );
}

/** Assets shown as compromised: those held by a visible intrusion that was not stopped. */
export function compromisedAssets(data: SubstationData, state: SiegeState): Set<string> {
  const ids = new Set<string>();
  for (const item of visibleIntrusions(state)) {
    if (item.status !== 'moving' && item.status !== 'breached') continue;
    const route = data.routes.find((r) => r.id === item.routeId)!;
    route.steps.slice(0, item.reached).forEach((id) => ids.add(id));
  }
  return ids;
}

/** Share of the city's energy that was delivered during the match (0–100, rounded). */
export function energyDelivered(state: SiegeState): number {
  return state.timeMs === 0 ? 100 : Math.round(100 - state.blackout / state.timeMs);
}

/** Endurance left before the attacker wins (0–100). */
export function enduranceLeft(state: SiegeState, config: SiegeConfig): number {
  return 100 - (state.blackout / config.blackoutLimit) * 100;
}

/** Caption of a finished intrusion. */
export function endLabel(intrusion: Intrusion): string {
  const { status, perfect, combo } = intrusion;
  if (status === 'moving') return '';
  if (!perfect) return es.siege.ends[status];
  return combo > 1 ? es.siege.combo(combo) : es.siege.ends.perfect;
}
