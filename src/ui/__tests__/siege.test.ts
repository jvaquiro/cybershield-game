import { describe, expect, it } from 'vitest';
import { placeholder as data } from '../../engine/__tests__/fixtures';
import {
  advanceSiege,
  createSiege,
  launchIntrusion,
  raiseControl,
  SIEGE_CONFIG as cfg,
} from '../../engine/siege';
import { computeMapLayout, segmentMidpoint } from '../logic/mapLayout';
import {
  actionForKey,
  approachTime,
  computeGates,
  lastBreachAt,
  matchSpeed,
  siegeEvents,
  WARN_MS,
  compromisedAssets,
  energyDelivered,
  enduranceLeft,
  intrusionPosition,
  LINGER_MS,
  visibleIntrusions,
} from '../logic/siege';

const layout = computeMapLayout(data);
const launched = launchIntrusion(data, createSiege(data), 'local', false);
const after = (ms: number) => advanceSiege(data, launched, ms / cfg.tickMs);

describe('keyboard', () => {
  it('maps keys to controls, attacks and feints', () => {
    expect(actionForKey(data, '1')).toEqual({ type: 'raise', controlId: 'segmentation' });
    expect(actionForKey(data, 'I')).toEqual({ type: 'launch', routeId: 'remote', feint: false });
    expect(actionForKey(data, 'l')).toEqual({ type: 'launch', routeId: 'local', feint: true });
    expect(actionForKey(data, '6')).toBeNull();
    expect(actionForKey(data, 'Enter')).toBeNull();
  });
});

describe('intrusion on the map', () => {
  const at = (ms: number) => {
    const state = after(ms);
    return intrusionPosition(data, layout, state.intrusions[0]!, state.timeMs, cfg);
  };

  it('starts at the entry, crosses the gate and gets to the asset', () => {
    const segment = layout.routes.find((r) => r.routeId === 'local')!.segments[0]!;
    const gate = segmentMidpoint(segment);
    const near = at((cfg.stepMs * cfg.gatePercent) / 100);
    expect(at(0)).toEqual(segment.from);
    expect(Math.abs(near.x - gate.x)).toBeLessThan(15);
    expect(at(cfg.stepMs)).toEqual({ x: layout.assets.hmi!.x, y: layout.assets.hmi!.y });
  });

  it('ends on the last asset and disappears after a moment', () => {
    expect(at(3 * cfg.stepMs)).toEqual({
      x: layout.assets.breakers!.x,
      y: layout.assets.breakers!.y,
    });
    expect([...compromisedAssets(data, after(3 * cfg.stepMs))]).toEqual(['hmi', 'ied', 'breakers']);
    expect(visibleIntrusions(after(3 * cfg.stepMs + LINGER_MS))).toEqual([]);
  });
});

describe('city figures', () => {
  it('start full and drop with the blackout', () => {
    expect(energyDelivered(createSiege(data))).toBe(100);
    expect(enduranceLeft(createSiege(data), cfg)).toBe(100);
    const hit = after(3 * cfg.stepMs + 5000);
    expect(energyDelivered(hit)).toBeLessThan(100);
    expect(enduranceLeft(hit, cfg)).toBeLessThan(100);
  });
});

describe('gates', () => {
  it('there is one per control block, numbered like the panel', () => {
    const gates = computeGates(data, layout);
    expect(gates.map((gate) => [gate.controlId, gate.number])).toEqual(
      data.controls.map((control, i) => [control.id, i + 1]),
    );
  });

  it('warn only while an intrusion of their route is close', () => {
    const gate = { routeId: 'local', stepIndex: 1 };
    const gateAt = (1 + cfg.gatePercent / 100) * cfg.stepMs;
    const state = after(gateAt - 520);
    expect(approachTime(state, gate, state.timeMs, cfg)).toBe(gateAt - state.timeMs);
    expect(approachTime(launched, gate, 0, cfg)).toBeNull();
    expect(approachTime(state, { routeId: 'remote', stepIndex: 1 }, state.timeMs, cfg)).toBeNull();
    expect(WARN_MS).toBeGreaterThan(cfg.perfectMs);
  });
});

describe('match feedback', () => {
  it('reports launches, raises, breaches and the end', () => {
    const start = createSiege(data);
    expect(siegeEvents(start, start, cfg)).toEqual([]);
    expect(siegeEvents(start, launched, cfg)).toEqual(['launch']);
    expect(siegeEvents(start, raiseControl(data, start, 'usb-policy'), cfg)).toEqual(['raise']);
    const breached = after(3 * cfg.stepMs);
    expect(siegeEvents(launched, breached, cfg)).toEqual(['breach']);
    expect(lastBreachAt(launched)).toBeNull();
    expect(lastBreachAt(breached)).toBe(3 * cfg.stepMs);
    const surgeAt = (cfg.durationMs - cfg.surgeMs) / cfg.tickMs;
    const beforeSurge = advanceSiege(data, start, surgeAt - 1);
    const surge = advanceSiege(data, beforeSurge, 1);
    expect(siegeEvents(beforeSurge, surge, cfg)).toEqual(['surge']);
    const end = advanceSiege(data, surge, cfg.surgeMs / cfg.tickMs);
    expect(siegeEvents(surge, end, cfg)).toEqual(['defenderWins']);
  });

  it('a feint sounds like an attack', () => {
    const start = createSiege(data);
    expect(siegeEvents(start, launchIntrusion(data, start, 'local', true), cfg)).toEqual([
      'launch',
    ]);
  });

  it('a perfect block plays in slow motion for a moment', () => {
    const gateAt = (cfg.stepMs * cfg.gatePercent) / 100;
    const ready = raiseControl(data, after(Math.floor((gateAt - 200) / 50) * 50), 'usb-policy');
    const blocked = advanceSiege(data, ready, 6);
    expect(blocked.intrusions[0]!.perfect).toBe(true);
    expect(matchSpeed(launched)).toBe(1);
    expect(matchSpeed(blocked)).toBeLessThan(1);
    expect(matchSpeed(advanceSiege(data, blocked, 10))).toBe(1);
  });
});
