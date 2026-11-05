import { describe, expect, it } from "vitest";
import {
  buildSafeChallengeUrl,
  DAILY_BOSSES,
  getChallengeMetadataText,
  getDailyBoss,
  getDailyBossById,
  getDailyBossForDay,
  getNextDailyBoss,
  readSafeChallenge,
  readSafeChallengeBenchmark,
} from "./dailyBoss";

describe("daily boss rotation", () => {
  it("returns a stable boss for a UTC day", () => {
    const first = getDailyBossForDay("2026-08-13");
    const again = getDailyBossForDay("2026-08-13");
    expect(first.id).toBe(again.id);
    expect(first.monster.fallback).toBe(true);
  });

  it("looks up allowlisted bosses only", () => {
    expect(getDailyBossById("monday-meeting-moth")?.monster.name).toBe("Monday Meeting Moth");
    expect(getDailyBossById("not-a-real-boss")).toBeNull();
  });

  it("teases a different public boss for tomorrow", () => {
    const today = new Date("2026-08-13T12:00:00.000Z");
    expect(getNextDailyBoss(today).id).not.toBe(getDailyBoss(today).id);
  });

  it("ships a four-week curated calendar while preserving the original bosses", () => {
    expect(DAILY_BOSSES).toHaveLength(28);
    expect(new Set(DAILY_BOSSES.map(({ id }) => id)).size).toBe(28);
    expect(new Set(DAILY_BOSSES.map(({ campaignWeek }) => campaignWeek))).toEqual(new Set([1, 2, 3, 4]));
    expect(DAILY_BOSSES.filter(({ campaignWeek }) => campaignWeek === 1)).toHaveLength(7);
    expect(getDailyBossById("sunday-scaries-squid")?.monster.name).toBe("Sunday Scaries Squid");
  });
});

describe("safe challenge links", () => {
  it("builds http(s) challenge URLs with a bounded time only", () => {
    const url = buildSafeChallengeUrl("https://fuck-your-unhappy.vercel.app/secret#leak", "reply-all-hydra", 42);
    expect(url).toBe("https://fuck-your-unhappy.vercel.app/challenge/reply-all-hydra?time=42");
    expect(buildSafeChallengeUrl("https://example.com", "unknown-boss", 12)).toBeNull();
    expect(buildSafeChallengeUrl("javascript:alert(1)", "reply-all-hydra", 12)).toBeNull();
  });

  it("rejects raw text and invalid benchmarks in the query string", () => {
    expect(readSafeChallenge("?challenge=inbox-from-user-vent")).toBeNull();
    expect(readSafeChallenge("?challenge=buffering-basilisk")?.id).toBe("buffering-basilisk");
    expect(readSafeChallengeBenchmark("?challenge=buffering-basilisk&time=15")).toBe(15);
    expect(readSafeChallengeBenchmark("?challenge=buffering-basilisk&time=0")).toBeNull();
    expect(readSafeChallengeBenchmark("?challenge=buffering-basilisk&time=301")).toBeNull();
    expect(readSafeChallengeBenchmark("?challenge=buffering-basilisk&time=abc")).toBeNull();
    expect(readSafeChallengeBenchmark("?time=15")).toBeNull();
  });

  it("reads canonical path challenges and keeps legacy query links compatible", () => {
    const canonical = "https://example.com/challenge/buffering-basilisk?time=15";
    expect(readSafeChallenge(canonical)?.id).toBe("buffering-basilisk");
    expect(readSafeChallengeBenchmark(canonical)).toBe(15);
    expect(readSafeChallenge("?challenge=reply-all-hydra")?.id).toBe("reply-all-hydra");
    expect(readSafeChallenge("?time=15", "/challenge/reply-all-hydra")?.id).toBe("reply-all-hydra");
    expect(readSafeChallengeBenchmark("?time=15", "/challenge/reply-all-hydra")).toBe(15);
    expect(readSafeChallenge("/challenge/not-a-real-boss?time=12")).toBeNull();
    expect(readSafeChallenge("/challenge/reply-all-hydra/extra?time=12")).toBeNull();
  });

  it("builds metadata copy from allowlisted content only", () => {
    expect(getChallengeMetadataText("reply-all-hydra", 42)).toEqual({
      title: "Beat 42s against Reply-All Hydra | Unhappy Buster",
      description: "A friend cleared Reply-All Hydra in 42 seconds. Take the private 30-second challenge. No vent text is attached.",
    });
    expect(getChallengeMetadataText("reply-all-hydra", 999)?.title).toBe("Fight Reply-All Hydra | Unhappy Buster");
    expect(getChallengeMetadataText("raw-user-vent", 12)).toBeNull();
  });
});
