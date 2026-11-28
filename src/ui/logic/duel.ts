import type { SubstationData } from '../../data/schema';
import { deepestLevel, outcomeFor, type DuelResult } from '../../engine/simulation';

export type DuelVerdict = 'saved' | 'partial' | 'blackout';

/** saved: the whole city keeps power; blackout: all of it goes off; partial otherwise. */
export function duelVerdict(cityOffPercent: number): DuelVerdict {
  if (cityOffPercent <= 0) return 'saved';
  if (cityOffPercent >= 100) return 'blackout';
  return 'partial';
}

/** State of the city while the attack animation advances. */
export interface DuelFrame {
  /** Assets reached so far, in route order. */
  reachedAssetIds: string[];
  /** City off for the deepest level reached so far (0 before the first asset). */
  cityOffPercent: number;
}

/**
 * One frame per attack step: frames[k] is the state after the attacker reaches k assets, so
 * frames[0] is the start and the last frame matches the duel result.
 */
export function duelTimeline(data: SubstationData, result: DuelResult): DuelFrame[] {
  const frames: DuelFrame[] = [];
  for (let k = 0; k <= result.reachedAssetIds.length; k++) {
    const reached = result.reachedAssetIds.slice(0, k);
    frames.push({
      reachedAssetIds: reached,
      cityOffPercent: outcomeFor(data, deepestLevel(data, reached)),
    });
  }
  return frames;
}
