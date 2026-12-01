import * as THREE from 'three';
import { sceneColors as c } from '../theme';
import { seeded } from './kit';

/** Seconds a blackout takes to sweep from the substation to the far end of the city. */
const WAVE_SECONDS = 0.55;
const FLICKER_SECONDS = 0.5;

interface Block {
  /** 0 = first to lose and to recover power, 1 = last. */
  rank: number;
  windows: [first: number, count: number];
  lamps: [first: number, count: number];
  on: boolean;
  /** Pending change, or null. */
  changeAt: number | null;
  /** While it recovers, its light trembles until this time. */
  flickerUntil: number;
}

interface WindowSpot {
  x: number;
  y: number;
  z: number;
  turn: number;
  color: THREE.Color;
}

/** Brick city between the substation and the hills. Windows and street lamps go off by block. */
export class City {
  readonly group = new THREE.Group();
  private readonly blocks: Block[] = [];
  private readonly windows: THREE.InstancedMesh;
  private readonly windowColors: THREE.Color[];
  private readonly lamps: THREE.Points;
  private readonly cars: THREE.Points;
  private readonly carLanes: { z: number; offset: number; speed: number }[] = [];
  private readonly off = new THREE.Color(c.windowOff);
  private readonly lampOn = new THREE.Color(c.sodium);
  private readonly glow: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>;
  private target = 1;
  private shown = 1;

  constructor(dot: THREE.Texture, glow: THREE.Texture) {
    const random = seeded(115);
    const spots: WindowSpot[] = [];
    const lampSpots: number[] = [];
    const bodies: THREE.Matrix4[] = [];
    const bodyColors: THREE.Color[] = [];
    const palette = c.brick.map((color) => new THREE.Color(color));
    const lights = c.windowOn.map((color) => new THREE.Color(color));
    const matrix = new THREE.Matrix4();

    const columns = 45;
    const rows = 11;
    for (let row = 0; row < rows; row++) {
      for (let col = 0; col < columns; col++) {
        const x = (col - (columns - 1) / 2) * 3.3 + (random() - 0.5) * 0.6;
        const z = -21 - row * 4 - random() * 0.6;
        const firstWindow = spots.length;
        const firstLamp = lampSpots.length / 3;
        // A lower city in front and a centre with towers, like a valley town.
        const centre = Math.exp(-(((x - 9) / 15) ** 2) - ((z + 46) / 14) ** 2);
        const w = 1.4 + random() * 1.1;
        const d = 1.4 + random() * 1;
        const h = 0.8 + random() * 1.6 + centre * (2 + random() * 9);
        if (random() > 0.06) {
          matrix.makeScale(w, h, d).setPosition(x, h / 2, z);
          bodies.push(matrix.clone());
          const tone = palette[Math.floor(random() * palette.length)]!.clone();
          bodyColors.push(tone.offsetHSL(0, 0, (random() - 0.5) * 0.08));
          const faces: [number, number][] = [[0, w]];
          // The side that faces the middle of the picture is visible too.
          faces.push([x < 0 ? 1 : -1, d]);
          for (const [side, size] of faces) {
            const cols = Math.max(2, Math.floor(size / 0.42));
            const floors = Math.max(1, Math.floor(h / 0.55));
            for (let floor = 0; floor < floors; floor++) {
              for (let k = 0; k < cols; k++) {
                if (random() > 0.62) continue;
                const along = ((k + 0.5) / cols - 0.5) * size * 0.9;
                const y = 0.36 + floor * 0.55;
                if (y > h - 0.2) continue;
                spots.push({
                  x: side === 0 ? x + along : x + side * (w / 2 + 0.02),
                  y,
                  z: side === 0 ? z + d / 2 + 0.02 : z + along,
                  turn: side === 0 ? 0 : (side * Math.PI) / 2,
                  color: lights[Math.floor(random() * lights.length)]!,
                });
              }
            }
          }
        }
        lampSpots.push(x + 1.6, 0.6, z + 1.8);
        this.blocks.push({
          rank: Math.hypot(x * 0.8 - 4, z + 18),
          windows: [firstWindow, spots.length - firstWindow],
          lamps: [firstLamp, lampSpots.length / 3 - firstLamp],
          on: true,
          changeAt: null,
          flickerUntil: 0,
        });
      }
    }
    [...this.blocks]
      .sort((a, b) => a.rank - b.rank)
      .forEach((block, i, all) => {
        block.rank = i / all.length;
      });

    const body = new THREE.InstancedMesh(
      new THREE.BoxGeometry(1, 1, 1),
      new THREE.MeshStandardMaterial({ roughness: 0.95 }),
      bodies.length,
    );
    bodies.forEach((item, i) => {
      body.setMatrixAt(i, item);
      body.setColorAt(i, bodyColors[i]!);
    });
    this.group.add(body);

    this.windowColors = spots.map((spot) => spot.color);
    this.windows = new THREE.InstancedMesh(
      new THREE.PlaneGeometry(0.2, 0.28),
      new THREE.MeshBasicMaterial({ toneMapped: false }),
      spots.length,
    );
    const turn = new THREE.Quaternion();
    const up = new THREE.Vector3(0, 1, 0);
    const one = new THREE.Vector3(1, 1, 1);
    spots.forEach((spot, i) => {
      matrix.compose(
        new THREE.Vector3(spot.x, spot.y, spot.z),
        turn.setFromAxisAngle(up, spot.turn),
        one,
      );
      this.windows.setMatrixAt(i, matrix);
      this.windows.setColorAt(i, spot.color);
    });
    this.group.add(this.windows);

    const points = (positions: number[], size: number) => {
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
      geometry.setAttribute(
        'color',
        new THREE.Float32BufferAttribute(new Float32Array(positions.length), 3),
      );
      return new THREE.Points(
        geometry,
        new THREE.PointsMaterial({
          size,
          map: dot,
          vertexColors: true,
          transparent: true,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
          toneMapped: false,
        }),
      );
    };
    this.lamps = points(lampSpots, 0.8);
    this.group.add(this.lamps);
    this.blocks.forEach((block) => this.paintBlock(block, 1));

    // Traffic: in a blackout it is the only light left in the streets.
    const carSpots: number[] = [];
    for (let i = 0; i < 46; i++) {
      const lane = Math.floor(random() * rows);
      this.carLanes.push({
        z: -19 - lane * 4 - (i % 2) * 0.4,
        offset: random() * 130,
        speed: (i % 2 ? 1 : -1) * (2 + random() * 1.6),
      });
      carSpots.push(0, 0.3, 0);
    }
    this.cars = points(carSpots, 0.45);
    const carColors = this.cars.geometry.getAttribute('color');
    const head = new THREE.Color(c.headlight);
    const tail = new THREE.Color(c.taillight);
    this.carLanes.forEach((_, i) => {
      const color = i % 2 ? head : tail;
      carColors.setXYZ(i, color.r, color.g, color.b);
    });
    this.group.add(this.cars);

    // Light of the city against the sky.
    this.glow = new THREE.Mesh(
      new THREE.PlaneGeometry(150, 34),
      new THREE.MeshBasicMaterial({
        map: glow,
        color: c.sodium,
        transparent: true,
        opacity: 0.4,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        fog: false,
      }),
    );
    this.glow.position.set(4, 5, -69);
    this.group.add(this.glow);
  }

  private paintBlock(block: Block, level: number): void {
    const color = new THREE.Color();
    for (let i = block.windows[0]; i < block.windows[0] + block.windows[1]; i++) {
      color.copy(this.off).lerp(this.windowColors[i]!, level);
      this.windows.setColorAt(i, color);
    }
    const lamps = this.lamps.geometry.getAttribute('color');
    for (let i = block.lamps[0]; i < block.lamps[0] + block.lamps[1]; i++) {
      lamps.setXYZ(i, this.lampOn.r * level, this.lampOn.g * level, this.lampOn.b * level);
    }
    if (this.windows.instanceColor) this.windows.instanceColor.needsUpdate = true;
    lamps.needsUpdate = true;
  }

  /** @param onFraction share of the city with power (0–1). */
  update(onFraction: number, time: number, delta: number): void {
    this.target = onFraction;
    for (const block of this.blocks) {
      const wanted = block.rank < onFraction;
      if (wanted === block.on) {
        block.changeAt = null;
      } else if (block.changeAt === null) {
        // Power is lost as a wave; it comes back block by block as operators restore it.
        block.changeAt = time + (wanted ? 0 : block.rank * WAVE_SECONDS);
      } else if (time >= block.changeAt) {
        block.on = wanted;
        block.changeAt = null;
        block.flickerUntil = wanted ? time + FLICKER_SECONDS : 0;
        if (!wanted) this.paintBlock(block, 0);
      }
      if (block.on && block.flickerUntil > 0) {
        const left = block.flickerUntil - time;
        if (left <= 0) {
          block.flickerUntil = 0;
          this.paintBlock(block, 1);
        } else {
          const t = 1 - left / FLICKER_SECONDS;
          this.paintBlock(block, t * (0.65 + 0.35 * Math.sin(t * 14)));
        }
      }
    }
    this.shown += (this.target - this.shown) * Math.min(1, delta * 2.5);
    this.glow.material.opacity = 0.42 * this.shown;

    const position = this.cars.geometry.getAttribute('position');
    this.carLanes.forEach((lane, i) => {
      const x = ((((lane.offset + time * lane.speed) % 130) + 130) % 130) - 65;
      position.setXYZ(i, x, 0.35, lane.z);
    });
    position.needsUpdate = true;
  }
}
