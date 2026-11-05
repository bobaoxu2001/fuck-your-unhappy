/**
 * PMF report over anonymous, TTL-bound Redis sets.
 *
 * Funnel rates use distinct sessions across the report window. Retention is
 * anchored once, on each install's first completed fight, so repeat players
 * never enter the cohort denominator more than once.
 */
import {
  ARENA_RESULTS,
  BOSS_SOURCES,
  DURATION_BUCKETS,
  ENTRY_TYPES,
  GENERATION_MODES,
  REMOTE_EVENT_NAMES,
  SHARE_CHANNELS,
} from "./analyticsSchema";
import {
  SOURCE_UNKNOWN,
  StoreReader,
  compKey,
  compSrcKey,
  dailyInstallKey,
  dailySessionKey,
  firstCompletionCohortKey,
  firstCompletionSrcKey,
  firstVisitCohortKey,
  secondFightKey,
  sourceIndexKey,
} from "./analyticsStorage";

const REPORT_EVENTS = [
  "visit",
  "start",
  "boss_revealed",
  "arena_started",
  "first_attack",
  "arena_completed",
  "challenge_landed",
  "challenge_started",
  "challenge_completed",
  "share_attempt",
  "share_success",
] as const;

type ReportEvent = (typeof REPORT_EVENTS)[number];

const MAX_SOURCES = 40;
const MAX_SCAN_KEYS = 10_000;
const MAX_SCAN_ITERATIONS = 100;
const MAX_SCAN_ITEMS_PER_KEY = 50_000;
const SCAN_BATCH_SIZE = 64;
const SCAN_COUNT = 500;

export function addDays(dayKey: string, delta: number): string {
  const date = new Date(dayKey + "T12:00:00.000Z");
  date.setUTCDate(date.getUTCDate() + delta);
  return date.toISOString().slice(0, 10);
}

/** Ascending UTC day keys ending at todayKey. */
export function utcDayKeysBack(todayKey: string, days: number): string[] {
  const list: string[] = [];
  for (let offset = days - 1; offset >= 0; offset -= 1) {
    list.push(addDays(todayKey, -offset));
  }
  return list;
}

function pct(numerator: number, denominator: number): number | null {
  if (!Number.isFinite(numerator) || !Number.isFinite(denominator) || denominator <= 0) return null;
  return Math.min(100, Math.round((numerator / denominator) * 1000) / 10);
}

function toCount(value: unknown): number {
  const count = typeof value === "number" ? value : Number(value);
  return Number.isFinite(count) && count > 0 ? Math.floor(count) : 0;
}

function intersectSize(a: Set<string> | undefined, b: Set<string> | undefined): number {
  if (!a || !b || a.size === 0 || b.size === 0) return 0;
  const [small, large] = a.size <= b.size ? [a, b] : [b, a];
  let count = 0;
  for (const member of small) if (large.has(member)) count += 1;
  return count;
}

function unionInto(target: Set<string>, source: Set<string> | undefined): void {
  if (!source) return;
  for (const member of source) target.add(member);
}

interface ScanSpec {
  kind: "SSCAN";
  key: string;
}

/** Bounded, cursor-safe scans over TTL-partitioned daily sets only. */
async function scanAll(read: StoreReader, rawSpecs: ScanSpec[]): Promise<Map<string, string[]>> {
  const unique = new Map<string, ScanSpec>();
  for (const spec of rawSpecs) {
    if (unique.has(spec.key)) continue;
    if (unique.size >= MAX_SCAN_KEYS) break;
    unique.set(spec.key, spec);
  }
  const specs = [...unique.values()];
  const collected = new Map<string, string[]>();
  const nextCursor = new Map(specs.map((spec) => [spec.key, "0"]));
  const done = new Set<string>();

  for (let iteration = 0; iteration < MAX_SCAN_ITERATIONS; iteration += 1) {
    const pending = specs.filter((spec) => !done.has(spec.key));
    if (pending.length === 0) break;
    for (let offset = 0; offset < pending.length; offset += SCAN_BATCH_SIZE) {
      const batch = pending.slice(offset, offset + SCAN_BATCH_SIZE);
      const results = await read.pipeline(
        batch.map((spec) => [spec.kind, spec.key, nextCursor.get(spec.key) ?? "0", "COUNT", SCAN_COUNT]),
      );
      results.forEach((result, index) => {
        const spec = batch[index];
        const items = collected.get(spec.key) ?? [];
        let cursor = "0";
        if (Array.isArray(result) && typeof result[0] === "string") {
          cursor = result[0];
          if (Array.isArray(result[1])) {
            for (const item of result[1]) {
              if (typeof item === "string" && items.length < MAX_SCAN_ITEMS_PER_KEY) items.push(item);
            }
          }
        }
        collected.set(spec.key, items);
        if (cursor === "0" || items.length >= MAX_SCAN_ITEMS_PER_KEY) done.add(spec.key);
        else nextCursor.set(spec.key, cursor);
      });
    }
  }
  return collected;
}

function asSet(scanned: Map<string, string[]>, key: string): Set<string> {
  return new Set(scanned.get(key) ?? []);
}

function unionKeys(scanned: Map<string, string[]>, keys: readonly string[]): Set<string> {
  const result = new Set<string>();
  for (const key of keys) unionInto(result, asSet(scanned, key));
  return result;
}

export interface PmfDailyRow {
  day: string;
  visitors: number;
  starts: number;
  boss_revealed: number;
  arena_started: number;
  first_attacks: number;
  arena_completed: number;
  challenge_landed: number;
  challenge_started: number;
  challenge_completed: number;
  share_attempts: number;
  share_successes: number;
  /** Backward-compatible alias for successful shares. */
  shares: number;
  first_time_visitors: number;
  first_time_completers: number;
  second_fight_sessions: number;
}

export interface PmfReport {
  generated_at: string;
  window_days: number;
  today_utc: string;
  definitions: Record<string, string>;
  daily: PmfDailyRow[];
  funnel: {
    visitors: number;
    starts: number;
    boss_revealed: number;
    arena_started: number;
    first_attacks: number;
    arena_completed: number;
    challenge_landed: number;
    challenge_started: number;
    challenge_completed: number;
    share_attempts: number;
    share_successes: number;
    shares: number;
    first_time_visitors: number;
    first_time_completers: number;
    activated_first_visitors: number;
    unique_completers: number;
    second_fight_sessions: number;
    activation_first_visitors_pct: number | null;
    /** Backward-compatible alias; now uses distinct first visitors. */
    activation_events_vs_first_visitors_pct: number | null;
    activation_vs_starts_pct: number | null;
    boss_reveal_rate_pct: number | null;
    arena_start_rate_pct: number | null;
    first_attack_rate_pct: number | null;
    arena_completion_rate_pct: number | null;
    challenge_accept_rate_pct: number | null;
    challenge_completion_rate_pct: number | null;
    share_attempt_rate_pct: number | null;
    share_completion_rate_pct: number | null;
    share_rate_pct: number | null;
  };
  unique_installs: Record<ReportEvent, number>;
  unique_sessions: Record<ReportEvent, number>;
  retention: {
    d1: { eligible: number; returned: number; pct: number | null } | null;
    d7: { eligible: number; returned: number; pct: number | null } | null;
  };
  north_star: { window_days: number; users_with_2plus_days: number };
  by_utm_source: Array<{
    source: string;
    completes_user_days: number;
    first_completers: number;
    d1_eligible: number;
    d1_returned: number;
    d1_pct: number | null;
  }>;
  by_boss_source: Array<{
    boss_source: string;
    arena_started: number;
    first_attacks: number;
    arena_completed: number;
    completion_rate_pct: number | null;
  }>;
  by_generation_mode: Array<{
    generation_mode: string;
    arena_started: number;
    first_attacks: number;
    arena_completed: number;
    completion_rate_pct: number | null;
  }>;
  by_result: Array<{ result: string; arena_completed: number }>;
  by_share_channel: Array<{ channel: string; attempts: number; successes: number; shares: number }>;
}

export async function computePmfReport(
  read: StoreReader,
  options: { days: number; todayKey: string; now?: Date },
): Promise<PmfReport> {
  const days = utcDayKeysBack(options.todayKey, options.days);
  const northStarDays = utcDayKeysBack(options.todayKey, 7);
  const scanDays = [...new Set([...days, ...northStarDays])].sort();
  const generatedAt = options.now ?? new Date();

  const phase1: Array<ReadonlyArray<string | number>> = [];
  const phase1Index = new Map<string, number>();
  const addRead = (...args: (string | number)[]) => {
    phase1Index.set(args.join(":"), phase1.length);
    phase1.push(args);
  };

  for (const day of days) {
    for (const event of [...REPORT_EVENTS, "share"] as const) {
      addRead("SCARD", dailySessionKey(day, event));
      addRead("SCARD", dailyInstallKey(day, event));
    }
    addRead("SCARD", firstVisitCohortKey(day));
    addRead("SCARD", firstCompletionCohortKey(day));
    addRead("ZCOUNT", secondFightKey(day), 2, "+inf");
    addRead("SMEMBERS", sourceIndexKey(day));
  }

  const phase1Results = await read.pipeline(phase1);
  const countAt = (...args: (string | number)[]) => {
    const index = phase1Index.get(args.join(":"));
    return index === undefined ? 0 : toCount(phase1Results[index]);
  };

  const sourceSet = new Set<string>([SOURCE_UNKNOWN]);
  for (const day of days) {
    const index = phase1Index.get(["SMEMBERS", sourceIndexKey(day)].join(":"));
    const values = index === undefined ? null : phase1Results[index];
    if (!Array.isArray(values)) continue;
    for (const value of values) {
      if (typeof value === "string" && value && sourceSet.size < MAX_SOURCES) sourceSet.add(value);
    }
  }
  const sources = [...sourceSet];

  const scanSpecs: ScanSpec[] = [];
  for (const day of scanDays) {
    scanSpecs.push({ kind: "SSCAN", key: compKey(day) });
    if (!days.includes(day)) continue;
    scanSpecs.push({ kind: "SSCAN", key: firstVisitCohortKey(day) });
    scanSpecs.push({ kind: "SSCAN", key: firstCompletionCohortKey(day) });
    for (const event of [...REPORT_EVENTS, "share"] as const) {
      scanSpecs.push({ kind: "SSCAN", key: dailySessionKey(day, event) });
      scanSpecs.push({ kind: "SSCAN", key: dailyInstallKey(day, event) });
    }
    for (const source of BOSS_SOURCES) {
      for (const event of ["arena_started", "first_attack", "arena_completed"] as const) {
        scanSpecs.push({ kind: "SSCAN", key: dailySessionKey(day, `${event}:${source}`) });
      }
    }
    for (const mode of GENERATION_MODES) {
      for (const event of ["arena_started", "first_attack", "arena_completed"] as const) {
        scanSpecs.push({ kind: "SSCAN", key: dailySessionKey(day, `${event}:${mode}`) });
      }
    }
    for (const result of ARENA_RESULTS) {
      scanSpecs.push({ kind: "SSCAN", key: dailySessionKey(day, `arena_completed:${result}`) });
    }
    for (const channel of SHARE_CHANNELS) {
      for (const event of ["share", "share_attempt", "share_success"] as const) {
        scanSpecs.push({ kind: "SSCAN", key: dailySessionKey(day, `${event}:${channel}`) });
      }
    }
    for (const source of sources) {
      scanSpecs.push({ kind: "SSCAN", key: compSrcKey(day, source) });
      scanSpecs.push({ kind: "SSCAN", key: firstCompletionSrcKey(day, source) });
    }
  }
  const scanned = await scanAll(read, scanSpecs);

  const sessionSets = Object.fromEntries(REPORT_EVENTS.map((event) => [
    event,
    unionKeys(scanned, days.map((day) => dailySessionKey(day, event))),
  ])) as Record<ReportEvent, Set<string>>;
  const installSets = Object.fromEntries(REPORT_EVENTS.map((event) => [
    event,
    unionKeys(scanned, days.map((day) => dailyInstallKey(day, event))),
  ])) as Record<ReportEvent, Set<string>>;
  const legacyShareSessions = unionKeys(scanned, days.map((day) => dailySessionKey(day, "share")));
  const legacyShareInstalls = unionKeys(scanned, days.map((day) => dailyInstallKey(day, "share")));
  unionInto(sessionSets.share_attempt, legacyShareSessions);
  unionInto(installSets.share_attempt, legacyShareInstalls);

  const compSets = new Map(scanDays.map((day) => [day, asSet(scanned, compKey(day))]));
  const firstCompletionSets = new Map(days.map((day) => [day, asSet(scanned, firstCompletionCohortKey(day))]));
  const firstVisitors = unionKeys(scanned, days.map(firstVisitCohortKey));
  const firstCompleters = unionKeys(scanned, days.map(firstCompletionCohortKey));
  const uniqueCompleters = unionKeys(scanned, days.map(compKey));
  const activatedFirstVisitors = intersectSize(firstVisitors, uniqueCompleters);

  const daily: PmfDailyRow[] = days.map((day) => {
    const shareAttempts = new Set([
      ...asSet(scanned, dailySessionKey(day, "share_attempt")),
      ...asSet(scanned, dailySessionKey(day, "share")),
    ]).size;
    const shareSuccesses = countAt("SCARD", dailySessionKey(day, "share_success"));
    return {
      day,
      visitors: countAt("SCARD", dailySessionKey(day, "visit")),
      starts: countAt("SCARD", dailySessionKey(day, "start")),
      boss_revealed: countAt("SCARD", dailySessionKey(day, "boss_revealed")),
      arena_started: countAt("SCARD", dailySessionKey(day, "arena_started")),
      first_attacks: countAt("SCARD", dailySessionKey(day, "first_attack")),
      arena_completed: countAt("SCARD", dailySessionKey(day, "arena_completed")),
      challenge_landed: countAt("SCARD", dailySessionKey(day, "challenge_landed")),
      challenge_started: countAt("SCARD", dailySessionKey(day, "challenge_started")),
      challenge_completed: countAt("SCARD", dailySessionKey(day, "challenge_completed")),
      share_attempts: shareAttempts,
      share_successes: shareSuccesses,
      shares: shareSuccesses,
      first_time_visitors: countAt("SCARD", firstVisitCohortKey(day)),
      first_time_completers: countAt("SCARD", firstCompletionCohortKey(day)),
      second_fight_sessions: countAt("ZCOUNT", secondFightKey(day), 2, "+inf"),
    };
  });

  const secondFightSessions = daily.reduce((sum, row) => sum + row.second_fight_sessions, 0);

  let d1Num = 0;
  let d1Den = 0;
  let d7Num = 0;
  let d7Den = 0;
  for (const day of days) {
    const cohort = firstCompletionSets.get(day) ?? new Set<string>();
    if (addDays(day, 1) <= options.todayKey) {
      d1Den += cohort.size;
      d1Num += intersectSize(cohort, compSets.get(addDays(day, 1)));
    }
    if (addDays(day, 8) <= options.todayKey) {
      const followUp = new Set<string>();
      for (const later of [addDays(day, 6), addDays(day, 7), addDays(day, 8)]) {
        unionInto(followUp, compSets.get(later));
      }
      d7Den += cohort.size;
      d7Num += intersectSize(cohort, followUp);
    }
  }

  const daysByInstall = new Map<string, Set<string>>();
  for (const day of northStarDays) {
    for (const install of compSets.get(day) ?? []) {
      const installDays = daysByInstall.get(install) ?? new Set<string>();
      installDays.add(day);
      daysByInstall.set(install, installDays);
    }
  }
  let northStarUsers = 0;
  for (const installDays of daysByInstall.values()) if (installDays.size >= 2) northStarUsers += 1;

  const byUtmSource = sources.map((source) => {
    let completes = 0;
    let firstCount = 0;
    let eligible = 0;
    let returned = 0;
    for (const day of days) {
      const completed = asSet(scanned, compSrcKey(day, source));
      const cohort = asSet(scanned, firstCompletionSrcKey(day, source));
      completes += completed.size;
      firstCount += cohort.size;
      if (addDays(day, 1) <= options.todayKey) {
        eligible += cohort.size;
        returned += intersectSize(cohort, asSet(scanned, compSrcKey(addDays(day, 1), source)));
      }
    }
    return {
      source,
      completes_user_days: completes,
      first_completers: firstCount,
      d1_eligible: eligible,
      d1_returned: returned,
      d1_pct: pct(returned, eligible),
    };
  });

  const unionDimension = (event: string, dimension: string) => unionKeys(
    scanned,
    days.map((day) => dailySessionKey(day, `${event}:${dimension}`)),
  );

  const byBossSource = BOSS_SOURCES.map((source) => {
    const startedSessions = unionDimension("arena_started", source);
    const attackedSessions = unionDimension("first_attack", source);
    const completedSessions = unionDimension("arena_completed", source);
    const started = startedSessions.size;
    const attacked = attackedSessions.size;
    const completed = completedSessions.size;
    return {
      boss_source: source,
      arena_started: started,
      first_attacks: attacked,
      arena_completed: completed,
      completion_rate_pct: pct(intersectSize(completedSessions, startedSessions), started),
    };
  });

  const byGenerationMode = GENERATION_MODES.map((mode) => {
    const startedSessions = unionDimension("arena_started", mode);
    const attackedSessions = unionDimension("first_attack", mode);
    const completedSessions = unionDimension("arena_completed", mode);
    const started = startedSessions.size;
    const attacked = attackedSessions.size;
    const completed = completedSessions.size;
    return {
      generation_mode: mode,
      arena_started: started,
      first_attacks: attacked,
      arena_completed: completed,
      completion_rate_pct: pct(intersectSize(completedSessions, startedSessions), started),
    };
  });

  const byResult = ARENA_RESULTS.map((result) => ({
    result,
    arena_completed: unionDimension("arena_completed", result).size,
  }));

  const byShareChannel = SHARE_CHANNELS.map((channel) => {
    const attempts = unionDimension("share_attempt", channel);
    unionInto(attempts, unionDimension("share", channel));
    const successes = unionDimension("share_success", channel).size;
    return { channel, attempts: attempts.size, successes, shares: successes };
  });

  const uniqueSessions = Object.fromEntries(REPORT_EVENTS.map((event) => [event, sessionSets[event].size])) as Record<ReportEvent, number>;
  const uniqueInstalls = Object.fromEntries(REPORT_EVENTS.map((event) => [event, installSets[event].size])) as Record<ReportEvent, number>;
  const activationPct = pct(activatedFirstVisitors, firstVisitors.size);
  const shareSuccesses = sessionSets.share_success.size;
  const sessionConversion = (numerator: Set<string>, denominator: Set<string>) => (
    pct(intersectSize(numerator, denominator), denominator.size)
  );

  return {
    generated_at: generatedAt.toISOString(),
    window_days: options.days,
    today_utc: options.todayKey,
    definitions: {
      visitors: "distinct anonymous sessions with a visit event",
      starts: "distinct sessions explicitly beginning the loop",
      first_attacks: "distinct sessions that made a first arena attack",
      arena_completed: "distinct sessions completing at least one fight",
      first_time_visitors: "installs whose first retained visit occurred on that UTC day",
      first_time_completers: "installs assigned once to their first completed-fight cohort",
      activation_first_visitors_pct: "first-visit installs that completed within the report window / first-visit installs",
      activation_vs_starts_pct: "start sessions that also reached first attack / distinct start sessions",
      challenge_accept_rate_pct: "distinct challenge-start sessions / distinct challenge-land sessions",
      share_rate_pct: "distinct successful-share sessions / distinct completed-fight sessions",
      second_fight_sessions: "sessions with 2+ completed fights on the same UTC day",
      d1: "first-completion cohort installs also completing on X+1 / eligible first-completion installs",
      d7: "first-completion cohort installs also completing on X+6..X+8 / eligible first-completion installs",
      north_star: "installs completing on 2+ distinct UTC days within the last 7 days",
      by_boss_source: "daily | custom (typed vent) | challenge (challenge link) | scenario (one-tap prompt)",
      entry_types: ENTRY_TYPES.join(" | "),
      duration_buckets: DURATION_BUCKETS.join(" | "),
      event_names: REMOTE_EVENT_NAMES.join(" | "),
      privacy: "all source keys expire; scans are limited to daily TTL-bound sets and hard item/iteration caps",
    },
    daily,
    funnel: {
      visitors: sessionSets.visit.size,
      starts: sessionSets.start.size,
      boss_revealed: sessionSets.boss_revealed.size,
      arena_started: sessionSets.arena_started.size,
      first_attacks: sessionSets.first_attack.size,
      arena_completed: sessionSets.arena_completed.size,
      challenge_landed: sessionSets.challenge_landed.size,
      challenge_started: sessionSets.challenge_started.size,
      challenge_completed: sessionSets.challenge_completed.size,
      share_attempts: sessionSets.share_attempt.size,
      share_successes: shareSuccesses,
      shares: shareSuccesses,
      first_time_visitors: firstVisitors.size,
      first_time_completers: firstCompleters.size,
      activated_first_visitors: activatedFirstVisitors,
      unique_completers: uniqueCompleters.size,
      second_fight_sessions: secondFightSessions,
      activation_first_visitors_pct: activationPct,
      activation_events_vs_first_visitors_pct: activationPct,
      activation_vs_starts_pct: sessionConversion(sessionSets.first_attack, sessionSets.start),
      boss_reveal_rate_pct: sessionConversion(sessionSets.boss_revealed, sessionSets.start),
      arena_start_rate_pct: sessionConversion(sessionSets.arena_started, sessionSets.boss_revealed),
      first_attack_rate_pct: sessionConversion(sessionSets.first_attack, sessionSets.arena_started),
      arena_completion_rate_pct: sessionConversion(sessionSets.arena_completed, sessionSets.first_attack),
      challenge_accept_rate_pct: sessionConversion(sessionSets.challenge_started, sessionSets.challenge_landed),
      challenge_completion_rate_pct: sessionConversion(sessionSets.challenge_completed, sessionSets.challenge_started),
      share_attempt_rate_pct: sessionConversion(sessionSets.share_attempt, sessionSets.arena_completed),
      share_completion_rate_pct: sessionConversion(sessionSets.share_success, sessionSets.share_attempt),
      share_rate_pct: sessionConversion(sessionSets.share_success, sessionSets.arena_completed),
    },
    unique_installs: uniqueInstalls,
    unique_sessions: uniqueSessions,
    retention: {
      d1: d1Den > 0 ? { eligible: d1Den, returned: d1Num, pct: pct(d1Num, d1Den) } : null,
      d7: d7Den > 0 ? { eligible: d7Den, returned: d7Num, pct: pct(d7Num, d7Den) } : null,
    },
    north_star: { window_days: 7, users_with_2plus_days: northStarUsers },
    by_utm_source: byUtmSource,
    by_boss_source: byBossSource,
    by_generation_mode: byGenerationMode,
    by_result: byResult,
    by_share_channel: byShareChannel,
  };
}
