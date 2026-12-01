import * as THREE from 'three';
import { sceneColors as c } from '../theme';

/** Small building blocks shared by the models. */

const materials = new Map<string, THREE.MeshStandardMaterial>();

/** Matte paint, shared between meshes of the same color. */
export function paint(color: string, roughness = 0.85, metalness = 0): THREE.MeshStandardMaterial {
  const key = `${color}-${roughness}-${metalness}`;
  let material = materials.get(key);
  if (!material) {
    material = new THREE.MeshStandardMaterial({ color, roughness, metalness });
    materials.set(key, material);
  }
  return material;
}

export const steel = () => paint(c.steel, 0.55, 0.4);

export function box(
  parent: THREE.Object3D,
  size: [number, number, number],
  position: [number, number, number],
  material: THREE.Material,
): THREE.Mesh {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(...size), material);
  mesh.position.set(...position);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

export function cylinder(
  parent: THREE.Object3D,
  radius: [number, number],
  height: number,
  position: [number, number, number],
  material: THREE.Material,
  sides = 12,
): THREE.Mesh {
  const mesh = new THREE.Mesh(
    new THREE.CylinderGeometry(radius[0], radius[1], height, sides),
    material,
  );
  mesh.position.set(...position);
  mesh.castShadow = true;
  parent.add(mesh);
  return mesh;
}

/** Steel bar between two points. */
export function bar(
  parent: THREE.Object3D,
  a: THREE.Vector3,
  b: THREE.Vector3,
  radius: number,
  material: THREE.Material,
): void {
  const mesh = new THREE.Mesh(
    new THREE.CylinderGeometry(radius, radius, a.distanceTo(b), 5),
    material,
  );
  mesh.position.copy(a).lerp(b, 0.5);
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize());
  mesh.castShadow = true;
  parent.add(mesh);
}

/** Lattice column: four legs with zigzag bracing, narrowing upwards. */
export function lattice(
  parent: THREE.Object3D,
  base: THREE.Vector3,
  height: number,
  width: number,
  topWidth = width,
  panels = 5,
): void {
  const material = steel();
  const corner = (i: number, level: number) => {
    const half = (width + (topWidth - width) * (level / panels)) / 2;
    return new THREE.Vector3(
      base.x + (i === 0 || i === 3 ? -half : half),
      base.y + (height * level) / panels,
      base.z + (i < 2 ? -half : half),
    );
  };
  for (let i = 0; i < 4; i++) {
    bar(parent, corner(i, 0), corner(i, panels), 0.045, material);
    for (let level = 0; level < panels; level++) {
      const next = (i + 1) % 4;
      const flip = level % 2 === 0;
      bar(
        parent,
        corner(flip ? i : next, level),
        corner(flip ? next : i, level + 1),
        0.025,
        material,
      );
    }
  }
}

/** Porcelain insulator: stacked sheds of brown glaze. */
export function insulator(
  parent: THREE.Object3D,
  height: number,
  position: [number, number, number],
  radius = 0.16,
): void {
  const points: THREE.Vector2[] = [];
  const sheds = Math.max(4, Math.round(height / 0.16));
  for (let i = 0; i < sheds; i++) {
    const y = (height * i) / sheds;
    points.push(new THREE.Vector2(radius * 0.55, y));
    points.push(new THREE.Vector2(radius, y + (height / sheds) * 0.35));
    points.push(new THREE.Vector2(radius * 0.55, y + (height / sheds) * 0.7));
  }
  points.push(new THREE.Vector2(radius * 0.5, height));
  const mesh = new THREE.Mesh(new THREE.LatheGeometry(points, 12), paint(c.porcelain, 0.3));
  mesh.position.set(...position);
  mesh.castShadow = true;
  parent.add(mesh);
}

/** Hanging conductor between two points. */
export function sagging(a: THREE.Vector3, b: THREE.Vector3, sag: number): THREE.CatmullRomCurve3 {
  const points = Array.from({ length: 13 }, (_, i) => {
    const t = i / 12;
    const point = a.clone().lerp(b, t);
    point.y -= sag * 4 * t * (1 - t);
    return point;
  });
  return new THREE.CatmullRomCurve3(points);
}

/** Texture drawn by code. */
export function drawn(
  width: number,
  height: number,
  draw: (g: CanvasRenderingContext2D) => void,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext('2d');
  if (context) draw(context);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

/** Same sequence every time, so the city never changes. */
export function seeded(seed: number): () => number {
  let state = seed;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Speckled ground: gravel, soil or asphalt. */
export function speckled(color: string, strength: number, seed: number): THREE.CanvasTexture {
  const random = seeded(seed);
  const texture = drawn(256, 256, (g) => {
    g.fillStyle = color;
    g.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 5000; i++) {
      const light = random() > 0.5 ? 255 : 0;
      g.fillStyle = `rgba(${light},${light},${light},${random() * strength})`;
      const size = 1 + random() * 2;
      g.fillRect(random() * 256, random() * 256, size, size);
    }
  });
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  return texture;
}
