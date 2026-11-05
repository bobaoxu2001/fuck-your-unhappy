import { getDailyBossById, getUtcDateKey } from "./dailyBoss";
import type { ArenaMode, MonsterData, ReleaseOutcome } from "./types";

const COLLECTION_SCHEMA_VERSION = 1 as const;
const STORAGE_KEY = "unhappy-buster-collection-v1";
const MAX_ENCOUNTERS = 100;
const MAX_COUNTER = 1_000_000;

export type UnlockKind = "prop" | "scene" | "finisher";
export type UnlockMetric = "encounters" | "defeated" | "uniqueArchetypes" | "uniqueVibes" | "bestCombo";

export interface EncounterInput {
  monster: Pick<MonsterData, "name" | "archetype" | "vibe">;
  outcome: ReleaseOutcome;
  date?: Date | string;
  bestCombo?: number;
  bestTimeMs?: number;
  fixedBossId?: string;
  arenaMode?: ArenaMode;
  accuracyPercent?: number;
  uniqueAttackCount?: number;
}

export interface CollectionEncounter {
  /** Fictional display label generated for the cartoon monster; never the vent. */
  name: string;
  archetype: string;
  vibe: MonsterData["vibe"];
  outcome: ReleaseOutcome;
  dateKey: string;
  bestCombo?: number;
  bestTimeMs?: number;
  fixedBossId?: string;
  arenaMode?: ArenaMode;
  accuracyPercent?: number;
  uniqueAttackCount?: number;
}

interface StoredCollection {
  schemaVersion: typeof COLLECTION_SCHEMA_VERSION;
  encounters: CollectionEncounter[];
  preservedUnlockIds: string[];
  publicBossMastery: BossMastery[];
}

export interface CollectionStats {
  encounters: number;
  defeated: number;
  released: number;
  named: number;
  uniqueArchetypes: number;
  uniqueVibes: number;
  bestCombo: number;
  bestTimeMs?: number;
}

export interface UnlockDefinition {
  id: string;
  kind: UnlockKind;
  label: string;
  emoji: string;
  metric: UnlockMetric;
  target: number;
  requirement: string;
}

export interface UnlockStatus extends UnlockDefinition {
  unlocked: boolean;
  current: number;
}

export interface CollectionSnapshot extends StoredCollection {
  stats: CollectionStats;
  archetypes: string[];
  vibes: MonsterData["vibe"][];
  unlocks: UnlockStatus[];
  publicBossMastery: BossMastery[];
}

export interface BossMastery {
  bossId: string;
  stars: 1 | 2 | 3;
  bestAccuracy: number;
  bestTimeMs?: number;
}

export const UNLOCK_CATALOG: readonly UnlockDefinition[] = [
  { id: "slipper", kind: "prop", label: "Slipper", emoji: "🩴", metric: "encounters", target: 0, requirement: "Available from the start" },
  { id: "office", kind: "scene", label: "Office", emoji: "🏢", metric: "encounters", target: 0, requirement: "Available from the start" },
  { id: "released", kind: "finisher", label: "RELEASED!!", emoji: "✨", metric: "encounters", target: 0, requirement: "Available from the start" },
  { id: "hammer", kind: "prop", label: "Hammer", emoji: "🔨", metric: "encounters", target: 1, requirement: "Finish 1 round" },
  { id: "chicken", kind: "prop", label: "Rubber Chicken", emoji: "🐔", metric: "encounters", target: 2, requirement: "Finish 2 rounds" },
  { id: "home", kind: "scene", label: "Home", emoji: "🏠", metric: "encounters", target: 3, requirement: "Finish 3 rounds" },
  { id: "cooked", kind: "finisher", label: "COOKED!!", emoji: "🏆", metric: "bestCombo", target: 6, requirement: "Reach a 6-hit combo" },
  { id: "classroom", kind: "scene", label: "Classroom", emoji: "🏫", metric: "uniqueArchetypes", target: 3, requirement: "Discover 3 monster types" },
  { id: "coffee", kind: "prop", label: "Coffee Splash", emoji: "☕", metric: "uniqueVibes", target: 4, requirement: "Discover 4 stress vibes" },
  { id: "keyboard", kind: "prop", label: "Keyboard", emoji: "⌨️", metric: "encounters", target: 6, requirement: "Finish 6 rounds" },
  { id: "vibe-cleared", kind: "finisher", label: "VIBE CLEARED!!", emoji: "⚡", metric: "encounters", target: 8, requirement: "Finish 8 rounds" },
] as const;

const LEGACY_UNLOCK_THRESHOLDS: Readonly<Record<string, { metric: UnlockMetric; target: number }>> = {
  slipper: { metric: "encounters", target: 0 },
  office: { metric: "encounters", target: 0 },
  released: { metric: "encounters", target: 0 },
  hammer: { metric: "encounters", target: 1 },
  chicken: { metric: "defeated", target: 1 },
  home: { metric: "encounters", target: 2 },
  cooked: { metric: "bestCombo", target: 4 },
  classroom: { metric: "uniqueArchetypes", target: 3 },
  coffee: { metric: "uniqueVibes", target: 3 },
  keyboard: { metric: "defeated", target: 5 },
  "vibe-cleared": { metric: "encounters", target: 7 },
};

const VIBES: readonly MonsterData["vibe"][] = [
  "corporate",
  "family",
  "dating",
  "friendship",
  "school",
  "online",
  "general",
];
const OUTCOMES: readonly ReleaseOutcome[] = ["defeated", "released", "named"];

function getBrowserStorage(): Storage | null {
  if (typeof window === "undefined") return null;
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

function boundedInteger(value: unknown, maximum: number) {
  if (typeof value !== "number" || !Number.isFinite(value)) return undefined;
  return Math.max(0, Math.min(maximum, Math.round(value)));
}

function safeFictionalLabel(value: unknown, fallback: string, maxLength: number) {
  if (typeof value !== "string") return fallback;
  const cleaned = value
    .normalize("NFKC")
    .replace(/[\u0000-\u001f\u007f]/g, " ")
    .replace(/\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi, "[private]")
    .replace(/(?:https?:\/\/|www\.)\S+/gi, "[private]")
    .replace(/(?<!\w)(?:\+?\d[\d\s().-]{7,}\d)(?!\w)/g, "[private]")
    .replace(/(^|\s)@[A-Z0-9_]{2,32}\b/gi, "$1[private]")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, maxLength);
  return cleaned || fallback;
}

function normalizeEncounter(value: unknown): CollectionEncounter | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const record = value as Record<string, unknown>;
  if (!VIBES.includes(record.vibe as MonsterData["vibe"])
    || !OUTCOMES.includes(record.outcome as ReleaseOutcome)) return null;
  let dateKey: string;
  try {
    dateKey = getUtcDateKey(typeof record.dateKey === "string" ? record.dateKey : "");
  } catch {
    return null;
  }
  const bestCombo = boundedInteger(record.bestCombo, 9_999);
  const bestTimeMs = boundedInteger(record.bestTimeMs, 3_600_000);
  const accuracyPercent = boundedInteger(record.accuracyPercent, 100);
  const uniqueAttackCount = boundedInteger(record.uniqueAttackCount, 3);
  const fixedBossId = typeof record.fixedBossId === "string" && getDailyBossById(record.fixedBossId)
    ? record.fixedBossId
    : undefined;
  const arenaMode = record.arenaMode === "calm" || record.arenaMode === "arcade"
    ? record.arenaMode
    : undefined;
  return {
    name: safeFictionalLabel(record.name, "Mystery Monster", 48),
    archetype: safeFictionalLabel(record.archetype, "mystery pattern", 48).toLowerCase(),
    vibe: record.vibe as MonsterData["vibe"],
    outcome: record.outcome as ReleaseOutcome,
    dateKey,
    ...(bestCombo === undefined ? {} : { bestCombo }),
    ...(bestTimeMs === undefined || bestTimeMs === 0 ? {} : { bestTimeMs }),
    ...(fixedBossId ? { fixedBossId } : {}),
    ...(arenaMode ? { arenaMode } : {}),
    ...(accuracyPercent === undefined ? {} : { accuracyPercent }),
    ...(uniqueAttackCount === undefined ? {} : { uniqueAttackCount }),
  };
}

function normalizeBossMastery(value: unknown): BossMastery | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const record = value as Record<string, unknown>;
  if (typeof record.bossId !== "string" || !getDailyBossById(record.bossId)) return null;
  const stars = boundedInteger(record.stars, 3);
  const bestAccuracy = boundedInteger(record.bestAccuracy, 100);
  const bestTimeMs = boundedInteger(record.bestTimeMs, 3_600_000);
  if (!stars || stars < 1 || bestAccuracy === undefined) return null;
  return {
    bossId: record.bossId,
    stars: stars as 1 | 2 | 3,
    bestAccuracy,
    ...(bestTimeMs ? { bestTimeMs } : {}),
  };
}

function masteryForEncounter(encounter: CollectionEncounter): BossMastery | null {
  if (!encounter.fixedBossId) return null;
  const accuracy = encounter.accuracyPercent ?? 0;
  const stars: 1 | 2 | 3 = encounter.outcome === "defeated"
    && encounter.arenaMode === "arcade"
    && accuracy >= 90
    && (encounter.uniqueAttackCount ?? 0) >= 3
    ? 3
    : encounter.outcome === "defeated" && encounter.arenaMode === "arcade" && accuracy >= 75
      ? 2
      : 1;
  return {
    bossId: encounter.fixedBossId,
    stars,
    bestAccuracy: accuracy,
    ...(encounter.bestTimeMs ? { bestTimeMs: encounter.bestTimeMs } : {}),
  };
}

function mergeBossMastery(
  existing: readonly BossMastery[],
  encounters: readonly CollectionEncounter[],
): BossMastery[] {
  const byBoss = new Map(existing.map((item) => [item.bossId, item]));
  for (const encounter of encounters) {
    const candidate = masteryForEncounter(encounter);
    if (!candidate) continue;
    const previous = byBoss.get(candidate.bossId);
    byBoss.set(candidate.bossId, {
      bossId: candidate.bossId,
      stars: Math.max(previous?.stars ?? 1, candidate.stars) as 1 | 2 | 3,
      bestAccuracy: Math.max(previous?.bestAccuracy ?? 0, candidate.bestAccuracy),
      ...((previous?.bestTimeMs || candidate.bestTimeMs)
        ? { bestTimeMs: Math.min(previous?.bestTimeMs ?? Number.POSITIVE_INFINITY, candidate.bestTimeMs ?? Number.POSITIVE_INFINITY) }
        : {}),
    });
  }
  return [...byBoss.values()]
    .filter(({ bossId }) => Boolean(getDailyBossById(bossId)))
    .sort(({ bossId: left }, { bossId: right }) => left.localeCompare(right));
}

function emptyStoredCollection(): StoredCollection {
  return {
    schemaVersion: COLLECTION_SCHEMA_VERSION,
    encounters: [],
    preservedUnlockIds: [],
    publicBossMastery: [],
  };
}

function readStoredCollection(storage = getBrowserStorage()): StoredCollection {
  if (!storage) return emptyStoredCollection();
  try {
    const parsed = JSON.parse(storage.getItem(STORAGE_KEY) ?? "null") as unknown;
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return emptyStoredCollection();
    const record = parsed as Record<string, unknown>;
    if (record.schemaVersion !== COLLECTION_SCHEMA_VERSION || !Array.isArray(record.encounters)) {
      return emptyStoredCollection();
    }
    const encounters = record.encounters
      .map(normalizeEncounter)
      .filter((item): item is CollectionEncounter => item !== null)
      .slice(-MAX_ENCOUNTERS);
    const storedUnlockIds = Array.isArray(record.preservedUnlockIds)
      ? record.preservedUnlockIds.filter((id): id is string => typeof id === "string" && UNLOCK_CATALOG.some((item) => item.id === id))
      : null;
    const legacyStats = collectionStats(encounters);
    const preservedUnlockIds = storedUnlockIds ?? Object.entries(LEGACY_UNLOCK_THRESHOLDS)
      .filter(([, requirement]) => legacyStats[requirement.metric] >= requirement.target)
      .map(([id]) => id);
    const storedMastery = Array.isArray(record.publicBossMastery)
      ? record.publicBossMastery.map(normalizeBossMastery).filter((item): item is BossMastery => item !== null)
      : [];
    return {
      schemaVersion: COLLECTION_SCHEMA_VERSION,
      encounters,
      preservedUnlockIds,
      publicBossMastery: mergeBossMastery(storedMastery, encounters),
    };
  } catch {
    return emptyStoredCollection();
  }
}

function collectionStats(encounters: readonly CollectionEncounter[]): CollectionStats {
  const times = encounters
    .map(({ bestTimeMs }) => bestTimeMs)
    .filter((value): value is number => typeof value === "number" && value > 0);
  return {
    encounters: Math.min(encounters.length, MAX_COUNTER),
    defeated: encounters.filter(({ outcome }) => outcome === "defeated").length,
    released: encounters.filter(({ outcome }) => outcome === "released").length,
    named: encounters.filter(({ outcome }) => outcome === "named").length,
    uniqueArchetypes: new Set(encounters.map(({ archetype }) => archetype)).size,
    uniqueVibes: new Set(encounters.map(({ vibe }) => vibe)).size,
    bestCombo: Math.max(0, ...encounters.map(({ bestCombo = 0 }) => bestCombo)),
    ...(times.length === 0 ? {} : { bestTimeMs: Math.min(...times) }),
  };
}

export function getUnlocks(stats: CollectionStats, preservedUnlockIds: readonly string[] = []): UnlockStatus[] {
  const preserved = new Set(preservedUnlockIds);
  return UNLOCK_CATALOG.map((definition) => {
    const current = stats[definition.metric];
    return {
      ...definition,
      current,
      unlocked: preserved.has(definition.id) || current >= definition.target,
    };
  });
}

function snapshot(stored: StoredCollection): CollectionSnapshot {
  const stats = collectionStats(stored.encounters);
  const publicBossMastery = mergeBossMastery(stored.publicBossMastery, stored.encounters);
  return {
    ...stored,
    stats,
    archetypes: [...new Set(stored.encounters.map(({ archetype }) => archetype))].sort(),
    vibes: [...new Set(stored.encounters.map(({ vibe }) => vibe))].sort(),
    unlocks: getUnlocks(stats, stored.preservedUnlockIds),
    publicBossMastery,
  };
}

export function readCollection(): CollectionSnapshot {
  return snapshot(readStoredCollection());
}

/** Stable empty view for the server and first client render. */
export function createEmptyCollectionSnapshot(): CollectionSnapshot {
  return snapshot(emptyStoredCollection());
}

/** Persists only fictional monster metadata and bounded game stats; no vent is accepted. */
export function recordEncounter(input: EncounterInput): CollectionSnapshot {
  const stored = readStoredCollection();
  const encounter = normalizeEncounter({
    name: input.monster.name,
    archetype: input.monster.archetype,
    vibe: input.monster.vibe,
    outcome: input.outcome,
    dateKey: getUtcDateKey(input.date ?? new Date()),
    bestCombo: input.bestCombo,
    bestTimeMs: input.bestTimeMs,
    fixedBossId: input.fixedBossId,
    arenaMode: input.arenaMode,
    accuracyPercent: input.accuracyPercent,
    uniqueAttackCount: input.uniqueAttackCount,
  });
  if (!encounter) return snapshot(stored);
  const encounters = [...stored.encounters, encounter].slice(-MAX_ENCOUNTERS);
  const previewStats = collectionStats(encounters);
  const preservedUnlockIds = [...new Set([
    ...stored.preservedUnlockIds,
    ...getUnlocks(previewStats, stored.preservedUnlockIds).filter(({ unlocked }) => unlocked).map(({ id }) => id),
  ])];
  const next: StoredCollection = {
    schemaVersion: COLLECTION_SCHEMA_VERSION,
    encounters,
    preservedUnlockIds,
    publicBossMastery: mergeBossMastery(stored.publicBossMastery, [encounter]),
  };
  const storage = getBrowserStorage();
  try {
    storage?.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Gameplay still works when storage is unavailable or full.
  }
  return snapshot(next);
}

export function getNextUnlock(snapshot: CollectionSnapshot): UnlockStatus | undefined {
  return snapshot.unlocks.find(({ unlocked }) => !unlocked);
}

export function remainingForUnlock(unlock: UnlockStatus) {
  return Math.max(0, unlock.target - unlock.current);
}

export function getNewUnlocks(
  before: CollectionSnapshot,
  after: CollectionSnapshot,
): UnlockStatus[] {
  const previouslyUnlocked = new Set(before.unlocks.filter(({ unlocked }) => unlocked).map(({ id }) => id));
  return after.unlocks.filter(({ id, unlocked }) => unlocked && !previouslyUnlocked.has(id));
}

export function exportCollection(): string {
  const current = readCollection();
  return JSON.stringify({
    schemaVersion: current.schemaVersion,
    encounters: current.encounters,
    stats: current.stats,
    archetypes: current.archetypes,
    vibes: current.vibes,
    unlockedIds: current.unlocks.filter(({ unlocked }) => unlocked).map(({ id }) => id),
    publicBossMastery: current.publicBossMastery,
  }, null, 2);
}

export function clearCollection(): CollectionSnapshot {
  try {
    getBrowserStorage()?.removeItem(STORAGE_KEY);
  } catch {
    // Return the empty in-memory view even if browser storage is unavailable.
  }
  return snapshot(emptyStoredCollection());
}
