import * as THREE from 'three';
import { sceneColors as c } from '../theme';
import { bar, box, cylinder, insulator, lattice, paint, sagging, steel } from './kit';

/** Models of the scale model. Each one stands on y = 0 and looks towards +z (the camera). */

const lit = (color: string, intensity = 1) =>
  new THREE.MeshStandardMaterial({
    color,
    emissive: color,
    emissiveIntensity: intensity,
    roughness: 0.6,
  });

/** Level 4: company offices, concrete slabs with ribbon windows. */
function office(): THREE.Group {
  const group = new THREE.Group();
  const slab = paint(c.concrete);
  const glass = lit(c.windowOn[1], 0.55);
  const floors = 7;
  for (let i = 0; i < floors; i++) {
    const y = i * 0.75;
    box(group, [3.2, 0.5, 2.4], [0, y + 0.5, 0], i % 3 === 1 ? lit(c.glass, 0.15) : glass);
    box(group, [3.4, 0.25, 2.6], [0, y + 0.13, 0], slab);
  }
  box(group, [3.4, 0.2, 2.6], [0, floors * 0.75 + 0.1, 0], slab);
  box(group, [1.1, 0.6, 1], [-0.7, floors * 0.75 + 0.5, -0.2], paint(c.steelDark));
  return group;
}

/** Level 3: control centre, a low plastered building with a dish on the roof. */
function controlCentre(): THREE.Group {
  const group = new THREE.Group();
  box(group, [4, 1.9, 2.6], [0, 0.95, 0], paint(c.plaster));
  box(group, [4.2, 0.18, 2.8], [0, 1.95, 0], paint(c.roof));
  box(group, [3.2, 0.7, 0.06], [0, 1.15, 1.31], lit(c.windowOn[3], 0.7));
  for (let i = -2; i <= 2; i++) {
    box(group, [0.06, 0.72, 0.1], [i * 0.64, 1.15, 1.32], paint(c.roof));
  }
  const dish = new THREE.Mesh(
    new THREE.SphereGeometry(0.75, 20, 10, 0, Math.PI * 2, 0, 1.05),
    new THREE.MeshStandardMaterial({ color: c.vehicle, roughness: 0.6, side: THREE.DoubleSide }),
  );
  dish.position.set(-1.1, 2.75, 0);
  dish.rotation.set(-2.2, 0, 0.5);
  dish.castShadow = true;
  group.add(dish);
  cylinder(group, [0.06, 0.1], 0.8, [-1.1, 2.4, 0], steel());
  lattice(group, new THREE.Vector3(1.3, 2, -0.5), 2.6, 0.4, 0.14, 5);
  return group;
}

/** Level 2: control house inside the substation, brick with a pitched roof. */
function controlHouse(): THREE.Group {
  const group = new THREE.Group();
  box(group, [3, 1.5, 2.2], [0, 0.75, 0], paint(c.brick[1]));
  const roof = new THREE.Mesh(new THREE.CylinderGeometry(0.001, 1.95, 0.9, 4, 1), paint(c.roof));
  roof.rotation.y = Math.PI / 4;
  roof.scale.set(1.25, 1, 0.9);
  roof.position.y = 1.95;
  roof.castShadow = true;
  group.add(roof);
  // The operator screen, seen through the window.
  box(group, [1.5, 0.7, 0.06], [-0.5, 0.9, 1.11], lit(c.lampGreen, 0.8));
  box(group, [0.6, 1.1, 0.06], [0.95, 0.55, 1.11], paint(c.steelDark));
  return group;
}

/** Level 1: row of relay cabinets on a plinth. */
function relayCabinets(): THREE.Group {
  const group = new THREE.Group();
  box(group, [3.6, 0.2, 1.4], [0, 0.1, 0], paint(c.concrete));
  for (let i = 0; i < 3; i++) {
    const x = (i - 1) * 1.1;
    box(group, [1, 1.5, 0.9], [x, 0.95, 0], paint(c.transformer));
    box(group, [0.7, 0.35, 0.04], [x, 1.35, 0.46], lit(c.windowOff, 0.4));
    for (let lamp = 0; lamp < 3; lamp++) {
      box(group, [0.1, 0.1, 0.05], [x - 0.22 + lamp * 0.22, 0.95, 0.47], lit(c.lampGreen, 1.2));
    }
  }
  return group;
}

/** Level 0: three-phase live-tank breakers. */
function breakers(): THREE.Group {
  const group = new THREE.Group();
  for (let i = 0; i < 3; i++) {
    const x = (i - 1) * 1.7;
    box(group, [0.9, 0.12, 0.9], [x, 0.06, 0], paint(c.concrete));
    for (const side of [-0.28, 0.28]) {
      box(group, [0.1, 1.1, 0.1], [x + side, 0.6, 0], steel());
    }
    box(group, [0.75, 0.5, 0.5], [x, 0.8, 0.1], paint(c.transformer));
    insulator(group, 1.3, [x, 1.15, 0], 0.2);
    cylinder(group, [0.16, 0.16], 0.2, [x, 2.5, 0], steel());
    // Interrupting chamber, tilted in a T like the real ones.
    const chamber = new THREE.Group();
    insulator(chamber, 0.8, [0, 0, 0], 0.18);
    chamber.position.set(x, 2.6, 0);
    chamber.rotation.z = Math.PI / 2;
    group.add(chamber);
    const other = chamber.clone();
    other.rotation.z = -Math.PI / 2;
    group.add(other);
  }
  return group;
}

const byLevel: Record<number, () => THREE.Group> = {
  4: office,
  3: controlCentre,
  2: controlHouse,
  1: relayCabinets,
  0: breakers,
};

/** Height of the name plate above each kind of asset. */
export const PLATE_HEIGHT: Record<number, number> = { 4: 6.6, 3: 4.2, 2: 3.1, 1: 2.5, 0: 3.6 };

export function assetModel(level: number): THREE.Group {
  return (byLevel[level] ?? relayCabinets)();
}

/** Power transformer with radiators, conservator and bushings. */
export function transformer(): THREE.Group {
  const group = new THREE.Group();
  const body = paint(c.transformer, 0.7);
  box(group, [3.4, 0.2, 2.4], [0, 0.1, 0], paint(c.concrete));
  box(group, [2.4, 1.7, 1.4], [0, 1.05, 0], body);
  for (const side of [-1, 1]) {
    for (let i = 0; i < 6; i++) {
      box(group, [0.1, 1.2, 0.5], [-0.95 + i * 0.38, 1, side * 0.98], body);
    }
  }
  const conservator = cylinder(group, [0.28, 0.28], 1.9, [0, 2.45, -0.5], body, 16);
  conservator.rotation.z = Math.PI / 2;
  for (let i = 0; i < 3; i++) insulator(group, 1.1, [(i - 1) * 0.75, 1.9, 0.25], 0.15);
  return group;
}

/** Steel gantry that receives the lines. */
export function gantry(width: number, height: number): THREE.Group {
  const group = new THREE.Group();
  for (const side of [-1, 1]) {
    lattice(group, new THREE.Vector3((side * width) / 2, 0, 0), height, 0.6, 0.4, 6);
  }
  const material = steel();
  for (const z of [-0.2, 0.2]) {
    for (const y of [height, height - 0.45]) {
      bar(
        group,
        new THREE.Vector3(-width / 2, y, z),
        new THREE.Vector3(width / 2, y, z),
        0.045,
        material,
      );
    }
  }
  const panels = Math.round(width / 0.6);
  for (let i = 0; i < panels; i++) {
    const x0 = -width / 2 + (width * i) / panels;
    const x1 = x0 + width / panels;
    for (const z of [-0.2, 0.2]) {
      bar(
        group,
        new THREE.Vector3(x0, i % 2 ? height : height - 0.45, z),
        new THREE.Vector3(x1, i % 2 ? height - 0.45 : height, z),
        0.025,
        material,
      );
    }
  }
  return group;
}

/** Transmission tower with three crossarms. */
export function tower(height: number): THREE.Group {
  const group = new THREE.Group();
  lattice(group, new THREE.Vector3(0, 0, 0), height, 1.7, 0.4, 8);
  const material = steel();
  [0.72, 0.85, 0.97].forEach((level, i) => {
    const y = height * level;
    const reach = i === 1 ? 2.1 : 1.7;
    bar(group, new THREE.Vector3(-reach, y, 0), new THREE.Vector3(reach, y, 0), 0.05, material);
    for (const side of [-1, 1]) {
      bar(
        group,
        new THREE.Vector3(side * reach, y, 0),
        new THREE.Vector3(side * 0.2, y + 0.55, 0),
        0.03,
        material,
      );
      insulator(group, 0.5, [side * reach, y - 0.5, 0], 0.09);
    }
  });
  return group;
}

/** Three conductors from one span end to the other. Returns the middle one, for the energy beads. */
export function conductors(
  parent: THREE.Object3D,
  from: THREE.Vector3[],
  to: THREE.Vector3[],
  sag: number,
): THREE.Curve<THREE.Vector3> {
  const material = paint(c.cable, 0.5, 0.3);
  const curves = from.map((a, i) => sagging(a, to[i]!, sag));
  for (const curve of curves) {
    parent.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 28, 0.035, 5), material));
  }
  return curves[Math.floor(curves.length / 2)]!;
}

/** Maintenance van: the way in with a USB stick. */
export function van(): THREE.Group {
  const group = new THREE.Group();
  const body = paint(c.vehicle, 0.5);
  box(group, [2.5, 1, 1.2], [0, 0.85, 0], body);
  box(group, [0.8, 0.65, 1.16], [-1.6, 0.67, 0], body);
  box(group, [0.1, 0.4, 1], [-1.55, 1.1, 0], paint(c.glass, 0.2));
  box(group, [2.5, 0.14, 1.22], [0, 0.75, 0], paint(c.signal));
  for (const x of [-1.4, 0.8]) {
    for (const z of [-0.6, 0.6]) {
      const wheel = cylinder(group, [0.28, 0.28], 0.18, [x, 0.28, z], paint(c.cable), 14);
      wheel.rotation.x = Math.PI / 2;
    }
  }
  return group;
}

/** Telephone exchange with a mast: the way in from the internet. */
export function telecom(): THREE.Group {
  const group = new THREE.Group();
  box(group, [1.8, 1.1, 1.4], [0, 0.55, 0], paint(c.brick[3]));
  box(group, [2, 0.14, 1.6], [0, 1.15, 0], paint(c.roof));
  lattice(group, new THREE.Vector3(0, 1.2, 0), 5, 0.7, 0.18, 8);
  for (const [x, y] of [
    [0.3, 5.6],
    [-0.3, 5.1],
  ] as const) {
    const drum = cylinder(group, [0.34, 0.34], 0.2, [x, y, 0.15], paint(c.vehicle), 18);
    drum.rotation.x = Math.PI / 2;
  }
  return group;
}

/** Floodlight pole of the yard. */
export function floodlight(height: number): THREE.Group {
  const group = new THREE.Group();
  cylinder(group, [0.05, 0.1], height, [0, height / 2, 0], steel(), 8);
  box(group, [0.9, 0.16, 0.3], [0, height, 0], lit(c.headlight, 1.6));
  return group;
}

/** Chain-link fence around a rectangle, leaving the corners as posts. */
export function fence(width: number, depth: number): THREE.Group {
  const group = new THREE.Group();
  const material = paint(c.steelDark, 0.6, 0.3);
  const mesh = new THREE.MeshStandardMaterial({
    color: c.steel,
    transparent: true,
    opacity: 0.12,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const sides: [number, number, number, number][] = [
    [-width / 2, -depth / 2, width / 2, -depth / 2],
    [width / 2, -depth / 2, width / 2, depth / 2],
    [-width / 2, depth / 2, -width / 2, -depth / 2],
  ];
  for (const [x0, z0, x1, z1] of sides) {
    const size = Math.hypot(x1 - x0, z1 - z0);
    const posts = Math.round(size / 1.8);
    for (let i = 0; i <= posts; i++) {
      const t = i / posts;
      cylinder(
        group,
        [0.04, 0.04],
        1.2,
        [x0 + (x1 - x0) * t, 0.6, z0 + (z1 - z0) * t],
        material,
        6,
      );
    }
    const panel = new THREE.Mesh(new THREE.PlaneGeometry(size, 1.1), mesh);
    panel.position.set((x0 + x1) / 2, 0.6, (z0 + z1) / 2);
    panel.rotation.y = x0 === x1 ? Math.PI / 2 : 0;
    group.add(panel);
  }
  return group;
}
