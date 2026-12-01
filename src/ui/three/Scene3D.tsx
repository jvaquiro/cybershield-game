import { useEffect, useRef, type RefObject } from 'react';
import type { SubstationData } from '../../data/schema';
import type { SiegeState } from '../../engine/siege';
import { es } from '../../i18n/es';
import { compromisedAssets } from '../logic/siege';
import { SiegeScene, type SceneMood, type ScenePlate } from './SiegeScene';

/** What the scene draws. Written by the match, read on every frame. */
export interface SceneFeed {
  siege: SiegeState;
  drawTime: number;
  mood: SceneMood;
}

interface Scene3DProps {
  data: SubstationData;
  feed: RefObject<SceneFeed>;
  /** The computer cannot draw 3D: show the flat board instead. */
  onFail: () => void;
}

/** Name plates and captions over the picture. Moved by hand: they change on every frame. */
class PlateLayer {
  private readonly elements = new Map<string, HTMLElement>();

  constructor(
    private readonly host: HTMLElement,
    private readonly data: SubstationData,
  ) {}

  private create(id: string, siege: SiegeState): HTMLElement {
    const element = document.createElement('div');
    element.className = 'scene-plate absolute top-0 left-0 whitespace-nowrap';
    const asset = this.data.assets.find((item) => item.id === id);
    const route = this.data.routes.find((item) => item.id === id);
    if (asset) {
      element.textContent = asset.name;
      element.classList.add('scene-plate-asset');
    } else if (route) {
      const name = document.createElement('strong');
      name.textContent = route.name;
      const entry = document.createElement('span');
      entry.textContent = route.entry;
      element.append(name, entry);
      element.classList.add('scene-plate-entry');
    } else {
      const item = siege.intrusions.find((value) => `end-${value.id}` === id);
      if (item && item.status !== 'moving') {
        element.textContent = item.perfect ? es.siege.ends.perfect : es.siege.ends[item.status];
        element.classList.add('scene-plate-end', `scene-plate-${item.status}`);
        if (item.perfect) element.classList.add('scene-plate-perfect');
      }
    }
    this.host.append(element);
    return element;
  }

  update(plates: ScenePlate[], siege: SiegeState): void {
    const taken = compromisedAssets(this.data, siege);
    const used = new Set<string>();
    for (const { id, x, y } of plates) {
      used.add(id);
      let element = this.elements.get(id);
      if (!element) {
        element = this.create(id, siege);
        this.elements.set(id, element);
      }
      element.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) translate(-50%, -100%)`;
      element.classList.toggle('scene-plate-taken', taken.has(id));
    }
    for (const [id, element] of this.elements) {
      if (used.has(id)) continue;
      element.remove();
      this.elements.delete(id);
    }
  }
}

/** 3D view of the match. Keeps drawing between matches, with the city lit. */
export function Scene3D({ data, feed, onFail }: Scene3DProps) {
  const host = useRef<HTMLDivElement>(null);
  const plates = useRef<HTMLDivElement>(null);
  const fail = useRef(onFail);
  useEffect(() => {
    fail.current = onFail;
  }, [onFail]);

  useEffect(() => {
    if (!host.current || !plates.current) return;
    const container = host.current;
    const layer = plates.current;
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let scene: SiegeScene;
    try {
      scene = new SiegeScene(data, container, calm);
    } catch (error) {
      console.error(error);
      fail.current();
      return;
    }
    const labels = new PlateLayer(layer, data);
    let last = performance.now();
    let request = requestAnimationFrame(function loop(now) {
      const delta = Math.min(Math.max(now - last, 0) / 1000, 0.1);
      last = now;
      const { siege, drawTime, mood } = feed.current;
      const positions = scene.render(siege, drawTime, mood, delta);
      labels.update(positions, siege);
      request = requestAnimationFrame(loop);
    });
    const observer = new ResizeObserver(() => scene.resize());
    observer.observe(container);
    return () => {
      cancelAnimationFrame(request);
      observer.disconnect();
      scene.dispose();
      layer.replaceChildren();
    };
  }, [data, feed]);

  return (
    <div className="absolute inset-0 overflow-hidden" aria-hidden="true">
      <div ref={host} className="absolute inset-0" />
      <div ref={plates} className="absolute inset-0" />
    </div>
  );
}
