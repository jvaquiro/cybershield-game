import * as THREE from 'three';
import { SIEGE_CONFIG, type Intrusion, type SiegeState } from '../../engine/siege';
import { sceneColors as c } from '../theme';
import { approachTime, WARN_MS, whiffed } from '../logic/siege';
import { cableFraction, pointOnRoute, type GateSpot, type RoutePath } from './layout';
import { box, cylinder, drawn, paint } from './kit';

const CABLE_HEIGHT = 0.16;

/** Route as a three.js curve over its whole length. */
class RouteCurve extends THREE.Curve<THREE.Vector3> {
  constructor(private readonly path: RoutePath) {
    super();
  }

  override getPoint(t: number, target = new THREE.Vector3()): THREE.Vector3 {
    const spot = pointOnRoute(this.path, t * this.path.steps.length);
    return target.set(spot.x, CABLE_HEIGHT, spot.z);
  }
}

const TUBE_SEGMENTS = 320;
const TUBE_SIDES = 6;

function routeTube(path: RoutePath, radius: number): THREE.TubeGeometry {
  const curve = new RouteCurve(path);
  curve.arcLengthDivisions = 600;
  return new THREE.TubeGeometry(curve, TUBE_SEGMENTS, radius, TUBE_SIDES);
}

/** Cable in its concrete duct, always visible. */
export function cable(path: RoutePath): THREE.Object3D {
  const group = new THREE.Group();
  const duct = new THREE.Mesh(routeTube(path, 0.3), paint(c.concrete, 0.95));
  duct.scale.y = 0.35;
  duct.receiveShadow = true;
  const line = new THREE.Mesh(routeTube(path, 0.1), paint(c.cable, 0.6));
  line.position.y = 0.02;
  group.add(duct, line);
  return group;
}

/** Progress in steps, frozen where the intrusion ended. */
export function progressOf(intrusion: Intrusion, time: number, steps: number): number {
  if (intrusion.status === 'breached') return steps;
  if (intrusion.status !== 'moving') return intrusion.reached + SIEGE_CONFIG.gatePercent / 100;
  const elapsed = (time - intrusion.launchedAt) / SIEGE_CONFIG.stepMs;
  // Never ahead of what the engine decided: the asset is reached when the engine says so.
  return Math.min(Math.max(elapsed, intrusion.reached), intrusion.reached + 1);
}

/** One intrusion: the cable heats up red behind a bright head. */
export class IntrusionView {
  readonly group = new THREE.Group();
  readonly head = new THREE.Vector3();
  private readonly burn: THREE.Mesh<THREE.TubeGeometry, THREE.MeshBasicMaterial>;
  private readonly core: THREE.Mesh<THREE.SphereGeometry, THREE.MeshBasicMaterial>;
  private readonly light: THREE.PointLight;

  constructor(private readonly path: RoutePath) {
    this.burn = new THREE.Mesh(
      routeTube(path, 0.15),
      new THREE.MeshBasicMaterial({ color: c.signal, transparent: true, toneMapped: false }),
    );
    this.burn.position.y = 0.06;
    this.core = new THREE.Mesh(
      new THREE.SphereGeometry(0.34, 16, 12),
      new THREE.MeshBasicMaterial({ color: c.signal, transparent: true, toneMapped: false }),
    );
    this.light = new THREE.PointLight(c.signal, 30, 7, 1.6);
    this.group.add(this.burn, this.core, this.light);
  }

  update(intrusion: Intrusion, time: number, seconds: number): void {
    const progress = progressOf(intrusion, time, this.path.steps.length);
    const spot = pointOnRoute(this.path, progress);
    this.head.set(spot.x, 0.45, spot.z);
    const drawn = Math.floor(cableFraction(this.path, progress) * TUBE_SEGMENTS);
    this.burn.geometry.setDrawRange(0, drawn * TUBE_SIDES * 6);
    this.core.position.copy(this.head);
    this.light.position.copy(this.head).setY(1.1);
    let strength = 1;
    if (intrusion.endedAt !== null) {
      strength = Math.max(0, 1 - (time - intrusion.endedAt) / 900);
    }
    this.core.scale.setScalar((1 + 0.15 * Math.sin(seconds * 12)) * (0.3 + 0.7 * strength));
    this.core.visible = intrusion.status === 'moving';
    this.burn.material.opacity = strength;
    this.light.intensity = 30 * strength;
  }

  dispose(): void {
    this.burn.geometry.dispose();
    this.burn.material.dispose();
    this.core.geometry.dispose();
    this.core.material.dispose();
  }
}

function stripes(): THREE.CanvasTexture {
  return drawn(256, 64, (g) => {
    g.fillStyle = c.caution;
    g.fillRect(0, 0, 256, 64);
    g.fillStyle = c.cautionInk;
    for (let x = -64; x < 320; x += 64) {
      g.beginPath();
      g.moveTo(x, 64);
      g.lineTo(x + 32, 64);
      g.lineTo(x + 96, 0);
      g.lineTo(x + 64, 0);
      g.fill();
    }
  });
}

function numberPlate(text: string): THREE.CanvasTexture {
  return drawn(128, 128, (g) => {
    g.fillStyle = c.caution;
    g.fillRect(0, 0, 128, 128);
    g.strokeStyle = c.cautionInk;
    g.lineWidth = 7;
    g.strokeRect(7, 7, 114, 114);
    g.fillStyle = c.cautionInk;
    g.font = "bold 96px Bahnschrift, 'DIN Alternate', sans-serif";
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(text, 64, 70);
  });
}

const BARRIER_HEIGHT = 1.5;

/** A control: a striped barrier that rises across the cable, with its number on a plate. */
export class Barrier {
  readonly group = new THREE.Group();
  private readonly wall = new THREE.Group();
  private readonly lamp: THREE.MeshStandardMaterial;
  private readonly plate: THREE.MeshStandardMaterial;
  private readonly ring: THREE.Mesh<THREE.RingGeometry, THREE.MeshBasicMaterial>;
  private raised = 0;

  constructor(private readonly gate: GateSpot) {
    this.group.position.set(gate.x, 0, gate.z);
    this.group.rotation.y = Math.atan2(gate.dx, gate.dz);
    const striped = new THREE.MeshStandardMaterial({ map: stripes(), roughness: 0.7 });
    box(this.wall, [2.1, BARRIER_HEIGHT, 0.9], [0, BARRIER_HEIGHT / 2, 0], striped);
    this.group.add(this.wall);

    this.lamp = new THREE.MeshStandardMaterial({ color: c.windowOff, emissive: c.lampGreen });
    for (const side of [-1.35, 1.35]) {
      cylinder(this.group, [0.14, 0.18], 1.1, [side, 0.55, 0], paint(c.steelDark), 10);
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.17, 12, 8), this.lamp);
      bulb.position.set(side, 1.2, 0);
      this.group.add(bulb);
    }

    // The plate always faces the camera, whatever the direction of the cable.
    const sign = new THREE.Group();
    sign.rotation.y = -this.group.rotation.y;
    const side = new THREE.Vector3(1.35, 0, 0).applyAxisAngle(
      new THREE.Vector3(0, 1, 0),
      this.group.rotation.y,
    );
    sign.position.set(1.35, 0, 0);
    if (side.z < 0) sign.position.x = -1.35;
    cylinder(sign, [0.05, 0.05], 2.3, [0, 1.15, 0], paint(c.steelDark), 8);
    this.plate = new THREE.MeshStandardMaterial({
      map: numberPlate(String(gate.number)),
      roughness: 0.6,
      emissive: '#ffffff',
      emissiveIntensity: 0.35,
    });
    this.plate.emissiveMap = this.plate.map;
    // Always readable, even behind a building.
    this.plate.depthTest = false;
    const board = new THREE.Mesh(new THREE.PlaneGeometry(1.05, 1.05), this.plate);
    board.position.set(0, 2.35, 0.06);
    board.rotation.x = -0.25;
    board.renderOrder = 5;
    sign.add(board);
    this.group.add(sign);

    this.ring = new THREE.Mesh(
      new THREE.RingGeometry(0.86, 1, 48),
      new THREE.MeshBasicMaterial({
        color: c.signal,
        transparent: true,
        depthWrite: false,
        toneMapped: false,
      }),
    );
    this.ring.rotation.x = -Math.PI / 2;
    this.ring.position.y = 0.4;
    this.ring.visible = false;
    this.group.add(this.ring);
  }

  update(siege: SiegeState, time: number, delta: number): void {
    const control = siege.controls[this.gate.controlId]!;
    const active = time < control.activeUntil;
    const cooling = !active && time < control.readyAt;
    const wanted = active ? 1 : 0;
    this.raised += (wanted - this.raised) * Math.min(1, delta * (active ? 22 : 7));
    this.wall.position.y = (this.raised - 1) * (BARRIER_HEIGHT + 0.1);
    this.wall.visible = this.raised > 0.02;
    const left = active ? (control.activeUntil - time) / SIEGE_CONFIG.controlActiveMs : 0;
    const missed = whiffed(control, time);
    this.lamp.emissive.set(cooling ? c.signal : c.lampGreen);
    this.lamp.emissiveIntensity = active ? 1 + left * 2 : missed ? 3 : cooling ? 0.5 : 0.25;
    this.plate.emissiveIntensity = cooling ? 0.04 : 0.35;
    this.plate.color.setScalar(cooling ? 0.4 : 1);

    const approach = active ? null : approachTime(siege, this.gate, time, SIEGE_CONFIG);
    this.ring.visible = approach !== null;
    if (approach !== null) {
      const t = approach / WARN_MS;
      const perfect = approach <= SIEGE_CONFIG.perfectMs;
      this.ring.scale.setScalar(1.1 + t * 2.6);
      this.ring.material.color.set(perfect ? c.caution : c.vehicle);
      this.ring.material.opacity = perfect ? 1 : 0.75 * (1 - t * 0.6);
    }
  }
}

interface Particle {
  position: THREE.Vector3;
  velocity: THREE.Vector3;
  color: THREE.Color;
  born: number;
  life: number;
  gravity: number;
}

const MAX_PARTICLES = 700;

/** Sparks and dust. Time is match time, so slow motion slows them down. */
export class Particles {
  readonly points: THREE.Points;
  private readonly alive: Particle[] = [];

  constructor(dot: THREE.Texture) {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute(
      'position',
      new THREE.Float32BufferAttribute(new Float32Array(MAX_PARTICLES * 3), 3),
    );
    geometry.setAttribute(
      'color',
      new THREE.Float32BufferAttribute(new Float32Array(MAX_PARTICLES * 3), 3),
    );
    this.points = new THREE.Points(
      geometry,
      new THREE.PointsMaterial({
        size: 0.34,
        map: dot,
        vertexColors: true,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        toneMapped: false,
      }),
    );
    this.points.frustumCulled = false;
  }

  burst(
    at: THREE.Vector3,
    time: number,
    options: {
      count: number;
      colors: readonly string[];
      speed: number;
      up: number;
      life: number;
      gravity: number;
    },
  ): void {
    for (let i = 0; i < options.count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = options.speed * (0.3 + Math.random() * 0.7);
      this.alive.push({
        position: at.clone(),
        velocity: new THREE.Vector3(
          Math.cos(angle) * speed,
          options.up * (0.3 + Math.random()),
          Math.sin(angle) * speed,
        ),
        color: new THREE.Color(options.colors[i % options.colors.length]),
        born: time,
        life: options.life * (0.5 + Math.random() * 0.5),
        gravity: options.gravity,
      });
    }
    this.alive.splice(0, Math.max(0, this.alive.length - MAX_PARTICLES));
  }

  /** @param time match time in seconds. */
  update(time: number): void {
    const position = this.points.geometry.getAttribute('position');
    const color = this.points.geometry.getAttribute('color');
    let used = 0;
    for (let i = this.alive.length - 1; i >= 0; i--) {
      const item = this.alive[i]!;
      const age = time - item.born;
      if (age < 0 || age > item.life) {
        this.alive.splice(i, 1);
        continue;
      }
      const fade = 1 - age / item.life;
      position.setXYZ(
        used,
        item.position.x + item.velocity.x * age,
        Math.max(0.1, item.position.y + item.velocity.y * age - (item.gravity * age * age) / 2),
        item.position.z + item.velocity.z * age,
      );
      color.setXYZ(used, item.color.r * fade, item.color.g * fade, item.color.b * fade);
      used++;
    }
    this.points.geometry.setDrawRange(0, used);
    position.needsUpdate = true;
    color.needsUpdate = true;
  }

  clear(): void {
    this.alive.length = 0;
  }
}

/** Electric arc over the breakers when the attack gets through. */
export class ArcFlash {
  readonly group = new THREE.Group();
  private readonly bolts: THREE.Mesh<THREE.TubeGeometry, THREE.MeshBasicMaterial>[] = [];
  private readonly light = new THREE.PointLight(c.arc, 0, 40, 1.2);
  private shape = -1;

  constructor(private readonly at: THREE.Vector3) {
    this.light.position.copy(at).setY(5);
    this.group.add(this.light);
    for (let i = 0; i < 4; i++) {
      const bolt = new THREE.Mesh(
        this.jagged(i),
        new THREE.MeshBasicMaterial({ color: c.arc, transparent: true, toneMapped: false }),
      );
      this.bolts.push(bolt);
      this.group.add(bolt);
    }
    this.group.visible = false;
  }

  private jagged(seed: number): THREE.TubeGeometry {
    const from = new THREE.Vector3(this.at.x + ((seed % 3) - 1) * 1.7, 2.7, this.at.z);
    const to =
      seed < 2
        ? new THREE.Vector3(this.at.x + (seed === 0 ? 0 : 1.7), 2.7, this.at.z)
        : new THREE.Vector3(
            from.x + (Math.random() - 0.5) * 3,
            5 + Math.random() * 2,
            this.at.z - 1,
          );
    const points = Array.from({ length: 9 }, (_, i) => {
      const point = from.clone().lerp(to, i / 8);
      if (i > 0 && i < 8) {
        point.x += (Math.random() - 0.5) * 0.6;
        point.y += (Math.random() - 0.5) * 0.6 + Math.sin((i / 8) * Math.PI) * 0.8;
        point.z += (Math.random() - 0.5) * 0.5;
      }
      return point;
    });
    return new THREE.TubeGeometry(
      new THREE.CatmullRomCurve3(points, false, 'catmullrom', 0.05),
      40,
      0.07,
      5,
    );
  }

  /** @param age seconds of match time since the breach, or null. */
  update(age: number | null): void {
    const active = age !== null && age < 0.9;
    this.group.visible = active;
    this.light.intensity = 0;
    if (!active) return;
    // The shape jumps a few times; brightness only fades, so it never strobes.
    const shape = Math.floor(age / 0.12);
    if (shape !== this.shape) {
      this.shape = shape;
      this.bolts.forEach((bolt, i) => {
        bolt.geometry.dispose();
        bolt.geometry = this.jagged(i);
      });
    }
    const strength = 1 - age / 0.9;
    this.bolts.forEach((bolt) => {
      bolt.material.opacity = strength;
    });
    this.light.intensity = 200 * strength;
  }
}
