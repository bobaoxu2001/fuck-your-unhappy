import { describe, expect, it } from "vitest";
import { parseGeneratedMonster } from "./generatedMonster";
import { generateSafeFallbackMonster } from "./mockMonsters";

describe("provider output contract", () => {
  const fallback = generateSafeFallbackMonster();
  const parse = (raw: unknown) => parseGeneratedMonster(JSON.stringify(raw), fallback, "too many meetings");

  it("normalizes partial responses without changing the local template", () => {
    const model = parse({ name: "<Meeting>   Goblin", taunts: ["one"], color: "blue" });
    expect(model.name).toBe("Meeting Goblin");
    expect(model.taunts).toEqual(fallback.taunts);
    expect(model.color).toBe(fallback.color);
    expect(fallback.fallback).toBe(true);
  });

  it("rejects unsafe output even in a nested list", () => {
    expect(() => parse({ name: "Meeting Goblin", taunts: ["one", "two", "kill myself"] })).toThrow(/unsafe_model_output/);
  });

  it("does not attribute an invalid envelope to the model", () => {
    for (const raw of [null, [], 1, "oops", {}, { name: "<>" }]) expect(() => parse(raw)).toThrow();
  });
});
