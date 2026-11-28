import { describe, expect, it } from 'vitest';
import { placeholder as data } from '../../engine/__tests__/fixtures';
import { duel } from '../../engine/simulation';
import { duelTimeline, duelVerdict } from '../logic/duel';
import { attackPath, BLOCK_ARRIVAL, computeMapLayout } from '../logic/mapLayout';
import { idleState, kioskEnabled } from '../logic/idle';
import {
  addSave,
  emptyRanking,
  loadRanking,
  NAME_MAX_LENGTH,
  normalizeName,
  parseRanking,
  recordDuel,
  saveRanking,
  RANKING_STORAGE_KEY,
} from '../logic/ranking';

describe('duelVerdict', () => {
  it('classifies the city off percentage', () => {
    expect(duelVerdict(0)).toBe('saved');
    expect(duelVerdict(30)).toBe('partial');
    expect(duelVerdict(100)).toBe('blackout');
  });
});

describe('duelTimeline', () => {
  it('lights go off as the attack reaches deeper levels', () => {
    // dual-auth stops remote before breakers: corporate (4), scada (3), ied (1).
    const frames = duelTimeline(data, duel(data, 'dual-auth', 'remote'));
    expect(frames.map((frame) => frame.reachedAssetIds.length)).toEqual([0, 1, 2, 3]);
    expect(frames.map((frame) => frame.cityOffPercent)).toEqual([0, 0, 0, 30]);
  });

  it('a control that does not touch the route lets the attack reach the process level', () => {
    const frames = duelTimeline(data, duel(data, 'segmentation', 'local'));
    expect(frames.map((frame) => frame.cityOffPercent)).toEqual([0, 0, 30, 100]);
    expect(frames.at(-1)!.reachedAssetIds).toEqual(['hmi', 'ied', 'breakers']);
  });

  it('blocked at the entry: a single frame with the city on', () => {
    expect(duelTimeline(data, duel(data, 'usb-policy', 'local'))).toEqual([
      { reachedAssetIds: [], cityOffPercent: 0 },
    ]);
  });
});

describe('ranking', () => {
  it('normalizes names', () => {
    expect(normalizeName('  Ana   María ')).toBe('Ana María');
    expect(normalizeName('x'.repeat(40))).toHaveLength(NAME_MAX_LENGTH);
    expect(normalizeName('   ')).toBe('');
  });

  it('records duels and cities saved', () => {
    const ranking = recordDuel(recordDuel(emptyRanking(), true), false);
    expect(ranking).toMatchObject({ duels: 2, citiesSaved: 1 });
  });

  it('merges names ignoring case and accents and sorts by cities saved', () => {
    let ranking = addSave(emptyRanking(), 'Beto');
    ranking = addSave(ranking, 'Andrés');
    ranking = addSave(ranking, 'andres');
    ranking = addSave(ranking, '  ');
    expect(ranking.entries).toEqual([
      { name: 'Andrés', saved: 2 },
      { name: 'Beto', saved: 1 },
    ]);
  });

  it('ties on cities saved go alphabetical', () => {
    const ranking = addSave(addSave(emptyRanking(), 'Zoe'), 'Ana');
    expect(ranking.entries.map((entry) => entry.name)).toEqual(['Ana', 'Zoe']);
  });

  it('parses stored data defensively', () => {
    expect(parseRanking(null)).toEqual(emptyRanking());
    expect(parseRanking('not json')).toEqual(emptyRanking());
    expect(parseRanking('[1,2]')).toEqual(emptyRanking());
    expect(
      parseRanking(
        JSON.stringify({
          duels: 5,
          citiesSaved: -1,
          entries: [
            { name: 'Ana', saved: 1 },
            { name: '', saved: 3 },
            { name: 'Zoe', saved: 2 },
            { saved: 9 },
          ],
        }),
      ),
    ).toEqual({
      duels: 5,
      citiesSaved: 0,
      entries: [
        { name: 'Zoe', saved: 2 },
        { name: 'Ana', saved: 1 },
      ],
    });
  });

  it('round-trips through storage and survives blocked storage', () => {
    const store = new Map<string, string>();
    const storage = {
      getItem: (key: string) => store.get(key) ?? null,
      setItem: (key: string, value: string) => void store.set(key, value),
    };
    const ranking = addSave(recordDuel(emptyRanking(), true), 'Ana');
    saveRanking(storage, ranking);
    expect(store.has(RANKING_STORAGE_KEY)).toBe(true);
    expect(loadRanking(storage)).toEqual(ranking);

    const blocked = {
      getItem: () => {
        throw new Error('SecurityError');
      },
      setItem: () => {
        throw new Error('QuotaExceededError');
      },
    };
    expect(loadRanking(blocked)).toEqual(emptyRanking());
    expect(() => saveRanking(blocked, ranking)).not.toThrow();
    expect(loadRanking(undefined)).toEqual(emptyRanking());
  });
});

describe('attackPath', () => {
  const layout = computeMapLayout(data);

  it('runs from the entry through every reached asset to the block', () => {
    const result = duel(data, 'firmware-check', 'local');
    const path = attackPath(layout, 'local', result.reachedAssetIds, result.blockedAt);
    const seg1 = layout.routes.find((route) => route.routeId === 'local')!.segments[1]!;
    expect(path.times).toEqual([0, 1, 1 + BLOCK_ARRIVAL]);
    expect(path.points[1]).toEqual({ x: layout.assets.hmi!.x, y: layout.assets.hmi!.y });
    expect(path.points[2]).toEqual({
      x: (seg1.from.x + seg1.to.x) / 2,
      y: (seg1.from.y + seg1.to.y) / 2,
    });
  });

  it('ends on the last asset when nothing blocks the route', () => {
    const result = duel(data, 'usb-policy', 'remote');
    const path = attackPath(layout, 'remote', result.reachedAssetIds, result.blockedAt);
    expect(path.times).toEqual([0, 1, 2, 3, 4]);
    expect(path.points.at(-1)).toEqual({
      x: layout.assets.breakers!.x,
      y: layout.assets.breakers!.y,
    });
  });
});

describe('idle', () => {
  it('warns in the last 10 s and expires at 30 s', () => {
    expect(idleState(0)).toEqual({ expired: false, secondsLeft: null });
    expect(idleState(19_999)).toEqual({ expired: false, secondsLeft: null });
    expect(idleState(20_000)).toEqual({ expired: false, secondsLeft: 10 });
    expect(idleState(29_100)).toEqual({ expired: false, secondsLeft: 1 });
    expect(idleState(30_000)).toEqual({ expired: true, secondsLeft: null });
  });

  it('kiosk mode can be turned off from the URL', () => {
    expect(kioskEnabled('')).toBe(true);
    expect(kioskEnabled('?kiosk=off')).toBe(false);
    expect(kioskEnabled('?kiosk=on')).toBe(true);
  });
});
