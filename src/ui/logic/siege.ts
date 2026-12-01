import type { SubstationData } from '../../data/schema';
import type { Intrusion, SiegeConfig, SiegeState } from '../../engine/siege';
import { segmentMidpoint, type MapLayout, type Point } from './mapLayout';

/** Keyboard fallback for the laptop: both players share it, one hand zone each. */
export const CONTROL_KEYS = ['1', '2', '3', '4', '5', '6'];
export const ATTACK_KEYS = ['i', 'o', 'p'];
export const FEINT_KEYS = ['k', 'l', 'm'];

export type SiegeAction =
  { type: 'raise'; controlId: string } | { type: 'launch'; routeId: string; feint: boolean };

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
