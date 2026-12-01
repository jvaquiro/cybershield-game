import { describe, expect, it } from 'vitest';
import { placeholder as data } from '../../engine/__tests__/fixtures';
import {
  advanceSiege,
  createSiege,
  launchIntrusion,
  SIEGE_CONFIG as cfg,
} from '../../engine/siege';
import { computeMapLayout, segmentMidpoint } from '../logic/mapLayout';
import {
  actionForKey,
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
