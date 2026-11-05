/**
 * Anonymous analytics storage on the project's own Upstash Redis.
 *
 * Privacy and scale boundaries:
 * - event counters and distinct install/session sets are partitioned by UTC day;
 * - first-visit / first-completion markers and source attribution use one
 *   random-install key each, never one unbounded global hash;
 * - every key expires after 95 days;
 * - only schema-validated enums, random UUIDs, and day keys reach this layer.
 */
import { getUtcDateKey } from "./dailyBoss";
import { WireAnalyticsEvent } from "./analyticsSchema";

export const ANALYTICS_KEY_PREFIX = "fyua:";
export const ANALYTICS_RETENTION_SECONDS = 95 * 86_400;
export const SOURCE_UNKNOWN = "none";

export function dailyCounterKey(day: string, event: string): string {
  return `${ANALYTICS_KEY_PREFIX}d:${day}:${event}`;
}

export function dailyInstallKey(day: string, event: string): string {
  return `${ANALYTICS_KEY_PREFIX}ui:${day}:${event}`;
}

export function dailySessionKey(day: string, event: string): string {
  return `${ANALYTICS_KEY_PREFIX}us:${day}:${event}`;
}

export function compKey(day: string): string {
  return `${ANALYTICS_KEY_PREFIX}comp:${day}`;
}

export function compSrcKey(day: string, source: string): string {
  return `${ANALYTICS_KEY_PREFIX}compsrc:${day}:${source}`;
}

export function secondFightKey(day: string): string {
  return `${ANALYTICS_KEY_PREFIX}cs:${day}`;
}

export function firstVisitMarkerKey(installId: string): string {
  return `${ANALYTICS_KEY_PREFIX}fv:${installId}`;
}

export function firstVisitCohortKey(day: string): string {
  return `${ANALYTICS_KEY_PREFIX}fvc:${day}`;
}

export function firstCompletionMarkerKey(installId: string): string {
  return `${ANALYTICS_KEY_PREFIX}fc:${installId}`;
}

export function firstCompletionCohortKey(day: string): string {
  return `${ANALYTICS_KEY_PREFIX}fcc:${day}`;
}

export function firstCompletionSrcKey(day: string, source: string): string {
  return `${ANALYTICS_KEY_PREFIX}fccsrc:${day}:${source}`;
}

export function installSourceKey(installId: string): string {
  return `${ANALYTICS_KEY_PREFIX}src:${installId}`;
}

export function sourceIndexKey(day: string): string {
  return `${ANALYTICS_KEY_PREFIX}sources:${day}`;
}

export type RedisCommand = ReadonlyArray<string | number>;

interface FirstVisitWrite {
  event: WireAnalyticsEvent;
  day: string;
  markerResultIndex: number;
}

export interface CompletionWrite {
  event: WireAnalyticsEvent;
  day: string;
  sourceResultIndex: number;
  markerResultIndex: number;
}

export interface WritePlan {
  commands: RedisCommand[];
  firstVisits: FirstVisitWrite[];
  completions: CompletionWrite[];
}

export function eventSourceValue(event: WireAnalyticsEvent): string {
  if (!event.us) return SOURCE_UNKNOWN;
  return [event.us, event.um ?? "", event.uc ?? ""].join("|");
}

/** First source part of the per-install source key, or the event's own UTM. */
export function resolveCompletionSource(storedSource: unknown, event: WireAnalyticsEvent): string {
  if (typeof storedSource === "string" && storedSource.length > 0) {
    const source = storedSource.split("|")[0];
    if (source) return source;
  }
  return event.us ?? SOURCE_UNKNOWN;
}

function pushExpiringSetMember(commands: RedisCommand[], key: string, member: string): void {
  commands.push(["SADD", key, member]);
  commands.push(["EXPIRE", key, ANALYTICS_RETENTION_SECONDS]);
}

function pushExpiringCounter(commands: RedisCommand[], key: string): void {
  commands.push(["INCR", key]);
  commands.push(["EXPIRE", key, ANALYTICS_RETENTION_SECONDS]);
}

function pushDistinctEvent(
  commands: RedisCommand[],
  day: string,
  eventKey: string,
  event: WireAnalyticsEvent,
): void {
  pushExpiringSetMember(commands, dailyInstallKey(day, eventKey), event.i);
  pushExpiringSetMember(commands, dailySessionKey(day, eventKey), event.s);
}

const DIMENSION_KEYS = [
  "entry_type",
  "boss_source",
  "generation_mode",
  "result",
  "duration_bucket",
  "channel",
] as const;

/** Pure builder for the first write pipeline of one validated batch. */
export function buildWritePipeline(
  events: readonly WireAnalyticsEvent[],
  now: Date | string = new Date(),
): WritePlan {
  const day = getUtcDateKey(now);
  const commands: RedisCommand[] = [];
  const firstVisits: FirstVisitWrite[] = [];
  const completions: CompletionWrite[] = [];

  for (const event of events) {
    if (event.us) {
      commands.push([
        "SET",
        installSourceKey(event.i),
        eventSourceValue(event),
        "NX",
        "EX",
        ANALYTICS_RETENTION_SECONDS,
      ]);
      pushExpiringSetMember(commands, sourceIndexKey(day), event.us);
    }

    pushExpiringCounter(commands, dailyCounterKey(day, event.e));
    pushDistinctEvent(commands, day, event.e, event);

    const props = event.p ?? {};
    for (const dimension of DIMENSION_KEYS) {
      const value = props[dimension];
      if (!value) continue;
      const dimensionKey = `${event.e}:${value}`;
      pushExpiringCounter(commands, dailyCounterKey(day, dimensionKey));
      pushDistinctEvent(commands, day, dimensionKey, event);
    }

    if (event.e === "visit") {
      const markerResultIndex = commands.length;
      commands.push([
        "SET",
        firstVisitMarkerKey(event.i),
        day,
        "NX",
        "EX",
        ANALYTICS_RETENTION_SECONDS,
      ]);
      firstVisits.push({ event, day, markerResultIndex });
    }

    if (event.e === "arena_completed") {
      pushExpiringSetMember(commands, compKey(day), event.i);
      commands.push(["ZINCRBY", secondFightKey(day), 1, event.s]);
      commands.push(["EXPIRE", secondFightKey(day), ANALYTICS_RETENTION_SECONDS]);

      const sourceResultIndex = commands.length;
      commands.push(["GET", installSourceKey(event.i)]);
      const markerResultIndex = commands.length;
      commands.push([
        "SET",
        firstCompletionMarkerKey(event.i),
        day,
        "NX",
        "EX",
        ANALYTICS_RETENTION_SECONDS,
      ]);
      completions.push({ event, day, sourceResultIndex, markerResultIndex });
    }
  }
  return { commands, firstVisits, completions };
}

function markerWasCreated(result: unknown): boolean {
  return result === "OK" || result === 1;
}

/** Builds bounded stage-two cohort/source writes from stage-one results. */
export function buildDeferredWritePipeline(plan: WritePlan, results: readonly unknown[]): RedisCommand[] {
  const commands: RedisCommand[] = [];
  for (const firstVisit of plan.firstVisits) {
    if (!markerWasCreated(results[firstVisit.markerResultIndex])) continue;
    pushExpiringSetMember(commands, firstVisitCohortKey(firstVisit.day), firstVisit.event.i);
  }
  for (const completion of plan.completions) {
    const source = resolveCompletionSource(
      results[completion.sourceResultIndex],
      completion.event,
    );
    pushExpiringSetMember(commands, compSrcKey(completion.day, source), completion.event.i);
    pushExpiringSetMember(commands, sourceIndexKey(completion.day), source);
    if (!markerWasCreated(results[completion.markerResultIndex])) continue;
    pushExpiringSetMember(commands, firstCompletionCohortKey(completion.day), completion.event.i);
    pushExpiringSetMember(commands, firstCompletionSrcKey(completion.day, source), completion.event.i);
  }
  return commands;
}

export interface StoreReader {
  pipeline(commands: ReadonlyArray<RedisCommand>): Promise<unknown[]>;
}

export interface AnalyticsStoreEnv {
  baseUrl: string;
  token: string;
}

export function getAnalyticsStoreEnv(
  env: Record<string, string | undefined> = process.env,
): AnalyticsStoreEnv | null {
  const rawUrl = env.UPSTASH_REDIS_REST_URL;
  if (!rawUrl) return null;
  const baseUrl = rawUrl.endsWith("/") ? rawUrl.slice(0, -1) : rawUrl;
  const token = env.UPSTASH_REDIS_REST_TOKEN;
  if (!token) return null;
  return { baseUrl, token };
}

/** Upstash REST pipeline wrapper; results map 1:1 to commands (errors -> null). */
export function createUpstashStoreReader(
  baseUrl: string,
  token: string,
  fetchImpl: typeof fetch = fetch,
): StoreReader {
  return {
    async pipeline(commands) {
      const response = await fetchImpl(baseUrl + "/pipeline", {
        method: "POST",
        headers: {
          Authorization: "Bearer " + token,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(commands),
        cache: "no-store",
      });
      if (!response.ok) {
        throw new Error("Analytics store unavailable (" + response.status + ")");
      }
      const payload = (await response.json()) as Array<{ result?: unknown; error?: unknown }>;
      if (!Array.isArray(payload)) {
        throw new Error("Analytics store returned an unexpected payload");
      }
      return payload.map((entry) => (entry && entry.error === undefined ? entry.result ?? null : null));
    },
  };
}
