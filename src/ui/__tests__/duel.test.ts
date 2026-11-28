import { describe, expect, it } from 'vitest';
import { placeholder as data } from '../../engine/__tests__/fixtures';
import { duel } from '../../engine/simulation';
import { duelTimeline, duelVerdict } from '../logic/duel';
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
