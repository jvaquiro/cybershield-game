import { describe, expect, it } from 'vitest';
import {
  advanceSiege,
  canLaunch,
  canRaise,
  createSiege,
  feintEndStep,
  launchIntrusion,
  raiseControl,
  SIEGE_CONFIG as cfg,
  siegeReport,
  type SiegeState,
} from '../siege';
import { placeholder as data } from './fixtures';

const run = (state: SiegeState, ms: number) =>
  advanceSiege(data, state, Math.ceil(ms / cfg.tickMs));
const attack = (state: SiegeState, routeId: string, feint = false) =>
  launchIntrusion(data, state, routeId, feint);
/** Time (from launch) at which an intrusion crosses the gate of a step. */
const gateTime = (step: number) => (step + cfg.gatePercent / 100) * cfg.stepMs;

/** Launches on a route and raises `controlId` just before the given gate. */
function blockAt(routeId: string, controlId: string, step: number, feint = false) {
  let state = attack(createSiege(data), routeId, feint);
  state = run(state, gateTime(step) - 800);
  state = raiseControl(data, state, controlId);
  return run(state, 1000);
}

describe('siege: intrusions', () => {
  it('an undefended intrusion reaches the process level and turns the city off', () => {
    const state = run(attack(createSiege(data), 'local'), 3 * cfg.stepMs);
    expect(state.intrusions[0]).toMatchObject({ status: 'breached', reached: 3, controlId: null });
    expect(state.cityOff).toBe(100);
  });

  it('operators restore power after a breach', () => {
    const breached = run(attack(createSiege(data), 'local'), 3 * cfg.stepMs);
    const later = run(breached, 1000);
    expect(later.cityOff).toBe(100 - (1000 / cfg.tickMs) * cfg.restorePerTick);
    expect(later.blackout).toBeGreaterThan(breached.blackout);
  });

  it('is blocked at the entry, with no asset reached', () => {
    const state = blockAt('local', 'usb-policy', 0);
    expect(state.intrusions[0]).toMatchObject({
      status: 'blocked',
      reached: 0,
      controlId: 'usb-policy',
    });
    expect(state.blackout).toBe(0);
  });

  it('is blocked late: the IED is reached, the breakers are not', () => {
    const state = blockAt('remote', 'dual-auth', 3);
    expect(state.intrusions[0]).toMatchObject({ status: 'blocked', reached: 3 });
    expect(state.blackout).toBeGreaterThan(0);
  });

  it('a control of another route does not stop it', () => {
    let state = raiseControl(data, attack(createSiege(data), 'local'), 'segmentation');
    state = run(state, 3 * cfg.stepMs);
    expect(state.intrusions[0]!.status).toBe('breached');
  });

  it('a control that expired before the gate does not stop it', () => {
    const early = raiseControl(data, attack(createSiege(data), 'remote'), 'segmentation');
    const state = run(early, gateTime(1) + 500);
    expect(cfg.controlActiveMs).toBeLessThan(gateTime(1));
    expect(state.intrusions[0]!.status).toBe('moving');
  });

  it('a feint vanishes before hurting the city', () => {
    const remote = data.routes.find((r) => r.id === 'remote')!;
    expect(feintEndStep(data, remote)).toBe(remote.steps.indexOf('ied'));
    const state = run(attack(createSiege(data), 'remote', true), 5 * cfg.stepMs);
    expect(state.intrusions[0]).toMatchObject({ status: 'faded', reached: 2 });
    expect(state.blackout).toBe(0);
  });
});

describe('siege: energy', () => {
  it('actions cost energy and are ignored without enough of it', () => {
    const start = { ...createSiege(data), attackerEnergy: cfg.attackCost };
    const launched = attack(start, 'remote');
    expect(launched.attackerEnergy).toBe(0);
    const waited = { ...launched, nextLaunchAt: 0 };
    expect(canLaunch(waited, true)).toBe(false);
    expect(attack(waited, 'local', true)).toBe(waited);

    const poor = { ...createSiege(data), defenderEnergy: cfg.controlCost - 1 };
    expect(raiseControl(data, poor, 'usb-policy')).toBe(poor);
  });

  it('launches have a cooldown', () => {
    const rich = { ...createSiege(data), attackerEnergy: cfg.energyMax };
    const once = attack(rich, 'remote');
    expect(attack(once, 'local')).toBe(once);
    expect(canLaunch(run(once, cfg.launchCooldownMs), false)).toBe(true);
  });

  it('a control that stopped nothing recharges, with the whiff lock', () => {
    const rich = { ...createSiege(data), defenderEnergy: cfg.energyMax };
    const raised = raiseControl(data, rich, 'usb-policy');
    const total = cfg.controlActiveMs + cfg.controlCooldownMs;
    expect(canRaise(run(raised, total + cfg.whiffLockMs - cfg.tickMs), 'usb-policy')).toBe(false);
    expect(canRaise(run(raised, total + cfg.whiffLockMs), 'usb-policy')).toBe(true);
  });

  it('blocking earlier returns more energy; blocking a feint returns none', () => {
    const spent = (step: number, control: string, route: string, feint: boolean) => {
      // Defender energy right after the block, minus the natural regeneration.
      const state = blockAt(route, control, step, feint);
      const regen = (state.timeMs / cfg.tickMs) * cfg.defenderRegenPerTick;
      return state.defenderEnergy - regen;
    };
    const feint = spent(1, 'firmware-check', 'local', true);
    const late = spent(1, 'firmware-check', 'local', false);
    const early = spent(0, 'usb-policy', 'local', false);
    expect(late - feint).toBe(2 * cfg.refundPerSavedAsset);
    expect(early - feint).toBe(3 * cfg.refundPerSavedAsset);
  });

  it('never goes over the maximum, and the final surge speeds it up', () => {
    const full = run(createSiege(data), 30_000);
    expect(full.attackerEnergy).toBe(cfg.energyMax);
    const surge = { ...createSiege(data), timeMs: cfg.durationMs - cfg.surgeMs };
    expect(run(surge, cfg.tickMs).attackerEnergy - surge.attackerEnergy).toBe(
      cfg.attackerRegenPerTick * cfg.surgeFactor,
    );
  });
});

describe('siege: perfect block', () => {
  const raise = (msBefore: number, feint = false) => {
    let state = run(attack(createSiege(data), 'remote', feint), gateTime(1) - msBefore);
    state = raiseControl(data, state, 'segmentation');
    return run(state, msBefore + cfg.tickMs).intrusions[0]!;
  };

  it('raising at the last moment returns the whole cost and more', () => {
    expect(raise(cfg.perfectMs - 100)).toMatchObject({
      perfect: true,
      refund: cfg.controlCost + cfg.parryBonus,
      combo: 1,
    });
  });

  it('counts from the first tick of the window the player sees', () => {
    expect(raise(cfg.perfectMs)).toMatchObject({ perfect: true });
    const firstTick = Math.floor((gateTime(1) - cfg.perfectMs) / cfg.tickMs) * cfg.tickMs;
    expect(raise(gateTime(1) - firstTick)).toMatchObject({ perfect: true });
    expect(raise(gateTime(1) - firstTick + cfg.tickMs)).toMatchObject({ perfect: false });
  });

  it('raising earlier is a normal block', () => {
    expect(raise(cfg.perfectMs + 200)).toMatchObject({
      perfect: false,
      refund: 3 * cfg.refundPerSavedAsset,
    });
  });

  it('a feint never gives a perfect block', () => {
    expect(raise(200, true)).toMatchObject({ status: 'blocked', perfect: false, refund: 0 });
  });
});

describe('siege: parry', () => {
  const parry = (from: SiegeState = createSiege(data)) => {
    const state = run(attack(from, 'local'), gateTime(0) - 200);
    return run(raiseControl(data, state, 'usb-policy'), 400);
  };

  it('stops the attacker regeneration for a while', () => {
    const state = parry();
    expect(state.parries).toBe(1);
    expect(run(state, 1000).attackerEnergy).toBe(state.attackerEnergy);
    const later = run(state, cfg.stunMs + 500);
    expect(later.attackerEnergy).toBeGreaterThan(state.attackerEnergy);
  });

  it('lowers the control at once and has it ready soon', () => {
    const state = parry();
    expect(state.controls['usb-policy']!.activeUntil).toBeLessThanOrEqual(state.timeMs);
    expect(canRaise(run(state, cfg.parryCooldownMs), 'usb-policy')).toBe(true);
    expect(state.controls['usb-policy']!.whiffAt).toBeNull();
  });

  it('counts parries in a row; a breach ends the run', () => {
    const twice = parry({ ...run(parry(), 3000), attackerEnergy: cfg.energyMax });
    expect(twice).toMatchObject({ combo: 2, bestCombo: 2, parries: 2 });
    expect(twice.intrusions[1]).toMatchObject({ perfect: true, combo: 2 });
    const hurt = run(attack({ ...twice, attackerEnergy: cfg.energyMax }, 'remote'), 12_000);
    expect(hurt).toMatchObject({ combo: 0, bestCombo: 2 });
  });

  it('a control that stops nothing whiffs: locked, and the run ends', () => {
    const state = run(raiseControl(data, { ...createSiege(data), combo: 3 }, 'usb-policy'), 3000);
    expect(state.combo).toBe(0);
    expect(state.controls['usb-policy']).toMatchObject({ whiffAt: 3000 });
    const normal = cfg.controlActiveMs + cfg.controlCooldownMs;
    expect(state.controls['usb-policy']!.readyAt).toBe(normal + cfg.whiffLockMs);
  });

  it('stopping a feint is a whiff too; stopping a real attack is not', () => {
    const feint = run(blockAt('local', 'usb-policy', 0, true), 3000);
    expect(feint.controls['usb-policy']!.whiffAt).not.toBeNull();
    const real = run(blockAt('local', 'usb-policy', 0), 3000);
    expect(real.controls['usb-policy']!.whiffAt).toBeNull();
  });
});

describe('siege: taps from another device', () => {
  const crossed = () => run(attack(createSiege(data), 'local'), gateTime(0) + 100);

  it('a tap made before the hit on the player screen counts, even if it arrives later', () => {
    const state = crossed();
    const late = raiseControl(data, state, 'usb-policy', gateTime(0) - 50);
    expect(late.intrusions[0]).toMatchObject({ status: 'blocked', perfect: true });
  });

  it('a tap made after the hit does not', () => {
    const state = crossed();
    const late = raiseControl(data, state, 'usb-policy', gateTime(0) + 60);
    expect(late.intrusions[0]!.status).toBe('moving');
  });

  it('nobody can claim more delay than allowed, nor tap in the future', () => {
    const state = run(attack(createSiege(data), 'local'), gateTime(0) + cfg.maxLagMs + 150);
    expect(raiseControl(data, state, 'usb-policy', 0).intrusions[0]!.status).toBe('moving');
    const early = raiseControl(data, createSiege(data), 'usb-policy', 99_999);
    expect(early.controls['usb-policy']!.raisedAt).toBe(0);
  });
});

describe('siege: end of the match', () => {
  it('the defender wins when the time is up', () => {
    const state = run(createSiege(data), cfg.durationMs + 5000);
    expect(state).toMatchObject({ winner: 'defender', timeMs: cfg.durationMs, blackout: 0 });
  });

  it('the attacker wins when the endurance of the city runs out', () => {
    let state = createSiege(data);
    while (state.winner === null) state = run(attack(state, 'local'), cfg.tickMs);
    expect(state.winner).toBe('attacker');
    expect(state.timeMs).toBeLessThan(cfg.durationMs);
    expect(attack(state, 'local')).toBe(state);
    expect(run(state, 1000)).toBe(state);
  });

  it('is deterministic, whatever the size of the advance', () => {
    const start = attack(createSiege(data), 'remote');
    let small = start;
    for (let i = 0; i < 200; i++) small = advanceSiege(data, small, 1);
    expect(advanceSiege(data, start, 200)).toEqual(small);
  });

  it('rejects unknown ids', () => {
    expect(() => attack(createSiege(data), 'ghost')).toThrow('Unknown route id');
    expect(() => raiseControl(data, createSiege(data), 'ghost')).toThrow('Unknown control id');
  });
});

describe('siegeReport', () => {
  it('adds up the risk of the real attacks that ended', () => {
    // local blocked before the IED: only the HMI (3 × 3 = 9) of 9 + 8 + 12 is reached.
    const state = attack(blockAt('local', 'firmware-check', 1), 'remote');
    const report = siegeReport(data, state);
    expect(report).toMatchObject({
      attacks: 1,
      blocked: 1,
      breached: 0,
      riskBefore: 29,
      riskAfter: 9,
      bestControlId: 'firmware-check',
    });
    expect(report.controls.find((c) => c.controlId === 'firmware-check')).toEqual({
      controlId: 'firmware-check',
      blocks: 1,
      riskAvoided: 20,
    });
  });

  it('does not count feints as attacks', () => {
    const report = siegeReport(data, blockAt('local', 'usb-policy', 0, true));
    expect(report).toMatchObject({
      attacks: 0,
      feintsBlocked: 1,
      riskBefore: 0,
      bestControlId: null,
    });
  });
});
