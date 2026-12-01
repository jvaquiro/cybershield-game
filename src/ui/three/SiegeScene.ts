import * as THREE from 'three';
import type { SubstationData } from '../../data/schema';
import { SIEGE_CONFIG, type Intrusion, type SiegeState } from '../../engine/siege';
import { compromisedAssets, lastBreachAt, visibleIntrusions } from '../logic/siege';
import { sceneColors as c } from '../theme';
import { City } from './city';
import { ArcFlash, Barrier, cable, IntrusionView, Particles } from './effects';
import { drawn, seeded, speckled } from './kit';
import { computeSceneLayout, type SceneLayout } from './layout';
import {
  assetModel,
  conductors,
  fence,
  floodlight,
  gantry,
  PLATE_HEIGHT,
  telecom,
  tower,
  transformer,
  van,
} from './models';

/** Something the page writes over the picture, in screen pixels. */
export interface ScenePlate {
  id: string;
  x: number;
  y: number;
}

export type SceneMood = 'lobby' | 'match' | 'result';

const VIEW = { position: new THREE.Vector3(0, 14, 31), target: new THREE.Vector3(0, 3.3, -9) };
const LENS = 42;
/** Without the light of the city the whole picture gets darker. */
const LIT_EXPOSURE = 1.1;
const DARK_EXPOSURE = 0.6;
const SHAKE_SECONDS = 0.5;
const FOCUS_SECONDS = 0.9;

/**
 * The scale model: substation yard in front, brick city behind it, hills at dusk. It only draws:
 * every frame it receives the match state and shows it.
 */
export class SiegeScene {
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.PerspectiveCamera(LENS, 16 / 9, 0.5, 260);
  private readonly layout: SceneLayout;
  private readonly city: City;
  private readonly barriers: Barrier[];
  private readonly particles: Particles;
  private readonly arc: ArcFlash;
  private readonly intrusions = new Map<number, IntrusionView>();
  private readonly beacons = new Map<string, THREE.PointLight>();
  private readonly beads: { points: THREE.Points; curve: THREE.CurvePath<THREE.Vector3> };
  private readonly anchors: { id: string; at: THREE.Vector3 }[] = [];
  private readonly seen = new Map<number, Intrusion['status']>();
  private readonly lookAt = VIEW.target.clone();
  private focus: { at: THREE.Vector3; until: number } | null = null;
  private clock = 0;
  private power = 1;
  private matchTime = 0;

  constructor(
    private readonly data: SubstationData,
    private readonly host: HTMLElement,
    private readonly calm: boolean,
  ) {
    this.layout = computeSceneLayout(data, SIEGE_CONFIG);
    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: 'high-performance',
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = LIT_EXPOSURE;
    this.renderer.domElement.className = 'block h-full w-full';
    host.appendChild(this.renderer.domElement);

    const dot = drawn(64, 64, (g) => {
      const fade = g.createRadialGradient(32, 32, 0, 32, 32, 32);
      fade.addColorStop(0, 'rgba(255,255,255,1)');
      fade.addColorStop(0.25, 'rgba(255,255,255,0.75)');
      fade.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = fade;
      g.fillRect(0, 0, 64, 64);
    });
    const glow = drawn(256, 128, (g) => {
      g.setTransform(1, 0, 0, 0.5, 0, 0);
      const fade = g.createRadialGradient(128, 128, 0, 128, 128, 128);
      fade.addColorStop(0, 'rgba(255,255,255,0.9)');
      fade.addColorStop(0.5, 'rgba(255,255,255,0.28)');
      fade.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = fade;
      g.fillRect(0, 0, 256, 256);
    });

    this.buildSky();
    this.buildLight();
    this.buildGround();
    this.buildHills();
    this.buildAssets();
    this.beads = this.buildLine(dot);
    for (const path of this.layout.routes) this.scene.add(cable(path));

    this.city = new City(dot, glow);
    this.scene.add(this.city.group);
    this.barriers = this.layout.gates.map((gate) => new Barrier(gate));
    this.barriers.forEach((barrier) => this.scene.add(barrier.group));
    this.particles = new Particles(dot);
    this.scene.add(this.particles.points);
    const last = data.assets.find((asset) => asset.level === 0) ?? data.assets[0]!;
    const spot = this.layout.assets[last.id]!;
    this.arc = new ArcFlash(new THREE.Vector3(spot.x, 0, spot.z));
    this.scene.add(this.arc.group);

    this.resize();
  }

  private buildSky(): void {
    this.scene.background = drawn(16, 512, (g) => {
      const fade = g.createLinearGradient(0, 0, 0, 512);
      fade.addColorStop(0, c.skyTop);
      fade.addColorStop(0.16, c.skyMiddle);
      fade.addColorStop(0.3, c.skyHorizon);
      fade.addColorStop(1, c.skyHorizon);
      g.fillStyle = fade;
      g.fillRect(0, 0, 16, 512);
    });
    this.scene.fog = new THREE.Fog(c.haze, 42, 130);
  }

  private buildLight(): void {
    this.scene.add(new THREE.HemisphereLight(c.moon, c.soil, 1.15));
    const sun = new THREE.DirectionalLight(c.sun, 1.35);
    sun.position.set(-26, 17, 10);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    const area = sun.shadow.camera;
    area.left = -24;
    area.right = 24;
    area.top = 24;
    area.bottom = -24;
    area.far = 80;
    sun.shadow.bias = -0.0008;
    sun.shadow.normalBias = 0.04;
    this.scene.add(sun);
    for (const x of [-12, 12]) {
      const pole = floodlight(6);
      pole.position.set(x, 0, 3);
      this.scene.add(pole);
      const light = new THREE.SpotLight(c.headlight, 160, 26, 0.75, 0.7, 1.5);
      light.position.set(x, 6, 3);
      light.target.position.set(x * 0.1, 0, 5);
      this.scene.add(light, light.target);
    }
  }

  private ground(
    size: [number, number],
    at: [number, number, number],
    color: string,
    strength: number,
    repeat: number,
  ): void {
    const texture = speckled(color, strength, repeat * 31);
    texture.repeat.set(size[0] / repeat, size[1] / repeat);
    const mesh = new THREE.Mesh(
      new THREE.PlaneGeometry(...size),
      new THREE.MeshStandardMaterial({ map: texture, roughness: 1 }),
    );
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(...at);
    mesh.receiveShadow = true;
    this.scene.add(mesh);
  }

  private buildGround(): void {
    this.ground([260, 200], [0, -0.04, -40], c.soil, 0.1, 9);
    this.ground([150, 48], [0, -0.03, -41.5], c.asphalt, 0.08, 7);
    this.ground([25, 19.5], [0, 0, 3.6], c.gravel, 0.22, 4);
    // Access road, from the gate of the yard to the city.
    this.ground([2.4, 14], [12.2, -0.01, -12.5], c.asphalt, 0.1, 5);
    this.ground([150, 2.2], [0, -0.005, -18.6], c.asphalt, 0.1, 5);
    const border = fence(25, 19.5);
    border.position.set(0, 0, 3.6);
    this.scene.add(border);
  }

  private buildHills(): void {
    const random = seeded(7);
    const ridge = (z: number, height: number, color: string, step: number) => {
      const shape = new THREE.Shape();
      shape.moveTo(-170, -2);
      let top = 0;
      for (let x = -170; x <= 170; x += step) {
        const y =
          height * (0.55 + 0.35 * Math.sin(x * 0.035 + z) + 0.16 * Math.sin(x * 0.11)) +
          random() * height * 0.1;
        shape.lineTo(x, y);
        top = Math.max(top, y);
      }
      shape.lineTo(170, -2);
      const mesh = new THREE.Mesh(
        new THREE.ShapeGeometry(shape),
        new THREE.MeshBasicMaterial({ color, fog: false }),
      );
      mesh.position.z = z;
      this.scene.add(mesh);
      return top;
    };
    ridge(-112, 24, c.hillsFar, 6);
    ridge(-84, 15, c.hills, 4);
    // White sanctuary on the hill, seen from all over town.
    const sanctuary = new THREE.Mesh(
      new THREE.BoxGeometry(0.9, 0.55, 0.5),
      new THREE.MeshBasicMaterial({ color: c.vehicle, fog: false }),
    );
    sanctuary.position.set(-23, 13.1, -83.5);
    const steeple = new THREE.Mesh(new THREE.BoxGeometry(0.26, 1.3, 0.5), sanctuary.material);
    steeple.position.set(-23, 13.6, -83.4);
    this.scene.add(sanctuary, steeple);
  }

  private buildAssets(): void {
    for (const asset of this.data.assets) {
      const spot = this.layout.assets[asset.id]!;
      const model = assetModel(asset.level);
      model.position.set(spot.x, 0, spot.z);
      this.scene.add(model);
      const height = PLATE_HEIGHT[asset.level] ?? 3;
      // The last level is closest to the camera: its plate lies in front, clear of the gate behind.
      const at =
        asset.level === 0
          ? new THREE.Vector3(spot.x, 0, spot.z + 1.4)
          : new THREE.Vector3(spot.x, height, spot.z);
      this.anchors.push({ id: asset.id, at });
      const beacon = new THREE.PointLight(c.signal, 0, 9, 1.4);
      beacon.position.set(spot.x, height * 0.7, spot.z + 2);
      this.beacons.set(asset.id, beacon);
      this.scene.add(beacon);
    }
    this.layout.routes.forEach((path) => {
      const prop = path.entry.x < 0 ? telecom() : van();
      prop.position.set(path.entry.x, 0, path.entry.z);
      this.scene.add(prop);
      this.anchors.push({
        id: path.routeId,
        at: new THREE.Vector3(path.entry.x, path.entry.x < 0 ? 7.4 : 2.8, path.entry.z),
      });
    });
    const main = transformer();
    main.position.set(-7.2, 0, 6.6);
    this.scene.add(main);
  }

  /** Line from the breakers to the city, with beads of energy that stop in a blackout. */
  private buildLine(dot: THREE.Texture) {
    const phases = (x: number, y: number, z: number, dx: number, dz: number) =>
      [-1, 0, 1].map((i) => new THREE.Vector3(x + dx * i, y, z + dz * i));
    const frame = gantry(6, 5.2);
    frame.position.set(8.6, 0, 9.5);
    this.scene.add(frame);
    const towers: [number, number, number][] = [
      [25, 1, 9],
      [23, -19.5, 9],
    ];
    for (const [x, z, height] of towers) {
      const mast = tower(height);
      mast.position.set(x, 0, z);
      this.scene.add(mast);
    }
    const stops = [
      phases(0, 2.7, 9, 1.7, 0),
      phases(8.6, 4.9, 9.5, 1.9, 0),
      phases(25, 7.2, 1, 1.7, 0),
      phases(23, 7.2, -19.5, 1.7, 0),
      phases(9, 4, -30, 0.8, 0),
    ];
    const curve = new THREE.CurvePath<THREE.Vector3>();
    for (let i = 1; i < stops.length; i++) {
      curve.add(conductors(this.scene, stops[i - 1]!, stops[i]!, i === 1 ? 0.3 : 0.9));
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(60), 3));
    const points = new THREE.Points(
      geometry,
      new THREE.PointsMaterial({
        size: 0.55,
        map: dot,
        color: c.sodium,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        toneMapped: false,
      }),
    );
    points.frustumCulled = false;
    this.scene.add(points);
    return { points, curve };
  }

  resize(): void {
    const { clientWidth: width, clientHeight: height } = this.host;
    if (width === 0 || height === 0) return;
    this.renderer.setSize(width, height, false);
    this.camera.aspect = width / height;
    // On narrower screens open the lens, so both entry points stay in the picture.
    this.camera.fov = Math.min(62, Math.max(LENS, LENS * (16 / 9 / this.camera.aspect)));
    this.camera.updateProjectionMatrix();
  }

  /** New events since the last frame: bursts and camera moves. */
  private react(siege: SiegeState, time: number): void {
    // A new match starts from zero: forget the previous one.
    if (time + 1 < this.matchTime) {
      this.seen.clear();
      this.particles.clear();
      this.focus = null;
    }
    this.matchTime = time;
    const seconds = time / 1000;
    for (const item of siege.intrusions) {
      const before = this.seen.get(item.id);
      if (before === item.status) continue;
      this.seen.set(item.id, item.status);
      const view = this.intrusions.get(item.id);
      if (!view || before === undefined) continue;
      const at = view.head.clone();
      if (item.status === 'blocked') {
        this.particles.burst(at, seconds, {
          count: item.perfect ? 110 : 60,
          colors: [c.caution, c.headlight, c.signal],
          speed: item.perfect ? 7 : 4.5,
          up: item.perfect ? 7 : 5,
          life: 1.1,
          gravity: 12,
        });
        if (item.perfect) this.focus = { at, until: this.clock + FOCUS_SECONDS };
      } else if (item.status === 'faded') {
        this.particles.burst(at, seconds, {
          count: 40,
          colors: [c.steelDark, c.steel, c.signal],
          speed: 1.6,
          up: 2,
          life: 1.2,
          gravity: -0.6,
        });
      } else if (item.status === 'breached') {
        this.particles.burst(at.setY(2.7), seconds, {
          count: 150,
          colors: [c.arc, c.headlight, c.sodium],
          speed: 8,
          up: 8,
          life: 1.6,
          gravity: 10,
        });
      }
    }
  }

  private moveCamera(mood: SceneMood, siege: SiegeState, time: number, delta: number): void {
    const goal = VIEW.position.clone();
    const target = VIEW.target.clone();
    if (mood === 'lobby' && !this.calm) {
      const angle = Math.sin(this.clock * 0.12) * 0.28;
      goal.applyAxisAngle(new THREE.Vector3(0, 1, 0), angle);
      goal.y -= 2;
      target.y -= 2.6;
    }
    if (mood === 'result') {
      // The verdict covers the left side: move the city to the right.
      goal.x -= 13;
      target.x -= 13;
    }
    if (this.focus && this.clock < this.focus.until && !this.calm) {
      goal.lerp(this.focus.at, 0.35);
      target.lerp(this.focus.at, 0.7);
    }
    const ease = 1 - Math.exp(-delta * (this.focus && this.clock < this.focus.until ? 7 : 2.4));
    this.camera.position.lerp(goal, this.clock < 0.1 ? 1 : ease);
    this.lookAt.lerp(target, this.clock < 0.1 ? 1 : ease);
    this.camera.lookAt(this.lookAt);
    const breach = lastBreachAt(siege);
    if (breach !== null && !this.calm) {
      const age = (time - breach) / 1000;
      if (age >= 0 && age < SHAKE_SECONDS) {
        const power = (1 - age / SHAKE_SECONDS) * 0.35;
        this.camera.position.x += Math.sin(this.clock * 61) * power;
        this.camera.position.y += Math.sin(this.clock * 47) * power;
      }
    }
  }

  /** Draws one frame and returns where the plates go, in pixels. */
  render(siege: SiegeState, time: number, mood: SceneMood, delta: number): ScenePlate[] {
    this.clock += delta;
    const visible = visibleIntrusions(siege);
    const ids = new Set(visible.map((item) => item.id));
    for (const [id, view] of this.intrusions) {
      if (ids.has(id)) continue;
      this.scene.remove(view.group);
      view.dispose();
      this.intrusions.delete(id);
    }
    for (const item of visible) {
      let view = this.intrusions.get(item.id);
      if (!view) {
        view = new IntrusionView(this.layout.routes.find((r) => r.routeId === item.routeId)!);
        this.intrusions.set(item.id, view);
        this.scene.add(view.group);
      }
      view.update(item, time, this.clock);
    }
    this.react(siege, time);

    this.barriers.forEach((barrier) => barrier.update(siege, time, delta));
    if (mood === 'result') this.particles.clear();
    this.particles.update(time / 1000);
    const breach = lastBreachAt(siege);
    this.arc.update(breach === null ? null : (time - breach) / 1000);
    const taken = compromisedAssets(this.data, siege);
    for (const [id, beacon] of this.beacons) {
      const wanted = taken.has(id) ? 60 : 0;
      beacon.intensity += (wanted - beacon.intensity) * Math.min(1, delta * 8);
    }

    let on = 1 - siege.cityOff / 100;
    if (siege.winner !== null) on = siege.winner === 'defender' ? 1 : 0;
    this.city.update(on, this.clock, delta);
    this.power += (on - this.power) * Math.min(1, delta * 4);
    this.moveBeads();
    this.renderer.toneMappingExposure = DARK_EXPOSURE + (LIT_EXPOSURE - DARK_EXPOSURE) * this.power;

    this.moveCamera(mood, siege, time, delta);
    this.renderer.render(this.scene, this.camera);
    // Between matches the picture belongs to the city: no plates.
    return mood === 'match' ? this.plates(visible) : [];
  }

  private moveBeads(): void {
    const { points, curve } = this.beads;
    const position = points.geometry.getAttribute('position');
    for (let i = 0; i < position.count; i++) {
      const point = curve.getPoint((i / position.count + this.clock * 0.07) % 1);
      position.setXYZ(i, point.x, point.y, point.z);
    }
    position.needsUpdate = true;
    (points.material as THREE.PointsMaterial).opacity = this.power;
  }

  private plates(visible: Intrusion[]): ScenePlate[] {
    const { clientWidth: width, clientHeight: height } = this.host;
    const project = (id: string, at: THREE.Vector3): ScenePlate => {
      const point = at.clone().project(this.camera);
      return { id, x: ((point.x + 1) / 2) * width, y: ((1 - point.y) / 2) * height };
    };
    const ended = visible
      .filter((item) => item.endedAt !== null)
      .map((item) =>
        project(`end-${item.id}`, this.intrusions.get(item.id)!.head.clone().setY(3.4)),
      );
    return [...this.anchors.map(({ id, at }) => project(id, at)), ...ended];
  }

  dispose(): void {
    this.scene.traverse((item) => {
      if (item instanceof THREE.Mesh || item instanceof THREE.Points) {
        item.geometry.dispose();
      }
    });
    this.renderer.dispose();
    this.renderer.domElement.remove();
  }
}
