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
  /** Perfect block: raised at most this long before the hit. Returns the whole control cost. */
  perfectMs: number;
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
  perfectMs: 500,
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
}

export type SiegeWinner = 'defender' | 'attacker';

export interface SiegeState {
  timeMs: number;
  attackerEnergy: number;
  defenderEnergy: number;
  nextLaunchAt: number;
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
    intrusions: [],
    controls: Object.fromEntries(
      data.controls.map((control) => [control.id, { raisedAt: 0, activeUntil: 0, readyAt: 0 }]),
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

/** Defender action. Returns the same state when it is not allowed right now. */
export function raiseControl(
  state: SiegeState,
  controlId: string,
  config: SiegeConfig = SIEGE_CONFIG,
): SiegeState {
  if (!canRaise(state, controlId, config)) return state;
  const activeUntil = state.timeMs + config.controlActiveMs;
  return {
    ...state,
    defenderEnergy: state.defenderEnergy - config.controlCost,
    controls: {
      ...state.controls,
      [controlId]: {
        raisedAt: state.timeMs,
        activeUntil,
        readyAt: activeUntil + config.controlCooldownMs,
      },
    },
  };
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

function tick(data: SubstationData, state: SiegeState, config: SiegeConfig): SiegeState {
  const timeMs = state.timeMs + config.tickMs;
  const regen = timeMs > config.durationMs - config.surgeMs ? config.surgeFactor : 1;
  let defenderEnergy = state.defenderEnergy + config.defenderRegenPerTick * regen;
  let cityOff = Math.max(0, state.cityOff - config.restorePerTick);
  const gateMs = (config.stepMs * config.gatePercent) / 100;

  const intrusions = state.intrusions.map((intrusion): Intrusion => {
    if (intrusion.status !== 'moving') return intrusion;
    const route = findRoute(data, intrusion.routeId);
    // At most one gate or asset is crossed per tick: both are many ticks apart.
    const before = state.timeMs - intrusion.launchedAt;
    const after = timeMs - intrusion.launchedAt;
    const step = intrusion.reached;
    const gateAt = step * config.stepMs + gateMs;

    if (before < gateAt && after >= gateAt) {
      const control = blockingControl(data, state, route.id, step, timeMs);
      if (control) {
        // Measured to the exact hit. Raises are rounded down to a tick, so allow one tick more:
        // a raise inside the window the player sees always counts.
        const early = intrusion.launchedAt + gateAt - state.controls[control.id]!.raisedAt;
        const perfect = !intrusion.feint && early < config.perfectMs + config.tickMs;
        const saved = config.refundPerSavedAsset * (route.steps.length - step);
        let refund = 0;
        if (perfect) refund = Math.max(saved, config.controlCost);
        else if (!intrusion.feint) refund = saved;
        defenderEnergy += refund;
        return {
          ...intrusion,
          status: 'blocked',
          endedAt: timeMs,
          controlId: control.id,
          perfect,
          refund,
        };
      }
      if (intrusion.feint && step === feintEndStep(data, route)) {
        return { ...intrusion, status: 'faded', endedAt: timeMs };
      }
    }
    if (after >= (step + 1) * config.stepMs) {
      const reached = step + 1;
      if (!intrusion.feint) cityOff = Math.max(cityOff, cityOffAfter(data, route, reached));
      return reached === route.steps.length
        ? { ...intrusion, reached, status: 'breached', endedAt: timeMs }
        : { ...intrusion, reached };
    }
    return intrusion;
  });

  const blackout = Math.min(config.blackoutLimit, state.blackout + cityOff * config.tickMs);
  let winner: SiegeWinner | null = null;
  if (blackout >= config.blackoutLimit) winner = 'attacker';
  else if (timeMs >= config.durationMs) winner = 'defender';

  return {
    ...state,
    timeMs,
    attackerEnergy: Math.min(
      config.energyMax,
      state.attackerEnergy + config.attackerRegenPerTick * regen,
    ),
    defenderEnergy: Math.min(config.energyMax, defenderEnergy),
    intrusions,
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
