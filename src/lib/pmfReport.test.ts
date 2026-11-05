import { describe, expect, it } from "vitest";
import { RemoteEventName, buildAnalyticsEvent } from "./analyticsSchema";
import { computePmfReport } from "./pmfReport";
import {
  FakeRedisStore,
  TEST_SESSION_1,
  TEST_SESSION_2,
  TEST_SESSION_3,
  TEST_SESSION_4,
  TEST_SESSION_5,
  TEST_UUID_A,
  TEST_UUID_B,
  TEST_UUID_C,
  TEST_UUID_D,
  writeAnalyticsBatch,
} from "./analyticsTestUtils";

const TODAY = "2026-08-15";

/** Simulates real Redis scan semantics: only cursor "0" starts a scan. */
class StrictScanStore extends FakeRedisStore {
  async pipeline(commands: ReadonlyArray<ReadonlyArray<string | number>>): Promise<unknown[]> {
    const results: unknown[] = [];
    for (const command of commands) {
      const name = String(command[0]).toUpperCase();
      if (name === "SSCAN" && String(command[2] ?? "") !== "0") {
        results.push(null);
      } else {
        const single = await super.pipeline([command]);
        results.push(single[0]);
      }
    }
    return results;
  }
}

function event(
  install: string,
  session: string,
  name: RemoteEventName,
  props?: Record<string, string>,
  acq?: { source?: string; medium?: string; campaign?: string },
) {
  return buildAnalyticsEvent({ installId: install, sessionId: session, event: name, props, acq })!;
}

async function seed(store: FakeRedisStore) {
  const tiktok = { source: "tiktok", medium: "organic", campaign: "boss_of_the_day_01" };

  // A: one install, two distinct sessions, three raw completions. Window-level
  // metrics must count two completion sessions and one first-completion cohort.
  await writeAnalyticsBatch(store, [
    event(TEST_UUID_A, TEST_SESSION_1, "visit", undefined, tiktok),
    event(TEST_UUID_A, TEST_SESSION_1, "start", { entry_type: "organic" }, tiktok),
    event(TEST_UUID_A, TEST_SESSION_1, "boss_revealed", { boss_source: "custom", generation_mode: "live_ai" }, tiktok),
    event(TEST_UUID_A, TEST_SESSION_1, "arena_started", { boss_source: "custom", generation_mode: "live_ai" }, tiktok),
    event(TEST_UUID_A, TEST_SESSION_1, "first_attack", { boss_source: "custom", generation_mode: "live_ai" }, tiktok),
    event(TEST_UUID_A, TEST_SESSION_1, "arena_completed", { boss_source: "custom", generation_mode: "live_ai", result: "defeated", duration_bucket: "10_to_20" }, tiktok),
    event(TEST_UUID_A, TEST_SESSION_1, "arena_completed", { boss_source: "custom", generation_mode: "live_ai", result: "defeated", duration_bucket: "10_to_20" }, tiktok),
    event(TEST_UUID_A, TEST_SESSION_1, "share_attempt", { channel: "native" }, tiktok),
    event(TEST_UUID_A, TEST_SESSION_1, "share_success", { channel: "native" }, tiktok),
  ], new Date("2026-08-10T10:00:00.000Z"));
  await writeAnalyticsBatch(store, [
    event(TEST_UUID_A, TEST_SESSION_2, "arena_started", { boss_source: "custom", generation_mode: "live_ai" }, tiktok),
    event(TEST_UUID_A, TEST_SESSION_2, "first_attack", { boss_source: "custom", generation_mode: "live_ai" }, tiktok),
    event(TEST_UUID_A, TEST_SESSION_2, "arena_completed", { boss_source: "custom", generation_mode: "live_ai", result: "defeated", duration_bucket: "20_to_30" }, tiktok),
  ], new Date("2026-08-11T10:00:00.000Z"));

  // B: starts a daily boss but never attacks or completes.
  const reddit = { source: "reddit", medium: "community" };
  await writeAnalyticsBatch(store, [
    event(TEST_UUID_B, TEST_SESSION_3, "visit", undefined, reddit),
    event(TEST_UUID_B, TEST_SESSION_3, "start", { entry_type: "daily" }, reddit),
    event(TEST_UUID_B, TEST_SESSION_3, "boss_revealed", { boss_source: "daily" }, reddit),
    event(TEST_UUID_B, TEST_SESSION_3, "arena_started", { boss_source: "daily" }, reddit),
  ], new Date("2026-08-10T12:00:00.000Z"));

  // C: challenge flow, first completion on 08-02 and D7-window return on 08-08.
  await writeAnalyticsBatch(store, [
    event(TEST_UUID_C, TEST_SESSION_4, "visit"),
    event(TEST_UUID_C, TEST_SESSION_4, "challenge_landed"),
    event(TEST_UUID_C, TEST_SESSION_4, "start", { entry_type: "challenge" }),
    event(TEST_UUID_C, TEST_SESSION_4, "challenge_started"),
    event(TEST_UUID_C, TEST_SESSION_4, "boss_revealed", { boss_source: "challenge" }),
    event(TEST_UUID_C, TEST_SESSION_4, "arena_started", { boss_source: "challenge" }),
    event(TEST_UUID_C, TEST_SESSION_4, "first_attack", { boss_source: "challenge" }),
    event(TEST_UUID_C, TEST_SESSION_4, "arena_completed", { boss_source: "challenge", result: "defeated", duration_bucket: "under_10" }),
    event(TEST_UUID_C, TEST_SESSION_4, "challenge_completed", { result: "defeated", duration_bucket: "under_10" }),
  ], new Date("2026-08-02T10:00:00.000Z"));
  await writeAnalyticsBatch(store, [
    event(TEST_UUID_C, TEST_SESSION_4, "arena_completed", { boss_source: "challenge", result: "defeated", duration_bucket: "under_10" }),
  ], new Date("2026-08-08T10:00:00.000Z"));

  // D: same session returns next day, contributing one D1 return and north star user.
  await writeAnalyticsBatch(store, [
    event(TEST_UUID_D, TEST_SESSION_5, "visit"),
    event(TEST_UUID_D, TEST_SESSION_5, "start", { entry_type: "custom" }),
    event(TEST_UUID_D, TEST_SESSION_5, "boss_revealed", { boss_source: "scenario", generation_mode: "live_ai" }),
    event(TEST_UUID_D, TEST_SESSION_5, "arena_started", { boss_source: "scenario", generation_mode: "live_ai" }),
    event(TEST_UUID_D, TEST_SESSION_5, "first_attack", { boss_source: "scenario", generation_mode: "live_ai" }),
    event(TEST_UUID_D, TEST_SESSION_5, "arena_completed", { boss_source: "scenario", generation_mode: "live_ai", result: "named", duration_bucket: "over_30" }),
  ], new Date("2026-08-14T10:00:00.000Z"));
  await writeAnalyticsBatch(store, [
    event(TEST_UUID_D, TEST_SESSION_5, "arena_completed", { boss_source: "scenario", generation_mode: "live_ai", result: "named", duration_bucket: "over_30" }),
  ], new Date("2026-08-15T10:00:00.000Z"));
}

describe("PMF report round trip (write pipeline -> report)", () => {
  it("uses distinct sessions/installs and first-completion cohorts", async () => {
    const store = new FakeRedisStore();
    await seed(store);
    const report = await computePmfReport(store, {
      days: 14,
      todayKey: TODAY,
      now: new Date("2026-08-15T12:00:00.000Z"),
    });

    expect(report.funnel).toMatchObject({
      visitors: 4,
      starts: 4,
      boss_revealed: 4,
      arena_started: 5,
      first_attacks: 4,
      arena_completed: 4,
      challenge_landed: 1,
      challenge_started: 1,
      challenge_completed: 1,
      share_attempts: 1,
      share_successes: 1,
      shares: 1,
      first_time_visitors: 4,
      first_time_completers: 3,
      unique_completers: 3,
      second_fight_sessions: 1,
    });
    expect(report.unique_sessions.arena_completed).toBe(4);
    expect(report.unique_installs.arena_completed).toBe(3);

    expect(report.funnel).toMatchObject({
      activation_first_visitors_pct: 75,
      activation_events_vs_first_visitors_pct: 75,
      activation_vs_starts_pct: 75,
      boss_reveal_rate_pct: 100,
      arena_start_rate_pct: 100,
      first_attack_rate_pct: 80,
      arena_completion_rate_pct: 100,
      challenge_accept_rate_pct: 100,
      challenge_completion_rate_pct: 100,
      share_attempt_rate_pct: 25,
      share_completion_rate_pct: 100,
      share_rate_pct: 25,
    });
    for (const [name, value] of Object.entries(report.funnel)) {
      if (name.endsWith("_pct") && value !== null) expect(value).toBeLessThanOrEqual(100);
    }

    expect(report.daily.find((row) => row.day === "2026-08-10")).toMatchObject({
      visitors: 2,
      starts: 2,
      boss_revealed: 2,
      arena_started: 2,
      first_attacks: 1,
      arena_completed: 1,
      share_attempts: 1,
      share_successes: 1,
      shares: 1,
      first_time_visitors: 2,
      first_time_completers: 1,
      second_fight_sessions: 1,
    });

    // C, A, and D enter the D1 denominator once. A and D return on X+1.
    expect(report.retention.d1).toEqual({ eligible: 3, returned: 2, pct: 66.7 });
    expect(report.retention.d7).toEqual({ eligible: 1, returned: 1, pct: 100 });
    expect(report.north_star.users_with_2plus_days).toBe(2);

    const bySource = new Map(report.by_utm_source.map((row) => [row.source, row]));
    expect(bySource.get("tiktok")).toMatchObject({
      completes_user_days: 2,
      first_completers: 1,
      d1_eligible: 1,
      d1_returned: 1,
      d1_pct: 100,
    });
    expect(bySource.get("reddit")).toMatchObject({ completes_user_days: 0, first_completers: 0 });
    expect(bySource.get("none")).toMatchObject({
      completes_user_days: 4,
      first_completers: 2,
      d1_eligible: 2,
      d1_returned: 1,
      d1_pct: 50,
    });

    const byBoss = new Map(report.by_boss_source.map((row) => [row.boss_source, row]));
    expect(byBoss.get("custom")).toMatchObject({ arena_started: 2, first_attacks: 2, arena_completed: 2, completion_rate_pct: 100 });
    expect(byBoss.get("daily")).toMatchObject({ arena_started: 1, first_attacks: 0, arena_completed: 0, completion_rate_pct: 0 });
    expect(byBoss.get("challenge")).toMatchObject({ arena_started: 1, first_attacks: 1, arena_completed: 1, completion_rate_pct: 100 });
    expect(byBoss.get("scenario")).toMatchObject({ arena_started: 1, first_attacks: 1, arena_completed: 1, completion_rate_pct: 100 });

    const byMode = new Map(report.by_generation_mode.map((row) => [row.generation_mode, row]));
    expect(byMode.get("live_ai")).toMatchObject({ arena_started: 3, first_attacks: 3, arena_completed: 3, completion_rate_pct: 100 });
    expect(byMode.get("curated_fallback")).toMatchObject({ arena_started: 0, arena_completed: 0, completion_rate_pct: null });

    const byResult = new Map(report.by_result.map((row) => [row.result, row.arena_completed]));
    expect(byResult.get("defeated")).toBe(3);
    expect(byResult.get("named")).toBe(1);
    expect(byResult.get("released")).toBe(0);
    const byChannel = new Map(report.by_share_channel.map((row) => [row.channel, row]));
    expect(byChannel.get("native")).toMatchObject({ attempts: 1, successes: 1, shares: 1 });
    expect(byChannel.get("download")).toMatchObject({ attempts: 0, successes: 0, shares: 0 });
  });

  it("reads daily TTL sets with strict Redis scan cursors", async () => {
    const store = new StrictScanStore();
    await seed(store);
    const report = await computePmfReport(store, { days: 14, todayKey: TODAY });
    expect(report.funnel.first_time_visitors).toBe(4);
    expect(report.funnel.unique_completers).toBe(3);
    expect(report.funnel.activation_first_visitors_pct).toBe(75);
    const bySource = new Map(report.by_utm_source.map((row) => [row.source, row]));
    expect(bySource.get("tiktok")?.completes_user_days).toBe(2);
    expect(bySource.get("none")?.completes_user_days).toBe(4);
  });

  it("anchors retention on first completion and excludes unelapsed follow-up windows", async () => {
    const store = new FakeRedisStore();
    await seed(store);
    const report = await computePmfReport(store, { days: 14, todayKey: "2026-08-10" });
    // A first completed today and is not yet D1 eligible; C is eligible once,
    // even though C also completed again on 08-08.
    expect(report.retention.d1).toEqual({ eligible: 1, returned: 0, pct: 0 });
    expect(report.retention.d7).toEqual({ eligible: 1, returned: 1, pct: 100 });
  });

  it("keeps the seven-day north star correct even for a one-day report", async () => {
    const store = new FakeRedisStore();
    await seed(store);
    const report = await computePmfReport(store, { days: 1, todayKey: TODAY });
    expect(report.daily).toHaveLength(1);
    expect(report.north_star).toEqual({ window_days: 7, users_with_2plus_days: 2 });
  });
});
