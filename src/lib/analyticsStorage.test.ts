import { describe, expect, it, vi } from "vitest";
import { buildAnalyticsEvent } from "./analyticsSchema";
import {
  ANALYTICS_KEY_PREFIX,
  ANALYTICS_RETENTION_SECONDS,
  buildDeferredWritePipeline,
  buildWritePipeline,
  compKey,
  compSrcKey,
  createUpstashStoreReader,
  dailyInstallKey,
  dailySessionKey,
  eventSourceValue,
  firstCompletionCohortKey,
  firstCompletionMarkerKey,
  firstCompletionSrcKey,
  firstVisitCohortKey,
  firstVisitMarkerKey,
  getAnalyticsStoreEnv,
  installSourceKey,
  resolveCompletionSource,
  secondFightKey,
  sourceIndexKey,
} from "./analyticsStorage";
import { FakeRedisStore, TEST_SESSION_1, TEST_UUID_A, writeAnalyticsBatch } from "./analyticsTestUtils";

const NOW = new Date("2026-08-13T15:00:00.000Z");
const DAY = "2026-08-13";

function completedEvent(overrides: Record<string, unknown> = {}) {
  return buildAnalyticsEvent({
    installId: TEST_UUID_A,
    sessionId: TEST_SESSION_1,
    event: "arena_completed",
    props: {
      boss_source: "custom",
      generation_mode: "live_ai",
      result: "defeated",
      duration_bucket: "10_to_20",
    },
    ...overrides,
  });
}

function visitEvent() {
  return buildAnalyticsEvent({
    installId: TEST_UUID_A,
    sessionId: TEST_SESSION_1,
    event: "visit",
    acq: { source: "tiktok", medium: "organic", campaign: "boss_01" },
  })!;
}

describe("analytics storage write pipeline", () => {
  it("writes TTL-bound counters, distinct IDs, source attribution, and completion markers", () => {
    const event = completedEvent({ acq: { source: "tiktok", medium: "organic", campaign: "boss_01" } })!;
    const plan = buildWritePipeline([event], NOW);

    expect(plan.commands).toContainEqual(["INCR", `${ANALYTICS_KEY_PREFIX}d:${DAY}:arena_completed`]);
    expect(plan.commands).toContainEqual(["SADD", dailyInstallKey(DAY, "arena_completed"), TEST_UUID_A]);
    expect(plan.commands).toContainEqual(["SADD", dailySessionKey(DAY, "arena_completed"), TEST_SESSION_1]);
    expect(plan.commands).toContainEqual(["SADD", compKey(DAY), TEST_UUID_A]);
    expect(plan.commands).toContainEqual(["ZINCRBY", secondFightKey(DAY), 1, TEST_SESSION_1]);
    expect(plan.commands).toContainEqual([
      "SET", installSourceKey(TEST_UUID_A), "tiktok|organic|boss_01", "NX", "EX", ANALYTICS_RETENTION_SECONDS,
    ]);
    expect(plan.commands).toContainEqual(["GET", installSourceKey(TEST_UUID_A)]);
    expect(plan.commands).toContainEqual([
      "SET", firstCompletionMarkerKey(TEST_UUID_A), DAY, "NX", "EX", ANALYTICS_RETENTION_SECONDS,
    ]);
    expect(plan.commands).toContainEqual(["SADD", sourceIndexKey(DAY), "tiktok"]);
    expect(plan.firstVisits).toHaveLength(0);
    expect(plan.completions).toHaveLength(1);
    expect(plan.commands[plan.completions[0].sourceResultIndex]).toEqual(["GET", installSourceKey(TEST_UUID_A)]);
    expect(plan.commands[plan.completions[0].markerResultIndex]).toEqual([
      "SET", firstCompletionMarkerKey(TEST_UUID_A), DAY, "NX", "EX", ANALYTICS_RETENTION_SECONDS,
    ]);
  });

  it("expires every stored key and never creates an unbounded global identity map", async () => {
    const store = new FakeRedisStore();
    const plan = buildWritePipeline([visitEvent(), completedEvent()!], NOW);
    const results = await store.pipeline(plan.commands);
    const allCommands = [...plan.commands, ...buildDeferredWritePipeline(plan, results)];

    allCommands.forEach((command, index) => {
      const name = String(command[0]);
      if (name === "SET") {
        expect(command).toContain("EX");
        expect(command).toContain(ANALYTICS_RETENTION_SECONDS);
      }
      if (["INCR", "SADD", "ZINCRBY"].includes(name)) {
        expect(allCommands[index + 1]).toEqual(["EXPIRE", command[1], ANALYTICS_RETENTION_SECONDS]);
      }
    });

    const flat = JSON.stringify(allCommands);
    expect(flat).not.toContain(`${ANALYTICS_KEY_PREFIX}firstseen`);
    expect(flat).not.toContain('["HSET"');
    expect(flat).not.toContain('["HGET"');
    expect(plan.commands).toContainEqual([
      "SET", firstVisitMarkerKey(TEST_UUID_A), DAY, "NX", "EX", ANALYTICS_RETENTION_SECONDS,
    ]);
  });

  it("stores only enum labels and identifiers — no content can leak", () => {
    const flat = JSON.stringify(buildWritePipeline([completedEvent()!], NOW).commands);
    for (const forbidden of ["my boss", "vent", "email", "alice", "frustrat"]) {
      expect(flat).not.toContain(forbidden);
    }
  });

  it("does not write a source attribution key when an event has no UTM", () => {
    const plan = buildWritePipeline([completedEvent()!], NOW);
    const sourceSets = plan.commands.filter((command) => command[0] === "SET" && command[1] === installSourceKey(TEST_UUID_A));
    expect(sourceSets).toHaveLength(0);
    expect(plan.commands).toContainEqual(["GET", installSourceKey(TEST_UUID_A)]);
  });

  it("resolves completion sources from stored or event values", () => {
    const withSource = completedEvent({ acq: { source: "reddit" } })!;
    const without = completedEvent()!;
    expect(resolveCompletionSource("reddit|community|campaign_01", without)).toBe("reddit");
    expect(resolveCompletionSource(null, withSource)).toBe("reddit");
    expect(resolveCompletionSource(null, without)).toBe("none");
    expect(eventSourceValue(withSource)).toBe("reddit||");
    expect(eventSourceValue(without)).toBe("none");
  });

  it("assigns first-visit and first-completion cohorts only once, while keeping daily completions", async () => {
    const store = new FakeRedisStore();
    const sourceEvent = completedEvent({ acq: { source: "tiktok" } })!;
    await writeAnalyticsBatch(store, [visitEvent(), sourceEvent], NOW);
    await writeAnalyticsBatch(store, [visitEvent(), sourceEvent], new Date("2026-08-14T15:00:00.000Z"));

    expect(store.getValue(installSourceKey(TEST_UUID_A))).toBe("tiktok|organic|boss_01");
    expect(store.getSet(firstVisitCohortKey(DAY))).toEqual(new Set([TEST_UUID_A]));
    expect(store.getSet(firstVisitCohortKey("2026-08-14"))).toEqual(new Set());
    expect(store.getSet(firstCompletionCohortKey(DAY))).toEqual(new Set([TEST_UUID_A]));
    expect(store.getSet(firstCompletionCohortKey("2026-08-14"))).toEqual(new Set());
    expect(store.getSet(firstCompletionSrcKey(DAY, "tiktok"))).toEqual(new Set([TEST_UUID_A]));
    expect(store.getSet(compSrcKey(DAY, "tiktok"))).toEqual(new Set([TEST_UUID_A]));
    expect(store.getSet(compSrcKey("2026-08-14", "tiktok"))).toEqual(new Set([TEST_UUID_A]));
  });

  it("exposes the store env only when both Upstash vars are set", () => {
    expect(getAnalyticsStoreEnv({})).toBeNull();
    expect(getAnalyticsStoreEnv({ UPSTASH_REDIS_REST_URL: "https://x.upstash.io" })).toBeNull();
    expect(getAnalyticsStoreEnv({
      UPSTASH_REDIS_REST_URL: "https://x.upstash.io/",
      UPSTASH_REDIS_REST_TOKEN: "tok",
    })).toEqual({ baseUrl: "https://x.upstash.io", token: "tok" });
  });

  it("maps pipeline results and treats per-command errors as null", async () => {
    const fetchImpl = vi.fn(async (_input: RequestInfo | URL) => {
      void _input;
      return new Response(JSON.stringify([{ result: 7 }, { error: "ERR nope" }]), { status: 200 });
    });
    const store = createUpstashStoreReader("https://x.upstash.io", "tok", fetchImpl as unknown as typeof fetch);
    expect(await store.pipeline([["INCR", "k"], ["GET", "k"]])).toEqual([7, null]);
    expect(String(fetchImpl.mock.calls[0][0])).toBe("https://x.upstash.io/pipeline");
  });

  it("throws on store failure so the route can fail open", async () => {
    const fetchImpl = vi.fn(async () => new Response("boom", { status: 500 }));
    const store = createUpstashStoreReader("https://x.upstash.io", "tok", fetchImpl as unknown as typeof fetch);
    await expect(store.pipeline([["GET", "k"]])).rejects.toThrow("unavailable");
  });
});
