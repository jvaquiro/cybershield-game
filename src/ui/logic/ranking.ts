/** Local ranking of "cities saved", kept in the browser of the fair device. */

export interface RankingEntry {
  name: string;
  saved: number;
}

export interface Ranking {
  /** Sorted: most cities saved first, then name. */
  entries: RankingEntry[];
  duels: number;
  citiesSaved: number;
}

export const NAME_MAX_LENGTH = 16;
export const RANKING_STORAGE_KEY = 'cybershield.ranking.v1';

export function emptyRanking(): Ranking {
  return { entries: [], duels: 0, citiesSaved: 0 };
}

/** Trims, collapses inner spaces and cuts to NAME_MAX_LENGTH. Empty result means "no name". */
export function normalizeName(name: string): string {
  return name.trim().replace(/\s+/g, ' ').slice(0, NAME_MAX_LENGTH).trim();
}

const collator = new Intl.Collator('es', { sensitivity: 'base' });

function sortEntries(entries: RankingEntry[]): RankingEntry[] {
  return [...entries].sort((a, b) => b.saved - a.saved || collator.compare(a.name, b.name));
}

const isCount = (value: unknown): value is number =>
  typeof value === 'number' && Number.isInteger(value) && value >= 0;

/** Reads stored JSON; anything missing or malformed falls back to an empty ranking. */
export function parseRanking(raw: string | null): Ranking {
  if (!raw) return emptyRanking();
  let value: unknown;
  try {
    value = JSON.parse(raw);
  } catch {
    return emptyRanking();
  }
  if (typeof value !== 'object' || value === null) return emptyRanking();
  const { entries, duels, citiesSaved } = value as Record<string, unknown>;
  const valid = Array.isArray(entries)
    ? entries.filter(
        (entry): entry is RankingEntry =>
          typeof entry === 'object' &&
          entry !== null &&
          typeof (entry as RankingEntry).name === 'string' &&
          normalizeName((entry as RankingEntry).name) !== '' &&
          isCount((entry as RankingEntry).saved),
      )
    : [];
  return {
    entries: sortEntries(valid.map((entry) => ({ name: entry.name, saved: entry.saved }))),
    duels: isCount(duels) ? duels : 0,
    citiesSaved: isCount(citiesSaved) ? citiesSaved : 0,
  };
}

/** Counts a finished duel; `saved` when the defender kept the whole city on. */
export function recordDuel(ranking: Ranking, saved: boolean): Ranking {
  return {
    ...ranking,
    duels: ranking.duels + 1,
    citiesSaved: ranking.citiesSaved + (saved ? 1 : 0),
  };
}

/** Adds one saved city to a defender. Names match ignoring case and accents. */
export function addSave(ranking: Ranking, rawName: string): Ranking {
  const name = normalizeName(rawName);
  if (!name) return ranking;
  const existing = ranking.entries.find((entry) => collator.compare(entry.name, name) === 0);
  const entries = existing
    ? ranking.entries.map((entry) =>
        entry === existing ? { ...entry, saved: entry.saved + 1 } : entry,
      )
    : [...ranking.entries, { name, saved: 1 }];
  return { ...ranking, entries: sortEntries(entries) };
}

/** Storage can be missing or blocked (private mode, file://): never let it break the game. */
export function loadRanking(storage: Pick<Storage, 'getItem'> | undefined): Ranking {
  try {
    return parseRanking(storage?.getItem(RANKING_STORAGE_KEY) ?? null);
  } catch {
    return emptyRanking();
  }
}

export function saveRanking(storage: Pick<Storage, 'setItem'> | undefined, ranking: Ranking): void {
  try {
    storage?.setItem(RANKING_STORAGE_KEY, JSON.stringify(ranking));
  } catch {
    // Quota or blocked storage: the ranking just lives for this session.
  }
}

/** localStorage, or undefined where reading it throws (blocked storage). */
export function browserStorage(): Storage | undefined {
  try {
    return window.localStorage;
  } catch {
    return undefined;
  }
}
