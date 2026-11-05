import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  clearCollection,
  getNewUnlocks,
  getNextUnlock,
  readCollection,
  recordEncounter,
  remainingForUnlock,
} from "./localCollection";

function memoryStorage(): Storage {
  const map = new Map<string, string>();
  return {
    get length() {
      return map.size;
    },
    clear() {
      map.clear();
    },
    getItem(key) {
      return map.get(key) ?? null;
    },
    key(index) {
      return [...map.keys()][index] ?? null;
    },
    removeItem(key) {
      map.delete(key);
    },
    setItem(key, value) {
      map.set(key, value);
    },
  };
}

describe("local collection", () => {
  beforeEach(() => {
    Object.defineProperty(globalThis, "window", {
      value: { localStorage: memoryStorage() },
      configurable: true,
    });
  });

  afterEach(() => {
    clearCollection();
  });

  it("stores fictional labels only and unlocks after a finished round", () => {
    const before = readCollection();
    const after = recordEncounter({
      monster: { name: "Memo Menace", archetype: "complaint goblin", vibe: "corporate" },
      outcome: "defeated",
      date: "2026-08-13T12:00:00.000Z",
      bestCombo: 4,
      bestTimeMs: 18_000,
    });

    expect(after.encounters).toHaveLength(1);
    expect(after.encounters[0]).toMatchObject({
      name: "Memo Menace",
      archetype: "complaint goblin",
      vibe: "corporate",
      outcome: "defeated",
      dateKey: "2026-08-13",
      bestCombo: 4,
    });
    expect(JSON.stringify(after.encounters)).not.toMatch(/my boss|@|vent/i);
    expect(after.stats.defeated).toBe(1);

    const earned = getNewUnlocks(before, after).map(({ id }) => id);
    expect(earned).toEqual(["hammer"]);
    const next = getNextUnlock(after);
    expect(next?.id).toBe("chicken");
    expect(remainingForUnlock(next!)).toBe(1);
  });

  it("rejects malformed stored payloads", () => {
    window.localStorage.setItem("unhappy-buster-collection-v1", "{\"schemaVersion\":1,\"encounters\":[{\"name\":\"x\"}]}");
    expect(readCollection().encounters).toEqual([]);
  });

  it("preserves rewards earned under the original unlock rules", () => {
    window.localStorage.setItem("unhappy-buster-collection-v1", JSON.stringify({
      schemaVersion: 1,
      encounters: [{
        name: "Legacy Boss",
        archetype: "calendar moth",
        vibe: "corporate",
        outcome: "defeated",
        dateKey: "2026-08-13",
        bestCombo: 4,
      }],
    }));
    const ids = readCollection().unlocks.filter(({ unlocked }) => unlocked).map(({ id }) => id);
    expect(ids).toEqual(expect.arrayContaining(["hammer", "chicken", "cooked"]));
  });

  it("awards bounded mastery stars only to allowlisted public bosses", () => {
    const mastered = recordEncounter({
      monster: { name: "Monday Meeting Moth", archetype: "calendar moth", vibe: "corporate" },
      outcome: "defeated",
      fixedBossId: "monday-meeting-moth",
      arenaMode: "arcade",
      accuracyPercent: 92,
      uniqueAttackCount: 3,
    });
    expect(mastered.publicBossMastery).toContainEqual(expect.objectContaining({
      bossId: "monday-meeting-moth",
      stars: 3,
      bestAccuracy: 92,
    }));

    const unsafe = recordEncounter({
      monster: { name: "Private copy", archetype: "unknown", vibe: "general" },
      outcome: "named",
      fixedBossId: "not-an-allowlisted-boss",
      arenaMode: "calm",
    });
    expect(unsafe.publicBossMastery.some(({ bossId }) => bossId === "not-an-allowlisted-boss")).toBe(false);
  });

  it("keeps a Boss best mastery after its encounter falls out of recent history", () => {
    recordEncounter({
      monster: { name: "Monday Meeting Moth", archetype: "calendar moth", vibe: "corporate" },
      outcome: "defeated",
      fixedBossId: "monday-meeting-moth",
      arenaMode: "arcade",
      accuracyPercent: 95,
      uniqueAttackCount: 3,
    });
    for (let index = 0; index < 101; index += 1) {
      recordEncounter({
        monster: { name: `Recent Boss ${index}`, archetype: "recent pattern", vibe: "general" },
        outcome: "named",
      });
    }
    expect(readCollection().publicBossMastery).toContainEqual(expect.objectContaining({
      bossId: "monday-meeting-moth",
      stars: 3,
    }));
  });
});
