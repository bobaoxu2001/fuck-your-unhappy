import { describe, expect, it } from "vitest";
import {
  LEGACY_PROGRESS_STORAGE_KEY,
  MAX_PROGRESSION_XP,
  MAX_RESET_RANK,
  PROGRESSION_SCHEMA_VERSION,
  PROGRESSION_STORAGE_KEY,
  PROGRESSION_XP,
  RESET_RANK_REWARDS,
  StorageLike,
  applyProgressionEvent,
  awardCompletedRound,
  awardMoodCheck,
  createEmptyProgression,
  getResetRank,
  getResetRankTitle,
  getResetRankProgress,
  getUnlockedProgressionRewards,
  getWeeklyRhythmStatus,
  normalizeProgression,
  readProgression,
  recordProgressionEvent,
  writeProgression,
  xpCostForNextLevel,
  xpRequiredForLevel,
} from "./progression";

function memoryStorage(): StorageLike & { dump(): Record<string, string> } {
  const values = new Map<string, string>();
  return {
    getItem(key) {
      return values.get(key) ?? null;
    },
    setItem(key, value) {
      values.set(key, value);
    },
    removeItem(key) {
      values.delete(key);
    },
    dump() {
      return Object.fromEntries(values);
    },
  };
}

describe("Reset Rank curve and cosmetic rewards", () => {
  it("uses the 70 + 15 * (level - 1) curve through rank 30", () => {
    expect(xpCostForNextLevel(1)).toBe(70);
    expect(xpCostForNextLevel(2)).toBe(85);
    expect(xpCostForNextLevel(29)).toBe(490);
    expect(xpCostForNextLevel(30)).toBe(0);
    expect(xpRequiredForLevel(2)).toBe(70);
    expect(xpRequiredForLevel(10)).toBe(1_170);
    expect(xpRequiredForLevel(20)).toBe(3_895);
    expect(xpRequiredForLevel(30)).toBe(8_120);
    expect(MAX_PROGRESSION_XP).toBe(8_120);
  });

  it("has exactly one unique, cosmetic-only reward for every rank", () => {
    expect(RESET_RANK_REWARDS).toHaveLength(MAX_RESET_RANK);
    expect(RESET_RANK_REWARDS.map(({ level }) => level)).toEqual(
      Array.from({ length: MAX_RESET_RANK }, (_, index) => index + 1),
    );
    expect(new Set(RESET_RANK_REWARDS.map(({ id }) => id)).size).toBe(MAX_RESET_RANK);
    expect(RESET_RANK_REWARDS.every(({ cosmeticOnly }) => cosmeticOnly)).toBe(true);
  });

  it("caps XP and reports rank progress without prestige resets", () => {
    expect(getResetRank(0)).toBe(1);
    expect(getResetRank(70)).toBe(2);
    expect(getResetRank(8_120)).toBe(30);
    expect(getResetRank(Number.MAX_SAFE_INTEGER)).toBe(30);
    expect(getResetRankTitle(1)).toBe("Bad Vibe Rookie");
    expect(getResetRankTitle(30)).toBe("Chief Vibe Officer");
    expect(getUnlockedProgressionRewards(70)).toHaveLength(2);
    expect(getResetRankProgress(8_120)).toMatchObject({
      level: 30,
      totalXp: 8_120,
      xpForNextLevel: 0,
      percentToNextLevel: 100,
    });
  });
});

describe("XP awards", () => {
  it("rewards defeated, released, and named outcomes identically", () => {
    const awards = (["defeated", "released", "named"] as const).map((outcome) =>
      awardCompletedRound(
        createEmptyProgression("2026-08-20"),
        { outcome, source: "custom" },
        "2026-08-20",
      ));

    expect(awards.map(({ awardedXp }) => awardedXp)).toEqual([70, 70, 70]);
    expect(awards.map(({ breakdown }) => breakdown)).toEqual([
      awards[0].breakdown,
      awards[0].breakdown,
      awards[0].breakdown,
    ]);
  });

  it("diminishes repeat round XP and caps the repeatable daily total", () => {
    let state = createEmptyProgression("2026-08-20");
    const awards: number[] = [];
    for (let round = 0; round < 7; round += 1) {
      const result = awardCompletedRound(
        state,
        { outcome: "released", source: "custom" },
        "2026-08-20",
      );
      awards.push(result.awardedXp);
      state = result.state;
    }

    expect(awards).toEqual([70, 40, 40, 10, 10, 0, 0]);
    expect(state.totalXp).toBe(170);
    expect(state.daily.roundsCompleted).toBe(7);
  });

  it("awards daily boss, fixed discovery, and friend challenge bonuses only once", () => {
    let state = createEmptyProgression("2026-08-20");
    const daily = awardCompletedRound(
      state,
      { outcome: "defeated", source: "daily", fixedBossId: "monday-meeting-moth" },
      "2026-08-20",
    );
    expect(daily.awardedXp).toBe(140);
    expect(daily.breakdown.map(({ reason }) => reason)).toEqual([
      "round_completed",
      "first_round_of_day",
      "daily_boss_first",
      "new_fixed_boss",
    ]);

    state = daily.state;
    const dailyReplay = awardCompletedRound(
      state,
      { outcome: "released", source: "daily", fixedBossId: "monday-meeting-moth" },
      "2026-08-20",
    );
    expect(dailyReplay.awardedXp).toBe(40);

    const challenge = awardCompletedRound(
      dailyReplay.state,
      { outcome: "named", source: "challenge", fixedBossId: "monday-meeting-moth" },
      "2026-08-20",
    );
    expect(challenge.awardedXp).toBe(60);
    expect(challenge.breakdown.map(({ reason }) => reason)).toEqual([
      "round_completed",
      "friend_challenge_first",
    ]);

    const challengeReplay = awardCompletedRound(
      challenge.state,
      { outcome: "defeated", source: "challenge", fixedBossId: "monday-meeting-moth" },
      "2026-08-20",
    );
    expect(challengeReplay.awardedXp).toBe(10);
  });

  it("gives identical mood XP and awards it at most once per day", () => {
    const moods = (["better", "same", "worse"] as const).map((mood) =>
      awardMoodCheck(createEmptyProgression("2026-08-20"), mood, "2026-08-20"));
    expect(moods.map(({ awardedXp }) => awardedXp)).toEqual([10, 10, 10]);
    expect(moods.map(({ state }) => state)).toEqual([moods[0].state, moods[0].state, moods[0].state]);
    expect(awardMoodCheck(moods[0].state, "worse", "2026-08-20").awardedXp).toBe(0);
    expect(awardMoodCheck(moods[0].state, "worse", "2026-08-21").awardedXp).toBe(10);
  });

  it("unlocks every crossed rank reward and caps further XP at rank 30", () => {
    const almostRankThree = {
      ...createEmptyProgression("2026-08-20"),
      totalXp: 150,
    };
    const crossed = awardMoodCheck(almostRankThree, "same", "2026-08-20");
    expect(crossed.level).toBe(3);
    expect(crossed.newRewards.map(({ level }) => level)).toEqual([3]);

    const maxed = {
      ...createEmptyProgression("2026-08-20"),
      totalXp: MAX_PROGRESSION_XP,
    };
    expect(awardMoodCheck(maxed, "same", "2026-08-20").awardedXp).toBe(0);
  });
});

describe("3 of 7 weekly rhythm", () => {
  it("awards the rhythm on the third active day, then observes a seven-day cooldown", () => {
    let state = createEmptyProgression("2026-08-20");
    for (const day of ["2026-08-20", "2026-08-22"] as const) {
      state = awardCompletedRound(
        state,
        { outcome: "released", source: "custom" },
        day,
      ).state;
    }
    expect(getWeeklyRhythmStatus(state, "2026-08-22")).toMatchObject({
      activeDays: 2,
      targetDays: 3,
      complete: false,
      rewardAvailable: false,
    });

    const third = awardCompletedRound(
      state,
      { outcome: "named", source: "custom" },
      "2026-08-24",
    );
    expect(third.breakdown).toContainEqual({ reason: "weekly_rhythm", xp: 100 });
    expect(third.state.lastRhythmAwardDate).toBe("2026-08-24");

    const fourth = awardCompletedRound(
      third.state,
      { outcome: "defeated", source: "custom" },
      "2026-08-25",
    );
    expect(fourth.breakdown.some(({ reason }) => reason === "weekly_rhythm")).toBe(false);

    let nextCycle = fourth.state;
    for (const day of ["2026-08-29", "2026-08-30"] as const) {
      nextCycle = awardCompletedRound(
        nextCycle,
        { outcome: "released", source: "custom" },
        day,
      ).state;
    }
    const eligibleAgain = awardCompletedRound(
      nextCycle,
      { outcome: "released", source: "custom" },
      "2026-08-31",
    );
    expect(eligibleAgain.breakdown).toContainEqual({ reason: "weekly_rhythm", xp: 100 });
  });
});

describe("versioned local persistence and migration", () => {
  it("migrates the legacy release count and streak without persisting outcomes", () => {
    const storage = memoryStorage();
    storage.setItem(LEGACY_PROGRESS_STORAGE_KEY, JSON.stringify({
      totalReleases: 4,
      streakDays: 3,
      lastReleaseDate: "2026-08-20",
      lastOutcome: "defeated",
    }));

    const migrated = readProgression(storage, "2026-08-20");
    expect(migrated).toMatchObject({
      schemaVersion: PROGRESSION_SCHEMA_VERSION,
      totalXp: 160,
      activeDayKeys: ["2026-08-18", "2026-08-19", "2026-08-20"],
      lastRhythmAwardDate: "2026-08-20",
      daily: { dayKey: "2026-08-20", roundsCompleted: 1 },
    });
    const saved = writeProgression(migrated, storage, "2026-08-20");
    expect(saved.totalXp).toBe(160);
    expect(storage.getItem(PROGRESSION_STORAGE_KEY)).not.toMatch(/lastOutcome|defeated/);
  });

  it("drops unknown fields and rejects free-form fixed boss identifiers", () => {
    const contaminated = {
      ...createEmptyProgression("2026-08-20"),
      rawVent: "My manager and private details",
      daily: {
        ...createEmptyProgression("2026-08-20").daily,
        privateNote: "do not keep this",
      },
    };
    const normalized = normalizeProgression(contaminated, "2026-08-20");
    expect(JSON.stringify(normalized)).not.toMatch(/manager|privateNote|rawVent/);

    const attempted = applyProgressionEvent(
      normalized,
      {
        type: "round_completed",
        outcome: "released",
        source: "daily",
        fixedBossId: "This is raw free-form text with spaces",
      },
      "2026-08-20",
    );
    expect(attempted.state.discoveredFixedBossIds).toEqual([]);
    expect(JSON.stringify(attempted.state)).not.toMatch(/free-form|spaces/);
  });

  it("recovers from malformed or unavailable storage and persists through the convenience API", () => {
    const storage = memoryStorage();
    storage.setItem(PROGRESSION_STORAGE_KEY, "{not json");
    storage.setItem(LEGACY_PROGRESS_STORAGE_KEY, JSON.stringify({
      totalReleases: 2,
      streakDays: 1,
      lastReleaseDate: "2026-08-19",
    }));
    expect(readProgression(storage, "2026-08-20").totalXp).toBe(80);

    storage.removeItem(LEGACY_PROGRESS_STORAGE_KEY);
    expect(readProgression(storage, "2026-08-20")).toEqual(createEmptyProgression("2026-08-20"));

    const result = recordProgressionEvent(
      { type: "round_completed", outcome: "named", source: "custom" },
      { storage, date: "2026-08-20" },
    );
    expect(result.awardedXp).toBe(70);
    expect(JSON.parse(storage.dump()[PROGRESSION_STORAGE_KEY])).toMatchObject({
      schemaVersion: PROGRESSION_SCHEMA_VERSION,
      totalXp: 70,
    });

    const throwingStorage: StorageLike = {
      getItem() {
        throw new Error("blocked");
      },
      setItem() {
        throw new Error("blocked");
      },
      removeItem() {
        throw new Error("blocked");
      },
    };
    expect(readProgression(throwingStorage, "2026-08-20")).toEqual(createEmptyProgression("2026-08-20"));
    expect(() => writeProgression(createEmptyProgression("2026-08-20"), throwingStorage, "2026-08-20")).not.toThrow();
  });

  it("resets daily award flags while preserving bounded long-term progress", () => {
    const first = awardCompletedRound(
      createEmptyProgression("2026-08-20"),
      { outcome: "defeated", source: "daily", fixedBossId: "monday-meeting-moth" },
      "2026-08-20",
    );
    const nextDay = awardCompletedRound(
      first.state,
      { outcome: "released", source: "daily", fixedBossId: "monday-meeting-moth" },
      "2026-08-21",
    );
    expect(nextDay.breakdown.map(({ reason }) => reason)).toEqual([
      "round_completed",
      "first_round_of_day",
      "daily_boss_first",
    ]);
    expect(nextDay.state.discoveredFixedBossIds).toEqual(["monday-meeting-moth"]);
  });
});

describe("XP constants", () => {
  it("keeps the published MVP values explicit", () => {
    expect(PROGRESSION_XP).toMatchObject({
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
    });
  });
});
