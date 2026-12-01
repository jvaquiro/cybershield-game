import type { SubstationData } from '../../data/schema';
import type { SiegeConfig } from '../../engine/siege';
import { computeMapLayout } from '../logic/mapLayout';

/** Where everything stands on the scale model. Pure geometry: no three.js here. */

export interface Spot {
  x: number;
  z: number;
}

/** Deeper Purdue levels are closer to the camera; level 4 is at the edge of the city. */
export const LEVEL_Z: Record<number, number> = { 4: -13, 3: -7, 2: -2.5, 1: 3, 0: 9 };
/** Sideways shift per level, so no building hides the cable behind it. */
const LEVEL_X: Record<number, number> = { 4: -3.25, 3: 5.25 };
const X_SCALE = 0.062;
const MAP_CENTER = 500;
/** Distance from an entry point to the first asset of its route. */
const ENTRY_DISTANCE = 7.75;
/** Routes that share a stretch run side by side. */
const ROUTE_GAP = 0.9;

export interface RoutePath {
  routeId: string;
  entry: Spot;
  /** Cable of each step, as corner points. */
  steps: Spot[][];
  /** Length of each step. */
  lengths: number[];
}

export interface GateSpot extends Spot {
  controlId: string;
  routeId: string;
  stepIndex: number;
  number: number;
  /** Direction of the cable at the gate (unit vector). */
  dx: number;
  dz: number;
}

export interface SceneLayout {
  assets: Record<string, Spot & { level: number }>;
  routes: RoutePath[];
  gates: GateSpot[];
}

const distance = (a: Spot, b: Spot) => Math.hypot(b.x - a.x, b.z - a.z);

function lengthOf(points: readonly Spot[]): number {
  let total = 0;
  for (let i = 1; i < points.length; i++) total += distance(points[i - 1]!, points[i]!);
  return total;
}

/** Point and direction at a fraction (0–1) of a polyline. */
export function along(
  points: readonly Spot[],
  fraction: number,
): Spot & { dx: number; dz: number } {
  let left = lengthOf(points) * Math.min(Math.max(fraction, 0), 1);
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1]!;
    const b = points[i]!;
    const size = distance(a, b);
    if (size > 0 && (left <= size || i === points.length - 1)) {
      const t = Math.min(left / size, 1);
      const dx = (b.x - a.x) / size;
      const dz = (b.z - a.z) / size;
      return { x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t, dx, dz };
    }
    left -= size;
  }
  return { ...points[0]!, dx: 0, dz: 1 };
}

/** Point of a route at a progress measured in steps (1.6 = 60 % of the way to the second asset). */
export function pointOnRoute(path: RoutePath, progress: number) {
  const step = Math.min(Math.max(Math.floor(progress), 0), path.steps.length - 1);
  return along(path.steps[step]!, progress - step);
}

/** Share of the whole cable (0–1) covered at a progress measured in steps. */
export function cableFraction(path: RoutePath, progress: number): number {
  const total = path.lengths.reduce((sum, value) => sum + value, 0);
  let covered = 0;
  path.lengths.forEach((size, step) => {
    covered += size * Math.min(Math.max(progress - step, 0), 1);
  });
  return covered / total;
}

export function computeSceneLayout(data: SubstationData, config: SiegeConfig): SceneLayout {
  const map = computeMapLayout(data);
  const assets: SceneLayout['assets'] = {};
  for (const asset of data.assets) {
    assets[asset.id] = {
      x: (map.assets[asset.id]!.x - MAP_CENTER) * X_SCALE + (LEVEL_X[asset.level] ?? 0),
      z: LEVEL_Z[asset.level]!,
      level: asset.level,
    };
  }

  const routes = data.routes.map((route, i): RoutePath => {
    const offset = (i - (data.routes.length - 1) / 2) * ROUTE_GAP;
    const first = assets[route.steps[0]!]!;
    const side = first.x <= 0 ? -1 : 1;
    const entry = { x: first.x + side * ENTRY_DISTANCE, z: first.z };
    const steps = route.steps.map((id, step): Spot[] => {
      const to = assets[id]!;
      if (step === 0) return [entry, { x: to.x, z: to.z }];
      const from = assets[route.steps[step - 1]!]!;
      const turn = (from.z + to.z) / 2;
      // Cable trenches run square to the yard, never diagonal.
      return [
        { x: from.x + offset, z: from.z },
        { x: from.x + offset, z: turn },
        { x: to.x + offset, z: turn },
        { x: to.x + offset, z: to.z },
      ];
    });
    return { routeId: route.id, entry, steps, lengths: steps.map(lengthOf) };
  });

  const gates = data.controls.flatMap((control, index) =>
    control.blocks.map(({ routeId, stepIndex }): GateSpot => {
      const path = routes.find((item) => item.routeId === routeId)!;
      const spot = along(path.steps[stepIndex]!, config.gatePercent / 100);
      return { ...spot, controlId: control.id, routeId, stepIndex, number: index + 1 };
    }),
  );
  return { assets, routes, gates };
}
