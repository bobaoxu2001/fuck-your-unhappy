/**
 * Local-only Reset Rank progression.
 *
 * Privacy contract:
 * - This module never accepts or persists vent text, monster copy, names, or
 *   contact details.
 * - Fixed public bosses are represented only by short slug IDs.
 * - Mood values affect neither XP nor persisted state.
 * - All stored data is bounded, schema-versioned, and defensively parsed.
 */
import { getDailyBossById } from "./dailyBoss";

export const PROGRESSION_SCHEMA_VERSION = 2 as const;
export const PROGRESSION_STORAGE_KEY = "unhappy-buster-progression-v2";
export const LEGACY_PROGRESS_STORAGE_KEY = "unhappy-buster-progress-v1";

export const MIN_RESET_RANK = 1;
export const MAX_RESET_RANK = 30;

export const PROGRESSION_XP = {
  completedRound: 40,
  diminishedRound: 10,
  fullRoundLimit: 3,
  diminishedRoundLimit: 5,
  firstRoundOfDay: 30,
  firstDailyBossOfDay: 50,
  newFixedBoss: 20,
  firstFriendChallengeOfDay: 20,
  firstMoodCheckOfDay: 10,
  weeklyRhythm: 100,
  weeklyRhythmTargetDays: 3,
  weeklyRhythmWindowDays: 7,
  weeklyRhythmCooldownDays: 7,
} as const;

export type CosmeticRewardKind =
  | "title"
  | "prop"
  | "scene_skin"
  | "finisher"
  | "frame"
  | "share_card"
  | "sticker_pack"
  | "counter_trail";

export interface CosmeticReward {
  level: number;
  id: string;
  kind: CosmeticRewardKind;
  label: string;
  cosmeticOnly: true;
}

/** Exactly one non-power reward per Reset Rank. */
export const RESET_RANK_REWARDS: readonly CosmeticReward[] = [
  { level: 1, id: "rookie-reset-title", kind: "title", label: "Rookie Reset", cosmeticOnly: true },
  { level: 2, id: "hammer-prop", kind: "prop", label: "Hammer", cosmeticOnly: true },
  { level: 3, id: "home-glow-scene", kind: "scene_skin", label: "Home Glow", cosmeticOnly: true },
  { level: 4, id: "rubber-chicken-prop", kind: "prop", label: "Rubber Chicken", cosmeticOnly: true },
  { level: 5, id: "tiny-menace-frame", kind: "frame", label: "Tiny Menace", cosmeticOnly: true },
  { level: 6, id: "classroom-chaos-scene", kind: "scene_skin", label: "Classroom Chaos", cosmeticOnly: true },
  { level: 7, id: "cooked-finisher", kind: "finisher", label: "COOKED!!", cosmeticOnly: true },
  { level: 8, id: "purple-counter-trail", kind: "counter_trail", label: "Purple Counter Trail", cosmeticOnly: true },
  { level: 9, id: "coffee-splash-prop", kind: "prop", label: "Coffee Splash", cosmeticOnly: true },
  { level: 10, id: "workplace-codex-frame", kind: "frame", label: "Workplace Codex", cosmeticOnly: true },
  { level: 11, id: "keyboard-prop", kind: "prop", label: "Keyboard", cosmeticOnly: true },
  { level: 12, id: "vibe-cleared-finisher", kind: "finisher", label: "VIBE CLEARED!!", cosmeticOnly: true },
  { level: 13, id: "after-hours-office-scene", kind: "scene_skin", label: "After-hours Office", cosmeticOnly: true },
  { level: 14, id: "safe-share-stickers", kind: "sticker_pack", label: "Safe Share Stickers", cosmeticOnly: true },
  { level: 15, id: "boundary-builder-title", kind: "title", label: "Boundary Builder", cosmeticOnly: true },
  { level: 16, id: "midnight-home-scene", kind: "scene_skin", label: "Midnight Home", cosmeticOnly: true },
  { level: 17, id: "muted-finisher", kind: "finisher", label: "MUTED!!", cosmeticOnly: true },
  { level: 18, id: "mastery-purple-frame", kind: "frame", label: "Mastery Purple", cosmeticOnly: true },
  { level: 19, id: "big-red-button-prop", kind: "prop", label: "Big Red Button", cosmeticOnly: true },
  { level: 20, id: "social-chaos-frame", kind: "frame", label: "Social Chaos", cosmeticOnly: true },
  { level: 21, id: "subway-scene", kind: "scene_skin", label: "Subway Showdown", cosmeticOnly: true },
  { level: 22, id: "comic-strip-share-card", kind: "share_card", label: "Comic Strip Card", cosmeticOnly: true },
  { level: 23, id: "out-of-office-stamp", kind: "prop", label: "Out-of-office Stamp", cosmeticOnly: true },
  { level: 24, id: "boundary-set-finisher", kind: "finisher", label: "BOUNDARY SET!!", cosmeticOnly: true },
  { level: 25, id: "unbothered-title", kind: "title", label: "Unbothered", cosmeticOnly: true },
  { level: 26, id: "moon-office-scene", kind: "scene_skin", label: "Moon Office", cosmeticOnly: true },
  { level: 27, id: "tiny-gavel-prop", kind: "prop", label: "Tiny Gavel", cosmeticOnly: true },
  { level: 28, id: "not-my-circus-finisher", kind: "finisher", label: "NOT MY CIRCUS!!", cosmeticOnly: true },
  { level: 29, id: "gold-counter-trail", kind: "counter_trail", label: "Gold Counter Trail", cosmeticOnly: true },
  { level: 30, id: "chief-vibe-officer-frame", kind: "frame", label: "Chief Vibe Officer", cosmeticOnly: true },
] as const;

export type RoundOutcome = "defeated" | "released" | "named";
export type RoundSource = "custom" | "scenario" | "daily" | "challenge";
export type MoodCheck = "better" | "same" | "worse";

export interface ProgressionDailyState {
  dayKey: string;
  roundsCompleted: number;
  dailyBossAwarded: boolean;
  friendChallengeAwarded: boolean;
  moodCheckAwarded: boolean;
}

export interface ProgressionState {
  schemaVersion: typeof PROGRESSION_SCHEMA_VERSION;
  totalXp: number;
  discoveredFixedBossIds: string[];
  activeDayKeys: string[];
  lastRhythmAwardDate?: string;
  daily: ProgressionDailyState;
}

export type ProgressionXpReason =
  | "round_completed"
  | "first_round_of_day"
  | "daily_boss_first"
  | "new_fixed_boss"
  | "friend_challenge_first"
  | "mood_check"
  | "weekly_rhythm";

export interface XpBreakdownItem {
  reason: ProgressionXpReason;
  xp: number;
}

export interface ProgressionAwardResult {
  state: ProgressionState;
  awardedXp: number;
  breakdown: XpBreakdownItem[];
  previousLevel: number;
  level: number;
  newRewards: CosmeticReward[];
}

export interface RoundCompletedEvent {
  type: "round_completed";
  /** Deliberately ignored for XP: choosing to stop early is never punished. */
  outcome: RoundOutcome;
  source: RoundSource;
  /** Only short curated/public boss slugs are accepted and persisted. */
  fixedBossId?: string;
}

export interface MoodCheckedEvent {
  type: "mood_checked";
  /** Deliberately ignored for XP and never persisted. */
  mood: MoodCheck;
}

export type ProgressionEvent = RoundCompletedEvent | MoodCheckedEvent;

export interface WeeklyRhythmStatus {
  activeDays: number;
  targetDays: number;
  windowDays: number;
  complete: boolean;
  rewardAvailable: boolean;
}

export interface ResetRankProgress {
  level: number;
  totalXp: number;
  xpIntoLevel: number;
  xpForNextLevel: number;
  percentToNextLevel: number;
  currentReward: CosmeticReward;
  nextReward?: CosmeticReward;
}

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

interface LegacyProgress {
  totalReleases?: unknown;
  streakDays?: unknown;
  lastReleaseDate?: unknown;
}

const MAX_FIXED_BOSS_IDS = 100;
const MAX_ACTIVE_DAY_KEYS = 35;
const MAX_DAILY_ROUNDS = 10_000;
const FIXED_BOSS_ID_PATTERN = /^[a-z0-9][a-z0-9-]{0,63}$/;
const DAY_KEY_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

function boundedInteger(value: unknown, maximum: number): number {
  if (typeof value !== "number" || !Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(maximum, Math.floor(value)));
}

export function isDayKey(value: unknown): value is string {
  if (typeof value !== "string" || !DAY_KEY_PATTERN.test(value)) return false;
  const timestamp = Date.parse(`${value}T00:00:00.000Z`);
  return Number.isFinite(timestamp) && new Date(timestamp).toISOString().slice(0, 10) === value;
}

export function getLocalDayKey(value: Date | string = new Date()): string {
  if (typeof value === "string" && isDayKey(value)) return value;
  const date = typeof value === "string" ? new Date(value) : value;
  if (Number.isNaN(date.getTime())) throw new Error("Invalid progression date");
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function addDays(dayKey: string, amount: number): string {
  const date = new Date(`${dayKey}T12:00:00.000Z`);
  date.setUTCDate(date.getUTCDate() + amount);
  return date.toISOString().slice(0, 10);
}

function daysBetween(earlier: string, later: string): number {
  return Math.floor(
    (Date.parse(`${later}T00:00:00.000Z`) - Date.parse(`${earlier}T00:00:00.000Z`))
      / 86_400_000,
  );
}

function normalizeFixedBossId(value: unknown): string | null {
  if (typeof value !== "string") return null;
  return FIXED_BOSS_ID_PATTERN.test(value) && getDailyBossById(value) ? value : null;
}

function uniqueRecentDayKeys(values: unknown, today: string): string[] {
  if (!Array.isArray(values)) return [];
  const minimum = addDays(today, -(MAX_ACTIVE_DAY_KEYS - 1));
  return [...new Set(values.filter(isDayKey))]
    .filter((day) => day >= minimum && day <= today)
    .sort()
    .slice(-MAX_ACTIVE_DAY_KEYS);
}

function emptyDaily(dayKey: string): ProgressionDailyState {
  return {
    dayKey,
    roundsCompleted: 0,
    dailyBossAwarded: false,
    friendChallengeAwarded: false,
    moodCheckAwarded: false,
  };
}

/** XP needed to move from `level` to `level + 1`. */
export function xpCostForNextLevel(level: number): number {
  const safeLevel = Math.max(MIN_RESET_RANK, Math.min(MAX_RESET_RANK, Math.floor(level)));
  if (safeLevel >= MAX_RESET_RANK) return 0;
  return 70 + 15 * (safeLevel - 1);
}

/** Cumulative XP required to enter a Reset Rank. */
export function xpRequiredForLevel(level: number): number {
  const target = Math.max(MIN_RESET_RANK, Math.min(MAX_RESET_RANK, Math.floor(level)));
  let total = 0;
  for (let current = MIN_RESET_RANK; current < target; current += 1) {
    total += xpCostForNextLevel(current);
  }
  return total;
}

export const MAX_PROGRESSION_XP = xpRequiredForLevel(MAX_RESET_RANK);

export function getResetRank(totalXp: number): number {
  const xp = boundedInteger(totalXp, MAX_PROGRESSION_XP);
  for (let level = MAX_RESET_RANK; level >= MIN_RESET_RANK; level -= 1) {
    if (xp >= xpRequiredForLevel(level)) return level;
  }
  return MIN_RESET_RANK;
}

export function getResetRankTitle(level: number): string {
  const safeLevel = Math.max(MIN_RESET_RANK, Math.min(MAX_RESET_RANK, Math.floor(level)));
  if (safeLevel >= 25) return "Chief Vibe Officer";
  if (safeLevel >= 19) return "Chaos Legend";
  if (safeLevel >= 13) return "Boss Buster";
  if (safeLevel >= 7) return "Mood Wrangler";
  if (safeLevel >= 3) return "Bonk Cadet";
  return "Bad Vibe Rookie";
}

export function getResetRankProgress(totalXp: number): ResetRankProgress {
  const xp = boundedInteger(totalXp, MAX_PROGRESSION_XP);
  const level = getResetRank(xp);
  const levelStart = xpRequiredForLevel(level);
  const cost = xpCostForNextLevel(level);
  const xpIntoLevel = xp - levelStart;
  return {
    level,
    totalXp: xp,
    xpIntoLevel,
    xpForNextLevel: cost,
    percentToNextLevel: cost === 0 ? 100 : Math.min(100, Math.round((xpIntoLevel / cost) * 100)),
    currentReward: RESET_RANK_REWARDS[level - 1],
    ...(level < MAX_RESET_RANK ? { nextReward: RESET_RANK_REWARDS[level] } : {}),
  };
}

export function getUnlockedProgressionRewards(totalXp: number): CosmeticReward[] {
  const level = getResetRank(totalXp);
  return RESET_RANK_REWARDS.slice(0, level);
}

export function createEmptyProgression(date: Date | string = new Date()): ProgressionState {
  const dayKey = getLocalDayKey(date);
  return {
    schemaVersion: PROGRESSION_SCHEMA_VERSION,
    totalXp: 0,
    discoveredFixedBossIds: [],
    activeDayKeys: [],
    daily: emptyDaily(dayKey),
  };
}

export function normalizeProgression(
  value: unknown,
  date: Date | string = new Date(),
): ProgressionState {
  const today = getLocalDayKey(date);
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return createEmptyProgression(today);
  }
  const record = value as Record<string, unknown>;
  if (record.schemaVersion !== PROGRESSION_SCHEMA_VERSION) {
    return createEmptyProgression(today);
  }
  const dailyRecord = record.daily && typeof record.daily === "object" && !Array.isArray(record.daily)
    ? record.daily as Record<string, unknown>
    : {};
  const storedDay = isDayKey(dailyRecord.dayKey) ? dailyRecord.dayKey : today;
  const daily = storedDay === today
    ? {
        dayKey: today,
        roundsCompleted: boundedInteger(dailyRecord.roundsCompleted, MAX_DAILY_ROUNDS),
        dailyBossAwarded: dailyRecord.dailyBossAwarded === true,
        friendChallengeAwarded: dailyRecord.friendChallengeAwarded === true,
        moodCheckAwarded: dailyRecord.moodCheckAwarded === true,
      }
    : emptyDaily(today);
  const discovered = Array.isArray(record.discoveredFixedBossIds)
    ? [...new Set(record.discoveredFixedBossIds.map(normalizeFixedBossId).filter((id): id is string => id !== null))]
        .slice(-MAX_FIXED_BOSS_IDS)
    : [];
  const lastRhythmAwardDate = isDayKey(record.lastRhythmAwardDate)
    && record.lastRhythmAwardDate <= today
    ? record.lastRhythmAwardDate
    : undefined;
  return {
    schemaVersion: PROGRESSION_SCHEMA_VERSION,
    totalXp: boundedInteger(record.totalXp, MAX_PROGRESSION_XP),
    discoveredFixedBossIds: discovered,
    activeDayKeys: uniqueRecentDayKeys(record.activeDayKeys, today),
    ...(lastRhythmAwardDate ? { lastRhythmAwardDate } : {}),
    daily,
  };
}

export function migrateLegacyProgression(
  legacy: unknown,
  date: Date | string = new Date(),
): ProgressionState {
  const today = getLocalDayKey(date);
  if (!legacy || typeof legacy !== "object" || Array.isArray(legacy)) {
    return createEmptyProgression(today);
  }
  const record = legacy as LegacyProgress;
  const releases = boundedInteger(record.totalReleases, MAX_DAILY_ROUNDS);
  const streak = boundedInteger(record.streakDays, MAX_ACTIVE_DAY_KEYS);
  const lastDay = isDayKey(record.lastReleaseDate) && record.lastReleaseDate <= today
    ? record.lastReleaseDate
    : undefined;
  const activeDayKeys = lastDay
    ? Array.from({ length: Math.min(streak, MAX_ACTIVE_DAY_KEYS) }, (_, index) =>
        addDays(lastDay, index - Math.min(streak, MAX_ACTIVE_DAY_KEYS) + 1))
    : [];
  const migrated: ProgressionState = {
    schemaVersion: PROGRESSION_SCHEMA_VERSION,
    totalXp: Math.min(MAX_PROGRESSION_XP, releases * PROGRESSION_XP.completedRound),
    discoveredFixedBossIds: [],
    activeDayKeys: uniqueRecentDayKeys(activeDayKeys, today),
    ...(lastDay && streak >= PROGRESSION_XP.weeklyRhythmTargetDays
      ? { lastRhythmAwardDate: lastDay }
      : {}),
    daily: lastDay === today && releases > 0
      ? {
          ...emptyDaily(today),
          roundsCompleted: 1,
        }
      : emptyDaily(today),
  };
  return migrated;
}

function prepareState(state: ProgressionState, dayKey: string): ProgressionState {
  return normalizeProgression(state, dayKey);
}

export function getWeeklyRhythmStatus(
  state: ProgressionState,
  date: Date | string = new Date(),
): WeeklyRhythmStatus {
  const today = getLocalDayKey(date);
  const normalized = normalizeProgression(state, today);
  const windowStart = addDays(today, -(PROGRESSION_XP.weeklyRhythmWindowDays - 1));
  const activeDays = normalized.activeDayKeys.filter((day) => day >= windowStart && day <= today).length;
  const cooldownComplete = !normalized.lastRhythmAwardDate
    || daysBetween(normalized.lastRhythmAwardDate, today) >= PROGRESSION_XP.weeklyRhythmCooldownDays;
  return {
    activeDays,
    targetDays: PROGRESSION_XP.weeklyRhythmTargetDays,
    windowDays: PROGRESSION_XP.weeklyRhythmWindowDays,
    complete: activeDays >= PROGRESSION_XP.weeklyRhythmTargetDays,
    rewardAvailable: activeDays >= PROGRESSION_XP.weeklyRhythmTargetDays && cooldownComplete,
  };
}

function rewardsBetween(previousLevel: number, nextLevel: number): CosmeticReward[] {
  if (nextLevel <= previousLevel) return [];
  return RESET_RANK_REWARDS.slice(previousLevel, nextLevel);
}

function buildResult(
  state: ProgressionState,
  previousXp: number,
  requested: readonly XpBreakdownItem[],
): ProgressionAwardResult {
  const availableXp = Math.max(0, MAX_PROGRESSION_XP - previousXp);
  let remaining = availableXp;
  const breakdown: XpBreakdownItem[] = [];
  for (const item of requested) {
    const granted = Math.min(item.xp, remaining);
    if (granted > 0) breakdown.push({ ...item, xp: granted });
    remaining -= granted;
  }
  const awardedXp = availableXp - remaining;
  const nextState = { ...state, totalXp: previousXp + awardedXp };
  const previousLevel = getResetRank(previousXp);
  const level = getResetRank(nextState.totalXp);
  return {
    state: nextState,
    awardedXp,
    breakdown,
    previousLevel,
    level,
    newRewards: rewardsBetween(previousLevel, level),
  };
}

function roundCompletionXp(roundsAlreadyCompleted: number): number {
  if (roundsAlreadyCompleted < PROGRESSION_XP.fullRoundLimit) {
    return PROGRESSION_XP.completedRound;
  }
  if (roundsAlreadyCompleted < PROGRESSION_XP.diminishedRoundLimit) {
    return PROGRESSION_XP.diminishedRound;
  }
  return 0;
}

export function awardCompletedRound(
  inputState: ProgressionState,
  event: Omit<RoundCompletedEvent, "type">,
  date: Date | string = new Date(),
): ProgressionAwardResult {
  const today = getLocalDayKey(date);
  const state = prepareState(inputState, today);
  const previousXp = state.totalXp;
  const requested: XpBreakdownItem[] = [];
  const roundsAlreadyCompleted = state.daily.roundsCompleted;
  const completionXp = roundCompletionXp(roundsAlreadyCompleted);
  if (completionXp > 0) requested.push({ reason: "round_completed", xp: completionXp });
  if (roundsAlreadyCompleted === 0) {
    requested.push({ reason: "first_round_of_day", xp: PROGRESSION_XP.firstRoundOfDay });
  }

  const daily = {
    ...state.daily,
    roundsCompleted: Math.min(MAX_DAILY_ROUNDS, roundsAlreadyCompleted + 1),
  };

  if (event.source === "daily" && !daily.dailyBossAwarded) {
    daily.dailyBossAwarded = true;
    requested.push({ reason: "daily_boss_first", xp: PROGRESSION_XP.firstDailyBossOfDay });
  }
  if (event.source === "challenge" && !daily.friendChallengeAwarded) {
    daily.friendChallengeAwarded = true;
    requested.push({ reason: "friend_challenge_first", xp: PROGRESSION_XP.firstFriendChallengeOfDay });
  }

  const fixedBossId = normalizeFixedBossId(event.fixedBossId);
  const discoveredFixedBossIds = [...state.discoveredFixedBossIds];
  if (fixedBossId && !discoveredFixedBossIds.includes(fixedBossId)) {
    discoveredFixedBossIds.push(fixedBossId);
    if (discoveredFixedBossIds.length > MAX_FIXED_BOSS_IDS) discoveredFixedBossIds.shift();
    requested.push({ reason: "new_fixed_boss", xp: PROGRESSION_XP.newFixedBoss });
  }

  const activeDayKeys = [...new Set([...state.activeDayKeys, today])]
    .sort()
    .slice(-MAX_ACTIVE_DAY_KEYS);
  let nextState: ProgressionState = {
    ...state,
    daily,
    discoveredFixedBossIds,
    activeDayKeys,
  };
  const rhythm = getWeeklyRhythmStatus(nextState, today);
  if (rhythm.rewardAvailable) {
    nextState = { ...nextState, lastRhythmAwardDate: today };
    requested.push({ reason: "weekly_rhythm", xp: PROGRESSION_XP.weeklyRhythm });
  }

  // `event.outcome` is intentionally not read. Defeating, releasing, and
  // naming the pattern earn identical progression for the same circumstances.
  return buildResult(nextState, previousXp, requested);
}

export function awardMoodCheck(
  inputState: ProgressionState,
  _mood: MoodCheck,
  date: Date | string = new Date(),
): ProgressionAwardResult {
  const today = getLocalDayKey(date);
  const state = prepareState(inputState, today);
  const previousXp = state.totalXp;
  if (state.daily.moodCheckAwarded) return buildResult(state, previousXp, []);
  const nextState: ProgressionState = {
    ...state,
    daily: { ...state.daily, moodCheckAwarded: true },
  };
  return buildResult(nextState, previousXp, [
    { reason: "mood_check", xp: PROGRESSION_XP.firstMoodCheckOfDay },
  ]);
}

export function applyProgressionEvent(
  state: ProgressionState,
  event: ProgressionEvent,
  date: Date | string = new Date(),
): ProgressionAwardResult {
  if (event.type === "mood_checked") return awardMoodCheck(state, event.mood, date);
  return awardCompletedRound(state, event, date);
}

function browserStorage(): StorageLike | null {
  if (typeof window === "undefined") return null;
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

export function readProgression(
  storage: StorageLike | null = browserStorage(),
  date: Date | string = new Date(),
): ProgressionState {
  const today = getLocalDayKey(date);
  if (!storage) return createEmptyProgression(today);

  try {
    const currentRaw = storage.getItem(PROGRESSION_STORAGE_KEY);
    if (currentRaw) {
      try {
        const parsed = JSON.parse(currentRaw) as unknown;
        if (parsed && typeof parsed === "object"
          && !Array.isArray(parsed)
          && (parsed as Record<string, unknown>).schemaVersion === PROGRESSION_SCHEMA_VERSION) {
          return normalizeProgression(parsed, today);
        }
      } catch {
        // A corrupt v2 record must not prevent recovery from legacy progress.
      }
    }
    const legacyRaw = storage.getItem(LEGACY_PROGRESS_STORAGE_KEY);
    if (!legacyRaw) return createEmptyProgression(today);
    try {
      return migrateLegacyProgression(JSON.parse(legacyRaw) as unknown, today);
    } catch {
      return createEmptyProgression(today);
    }
  } catch {
    return createEmptyProgression(today);
  }
}

export function writeProgression(
  state: ProgressionState,
  storage: StorageLike | null = browserStorage(),
  date: Date | string = new Date(),
): ProgressionState {
  const normalized = normalizeProgression(state, date);
  try {
    storage?.setItem(PROGRESSION_STORAGE_KEY, JSON.stringify(normalized));
  } catch {
    // Progression is optional; gameplay must continue without browser storage.
  }
  return normalized;
}

export function recordProgressionEvent(
  event: ProgressionEvent,
  options: {
    storage?: StorageLike | null;
    date?: Date | string;
  } = {},
): ProgressionAwardResult {
  const date = options.date ?? new Date();
  const storage = options.storage === undefined ? browserStorage() : options.storage;
  const current = readProgression(storage, date);
  const result = applyProgressionEvent(current, event, date);
  return { ...result, state: writeProgression(result.state, storage, date) };
}

export function clearProgression(
  storage: StorageLike | null = browserStorage(),
  date: Date | string = new Date(),
): ProgressionState {
  try {
    storage?.removeItem(PROGRESSION_STORAGE_KEY);
    storage?.removeItem(LEGACY_PROGRESS_STORAGE_KEY);
  } catch {
    // Return an empty in-memory state even when storage is unavailable.
  }
  return createEmptyProgression(date);
}
