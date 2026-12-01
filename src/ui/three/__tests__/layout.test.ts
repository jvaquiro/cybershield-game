import { describe, expect, it } from 'vitest';
import { placeholder as data } from '../../../engine/__tests__/fixtures';
import { SIEGE_CONFIG } from '../../../engine/siege';
import { along, cableFraction, computeSceneLayout, pointOnRoute } from '../layout';

const layout = computeSceneLayout(data, SIEGE_CONFIG);
const remote = layout.routes.find((route) => route.routeId === 'remote')!;

describe('scene layout', () => {
  it('places every asset, deeper levels closer to the camera', () => {
    const depth = data.assets.map((asset) => [asset.level, layout.assets[asset.id]!.z] as const);
    depth.sort((a, b) => b[0] - a[0]);
    const z = depth.map(([, value]) => value);
    expect(z).toEqual([...z].sort((a, b) => a - b));
  });

  it('each step of a route ends where its asset stands (give or take the cable offset)', () => {
    data.routes.forEach((route) => {
      const path = layout.routes.find((item) => item.routeId === route.id)!;
      route.steps.forEach((id, step) => {
        const end = pointOnRoute(path, step + 0.999999);
        const asset = layout.assets[id]!;
        expect(Math.abs(end.x - asset.x)).toBeLessThan(1);
        expect(end.z).toBeCloseTo(asset.z, 2);
      });
    });
  });

  it('gates stand exactly where the engine checks the controls', () => {
    for (const gate of layout.gates) {
      const path = layout.routes.find((item) => item.routeId === gate.routeId)!;
      const spot = pointOnRoute(path, gate.stepIndex + SIEGE_CONFIG.gatePercent / 100);
      expect(gate.x).toBeCloseTo(spot.x);
      expect(gate.z).toBeCloseTo(spot.z);
      expect(Math.hypot(gate.dx, gate.dz)).toBeCloseTo(1);
    }
    expect(layout.gates.map((gate) => gate.number)).toEqual([1, 2, 3, 4]);
  });

  it('the burned cable grows from nothing to the whole route', () => {
    expect(cableFraction(remote, 0)).toBe(0);
    expect(cableFraction(remote, remote.steps.length)).toBeCloseTo(1);
    expect(cableFraction(remote, 1.5)).toBeGreaterThan(cableFraction(remote, 1));
  });

  it('walks a polyline at constant speed', () => {
    const line = [
      { x: 0, z: 0 },
      { x: 0, z: 2 },
      { x: 6, z: 2 },
    ];
    expect(along(line, 0.5)).toMatchObject({ x: 2, z: 2, dx: 1, dz: 0 });
    expect(along(line, 2)).toMatchObject({ x: 6, z: 2 });
  });
});
