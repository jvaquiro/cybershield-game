import type { Control, Route, SubstationData } from '../data/schema';
import { assetRisk } from './risk';
import { deepestLevel, outcomeFor } from './simulation';

/**
 * Stage 2, 1 vs 1 in real time: the attacker launches intrusions (or feints) down the routes and
 * the defender raises controls in time. Pure and deterministic: time only moves through
 * advanceSiege, in fixed ticks, and every value is an integer.
 */

/**
 * Game balance only: these numbers pace the match and are NOT technical data of the substation
 * (that lives in subestacion.json). Energy values are in thousandths of a point.
 */
export interface SiegeConfig {
  tickMs: number;
  durationMs: number;
  /** The attacker wins when the blackout accumulates this much, in city % × ms. */
  blackoutLimit: number;
  /** City % that operators restore per tick. */
  restorePerTick: number;
  /** Time an intrusion needs to move one step along its route. */
  stepMs: number;
  /** Fraction of a step (in %) at which the attacker crosses the control point before the asset. */
  gatePercent: number;
  energyMax: number;
  energyStart: number;
  attackerRegenPerTick: number;
  defenderRegenPerTick: number;
  attackCost: number;
  feintCost: number;
  launchCooldownMs: number;
  controlCost: number;
  controlActiveMs: number;
  controlCooldownMs: number;
  /** Defender energy returned per asset that a block keeps safe: blocking early pays more. */
  refundPerSavedAsset: number;
  /** Parry: raised at most this long before the hit. Returns the whole control cost, and more. */
  perfectMs: number;
  /** Extra defender energy for a parry. */
  parryBonus: number;
  /** A parry lowers the control at once; it can be raised again after this long. */
  parryCooldownMs: number;
  /** A parry stops the attacker's energy regeneration for this long. */
  stunMs: number;
  /** A control that stopped nothing real (a whiff, or a feint) stays locked this much longer. */
  whiffLockMs: number;
  /** Taps from another device are judged by what that player saw, up to this far back. */
  maxLagMs: number;
  /** During the last surgeMs both sides regenerate surgeFactor times faster. */
  surgeMs: number;
  surgeFactor: number;
}

export const SIEGE_CONFIG: SiegeConfig = {
  tickMs: 50,
  durationMs: 60_000,
  blackoutLimit: 800_000,
  restorePerTick: 1,
  stepMs: 2_200,
  gatePercent: 60,
  energyMax: 10_000,
  energyStart: 5_000,
  attackerRegenPerTick: 40,
  defenderRegenPerTick: 40,
  attackCost: 4_000,
  feintCost: 2_000,
  launchCooldownMs: 500,
  controlCost: 4_000,
  controlActiveMs: 3_000,
  controlCooldownMs: 4_000,
  refundPerSavedAsset: 500,
  perfectMs: 400,
  parryBonus: 2_000,
  parryCooldownMs: 800,
  stunMs: 2_000,
  whiffLockMs: 1_500,
  maxLagMs: 200,
  surgeMs: 20_000,
  surgeFactor: 2,
};

export type IntrusionStatus = 'moving' | 'blocked' | 'faded' | 'breached';

export interface Intrusion {
  id: number;
  routeId: string;
  feint: boolean;
  launchedAt: number;
  /** Assets reached so far (first `reached` steps of the route). */
  reached: number;
  status: IntrusionStatus;
  /** Match time when it stopped moving, or null. */
  endedAt: number | null;
  /** Control that blocked it, or null. */
  controlId: string | null;
  /** Blocked at the last moment. */
  perfect: boolean;
  /** Parries in a row, counting this one (0 if it was not a parry). */
  combo: number;
  /** Energy the block returned to the defender. */
  refund: number;
}

export interface ControlState {
  /** Match time when it was last raised. */
  raisedAt: number;
  /** The control blocks while timeMs < activeUntil. */
  activeUntil: number;
  /** It can be raised again when timeMs >= readyAt. */
  readyAt: number;
  /** It stopped a real intrusion since it was raised. */
  hit: boolean;
  /** Match time of its last whiff, or null. */
  whiffAt: number | null;
}

export type SiegeWinner = 'defender' | 'attacker';

export interface SiegeState {
  timeMs: number;
  attackerEnergy: number;
  defenderEnergy: number;
  nextLaunchAt: number;
  /** The attacker regenerates no energy while timeMs < stunUntil. */
  stunUntil: number;
  /** Parries in a row now, the longest run, and the total. */
  combo: number;
  bestCombo: number;
  parries: number;
  intrusions: Intrusion[];
  controls: Record<string, ControlState>;
  /** City % without power right now. */
  cityOff: number;
  /** Blackout accumulated so far, in city % × ms. */
  blackout: number;
  winner: SiegeWinner | null;
}

export function createSiege(data: SubstationData, config: SiegeConfig = SIEGE_CONFIG): SiegeState {
  return {
    timeMs: 0,
    attackerEnergy: config.energyStart,
    defenderEnergy: config.energyStart,
    nextLaunchAt: 0,
    stunUntil: 0,
    combo: 0,
    bestCombo: 0,
    parries: 0,
    intrusions: [],
    controls: Object.fromEntries(
      data.controls.map((control) => [
        control.id,
        { raisedAt: -1, activeUntil: 0, readyAt: 0, hit: false, whiffAt: null },
      ]),
    ),
    cityOff: 0,
    blackout: 0,
    winner: null,
  };
}

function findRoute(data: SubstationData, routeId: string): Route {
  const route = data.routes.find((item) => item.id === routeId);
  if (!route) throw new Error(`Unknown route id: ${routeId}`);
  return route;
}

/** City % that goes off when an intrusion on this route has reached its first `reached` steps. */
function cityOffAfter(data: SubstationData, route: Route, reached: number): number {
  return outcomeFor(data, deepestLevel(data, route.steps.slice(0, reached)));
}

/** Step before which a feint vanishes: the first one that would hurt the city. */
export function feintEndStep(data: SubstationData, route: Route): number {
  const index = route.steps.findIndex((_, i) => cityOffAfter(data, route, i + 1) > 0);
  return index === -1 ? route.steps.length - 1 : index;
}

export function canLaunch(
  state: SiegeState,
  feint: boolean,
  config: SiegeConfig = SIEGE_CONFIG,
): boolean {
  return (
    state.winner === null &&
    state.timeMs >= state.nextLaunchAt &&
    state.attackerEnergy >= (feint ? config.feintCost : config.attackCost)
  );
}

/** Attacker action. Returns the same state when it is not allowed right now. */
export function launchIntrusion(
  data: SubstationData,
  state: SiegeState,
  routeId: string,
  feint: boolean,
  config: SiegeConfig = SIEGE_CONFIG,
): SiegeState {
  findRoute(data, routeId);
  if (!canLaunch(state, feint, config)) return state;
  return {
    ...state,
    attackerEnergy: state.attackerEnergy - (feint ? config.feintCost : config.attackCost),
    nextLaunchAt: state.timeMs + config.launchCooldownMs,
    intrusions: [
      ...state.intrusions,
      {
        id: state.intrusions.length,
        routeId,
        feint,
        launchedAt: state.timeMs,
        reached: 0,
        status: 'moving',
        endedAt: null,
        controlId: null,
        perfect: false,
        combo: 0,
        refund: 0,
      },
    ],
  };
}

export function canRaise(
  state: SiegeState,
  controlId: string,
  config: SiegeConfig = SIEGE_CONFIG,
): boolean {
  const control = state.controls[controlId];
  if (!control) throw new Error(`Unknown control id: ${controlId}`);
  return (
    state.winner === null &&
    state.timeMs >= control.readyAt &&
    state.defenderEnergy >= config.controlCost
  );
}

/** Match time at which an intrusion crosses the control point of a step. */
function gateTime(intrusion: Intrusion, step: number, config: SiegeConfig): number {
  return intrusion.launchedAt + (step + config.gatePercent / 100) * config.stepMs;
}

/** Stops an intrusion with a control, and pays the defender for it. */
function stopIntrusion(
  data: SubstationData,
  state: SiegeState,
  intrusion: Intrusion,
  controlId: string,
  timeMs: number,
  config: SiegeConfig,
): SiegeState {
  const route = findRoute(data, intrusion.routeId);
  const step = intrusion.reached;
  const control = state.controls[controlId]!;
  // Measured to the exact hit. Raises are rounded down to a tick, so allow one tick more: a raise
  // inside the window the player sees always counts.
  const early = gateTime(intrusion, step, config) - control.raisedAt;
  const perfect = !intrusion.feint && early < config.perfectMs + config.tickMs;
  let refund = 0;
  if (perfect) refund = config.controlCost + config.parryBonus;
  else if (!intrusion.feint) refund = config.refundPerSavedAsset * (route.steps.length - step);
  const combo = perfect ? state.combo + 1 : state.combo;
  return {
    ...state,
    defenderEnergy: Math.min(config.energyMax, state.defenderEnergy + refund),
    stunUntil: perfect ? timeMs + config.stunMs : state.stunUntil,
    combo,
    bestCombo: Math.max(state.bestCombo, combo),
    parries: state.parries + (perfect ? 1 : 0),
    controls: {
      ...state.controls,
      [controlId]: {
        ...control,
        hit: control.hit || !intrusion.feint,
        ...(perfect ? { activeUntil: timeMs, readyAt: timeMs + config.parryCooldownMs } : {}),
      },
    },
    intrusions: state.intrusions.map((item) =>
      item.id === intrusion.id
        ? {
            ...item,
            status: 'blocked' as const,
            endedAt: timeMs,
            controlId,
            perfect,
            combo: perfect ? combo : 0,
            refund,
          }
        : item,
    ),
  };
}

/**
 * Defender action. Returns the same state when it is not allowed right now.
 * @param seenAt match time the player was looking at when tapping, on a device with delay.
 */
export function raiseControl(
  data: SubstationData,
  state: SiegeState,
  controlId: string,
  seenAt: number = state.timeMs,
  config: SiegeConfig = SIEGE_CONFIG,
): SiegeState {
  if (!canRaise(state, controlId, config)) return state;
  const raisedAt = Math.min(Math.max(seenAt, state.timeMs - config.maxLagMs), state.timeMs);
  const activeUntil = state.timeMs + config.controlActiveMs;
  let next: SiegeState = {
    ...state,
    defenderEnergy: state.defenderEnergy - config.controlCost,
    controls: {
      ...state.controls,
      [controlId]: {
        ...state.controls[controlId]!,
        raisedAt,
        activeUntil,
        readyAt: activeUntil + config.controlCooldownMs,
        hit: false,
      },
    },
  };
  // On the player's screen the intrusion had not crossed the gate yet: the block counts.
  const control = data.controls.find((item) => item.id === controlId)!;
  for (const intrusion of state.intrusions) {
    if (intrusion.status !== 'moving') continue;
    const step = intrusion.reached;
    const crossedAt = gateTime(intrusion, step, config);
    const covered = control.blocks.some(
      (item) => item.routeId === intrusion.routeId && item.stepIndex === step,
    );
    if (covered && crossedAt >= raisedAt && crossedAt <= state.timeMs) {
      next = stopIntrusion(data, next, intrusion, controlId, state.timeMs, config);
    }
  }
  return next;
}

/** Active control that blocks this step, alphabetically first if several do. */
function blockingControl(
  data: SubstationData,
  state: SiegeState,
  routeId: string,
  stepIndex: number,
  timeMs: number,
): Control | undefined {
  return data.controls
    .filter(
      (control) =>
        timeMs < state.controls[control.id]!.activeUntil &&
        control.blocks.some((b) => b.routeId === routeId && b.stepIndex === stepIndex),
    )
    .sort((a, b) => (a.id < b.id ? -1 : 1))[0];
}

/** Controls that just went down without stopping anything real stay locked a bit longer. */
function applyWhiffs(state: SiegeState, timeMs: number, config: SiegeConfig): SiegeState {
  let next = state;
  for (const [id, control] of Object.entries(state.controls)) {
    const expired = control.activeUntil > state.timeMs && control.activeUntil <= timeMs;
    if (!expired || control.hit) continue;
    next = {
      ...next,
      combo: 0,
      controls: {
        ...next.controls,
        [id]: { ...control, readyAt: control.readyAt + config.whiffLockMs, whiffAt: timeMs },
      },
    };
  }
  return next;
}

function tick(data: SubstationData, before: SiegeState, config: SiegeConfig): SiegeState {
  const timeMs = before.timeMs + config.tickMs;
  const factor = timeMs > config.durationMs - config.surgeMs ? config.surgeFactor : 1;
  let state = applyWhiffs(before, timeMs, config);
  let cityOff = Math.max(0, state.cityOff - config.restorePerTick);

  for (const { id } of state.intrusions) {
    const intrusion = state.intrusions[id]!;
    if (intrusion.status !== 'moving') continue;
    const route = findRoute(data, intrusion.routeId);
    const step = intrusion.reached;
    const update = (changes: Partial<Intrusion>) => {
      state = {
        ...state,
        intrusions: state.intrusions.map((item) =>
          item.id === id ? { ...item, ...changes } : item,
        ),
      };
    };
    // At most one gate or asset is crossed per tick: both are many ticks apart.
    const gateAt = gateTime(intrusion, step, config);
    if (before.timeMs < gateAt && timeMs >= gateAt) {
      const control = blockingControl(data, state, route.id, step, timeMs);
      if (control) {
        state = stopIntrusion(data, state, intrusion, control.id, timeMs, config);
      } else if (intrusion.feint && step === feintEndStep(data, route)) {
        update({ status: 'faded', endedAt: timeMs });
      }
    } else if (timeMs >= intrusion.launchedAt + (step + 1) * config.stepMs) {
      const reached = step + 1;
      if (!intrusion.feint) cityOff = Math.max(cityOff, cityOffAfter(data, route, reached));
      if (reached < route.steps.length) {
        update({ reached });
      } else {
        update({ reached, status: 'breached', endedAt: timeMs });
        state = { ...state, combo: 0 };
      }
    }
  }

  const blackout = Math.min(config.blackoutLimit, state.blackout + cityOff * config.tickMs);
  let winner: SiegeWinner | null = null;
  if (blackout >= config.blackoutLimit) winner = 'attacker';
  else if (timeMs >= config.durationMs) winner = 'defender';
  const stunned = timeMs <= state.stunUntil;

  return {
    ...state,
    timeMs,
    attackerEnergy: Math.min(
      config.energyMax,
      state.attackerEnergy + (stunned ? 0 : config.attackerRegenPerTick * factor),
    ),
    defenderEnergy: Math.min(
      config.energyMax,
      state.defenderEnergy + config.defenderRegenPerTick * factor,
    ),
    cityOff,
    blackout,
    winner,
  };
}

/** Runs `ticks` fixed ticks; stops early when somebody wins. */
export function advanceSiege(
  data: SubstationData,
  state: SiegeState,
  ticks: number,
  config: SiegeConfig = SIEGE_CONFIG,
): SiegeState {
  let next = state;
  for (let i = 0; i < ticks && next.winner === null; i++) next = tick(data, next, config);
  return next;
}

export interface ControlReport {
  controlId: string;
  /** Real intrusions this control stopped. */
  blocks: number;
  /** Risk of the assets it kept out of reach in those intrusions. */
  riskAvoided: number;
}

export interface SiegeReport {
  /** Real intrusions that ended: blocked + breached. */
  attacks: number;
  blocked: number;
  breached: number;
  perfectBlocks: number;
  bestCombo: number;
  /** Feints that made the defender waste a control. */
  feintsBlocked: number;
  /** Risk of those intrusions with no controls, and with the defender's controls. */
  riskBefore: number;
  riskAfter: number;
  /** One entry per control, in data order. */
  controls: ControlReport[];
  /** Control that avoided the most risk (data order breaks ties), or null if none blocked. */
  bestControlId: string | null;
}

/** Match summary. Intrusions still moving when the match ended are left out. */
export function siegeReport(data: SubstationData, state: SiegeState): SiegeReport {
  const riskOf = new Map(data.assets.map((asset) => [asset.id, assetRisk(asset)]));
  const sumRisk = (ids: readonly string[]) =>
    ids.reduce((sum, id) => sum + (riskOf.get(id) ?? 0), 0);
  const real = state.intrusions.filter((i) => !i.feint && i.status !== 'moving');
  const controls = data.controls.map((control): ControlReport => {
    const stopped = real.filter((i) => i.controlId === control.id);
    return {
      controlId: control.id,
      blocks: stopped.length,
      riskAvoided: stopped.reduce(
        (sum, i) => sum + sumRisk(findRoute(data, i.routeId).steps.slice(i.reached)),
        0,
      ),
    };
  });
  const best = controls.reduce<ControlReport | null>(
    (top, item) => (item.blocks > 0 && (!top || item.riskAvoided > top.riskAvoided) ? item : top),
    null,
  );
  return {
    attacks: real.length,
    blocked: real.filter((i) => i.status === 'blocked').length,
    breached: real.filter((i) => i.status === 'breached').length,
    perfectBlocks: real.filter((i) => i.perfect).length,
    bestCombo: state.bestCombo,
    feintsBlocked: state.intrusions.filter((i) => i.feint && i.status === 'blocked').length,
    riskBefore: real.reduce((sum, i) => sum + sumRisk(findRoute(data, i.routeId).steps), 0),
    riskAfter: real.reduce(
      (sum, i) => sum + sumRisk(findRoute(data, i.routeId).steps.slice(0, i.reached)),
      0,
    ),
    controls,
    bestControlId: best?.controlId ?? null,
  };
}
