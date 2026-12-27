import type { MonsterData } from "./types";
import { findUnsafeGeneratedText, redactKnownIdentifiers } from "./safety";

const VIBES = ["corporate", "family", "dating", "friendship", "school", "online", "general"] as const;
const COLORS = ["#FF6B6B", "#FFA94D", "#9775FA", "#FF8787", "#66D9E8", "#E599F7", "#FFC078", "#74C0FC"];

function normalizeMonster(raw: Partial<MonsterData>, fallback: MonsterData, sourceInput: string): MonsterData {
  const clean = (value: unknown, max = 120) =>
    typeof value === "string"
      ? redactKnownIdentifiers(value, sourceInput).replace(/[<>]/g, "").replace(/\s+/g, " ").trim().slice(0, max)
      : "";
  const cleanList = (value: unknown, size: number, max = 70) =>
    Array.isArray(value) ? value.map((item) => clean(item, max)).filter(Boolean).slice(0, size) : [];
  const taunts = cleanList(raw.taunts, 3, 48);
  const reactions = cleanList(raw.reactions, 4, 58);
  const vibe = typeof raw.vibe === "string" && VIBES.includes(raw.vibe as MonsterData["vibe"])
    ? raw.vibe as MonsterData["vibe"]
    : fallback.vibe;
  const emoji = clean(raw.emoji, 8);
  const safeEmoji = emoji && !/[a-z0-9]/i.test(emoji) ? emoji : fallback.emoji;

  return {
    ...fallback,
    name: clean(raw.name, 40),
    emoji: safeEmoji,
    archetype: clean(raw.archetype, 36) || fallback.archetype,
    appearance: clean(raw.appearance, 120) || fallback.appearance,
    description: clean(raw.description, 180) || fallback.description,
    personality: clean(raw.personality, 120) || fallback.personality,
    crime: clean(raw.crime, 72) || fallback.crime,
    toxicSkill: clean(raw.toxicSkill, 64) || fallback.toxicSkill,
    weakness: clean(raw.weakness, 50) || fallback.weakness,
    finalRoast: clean(raw.finalRoast, 96) || fallback.finalRoast,
    diagnosis: clean(raw.diagnosis, 96) || fallback.diagnosis,
    battleIntro: clean(raw.battleIntro, 140) || fallback.battleIntro,
    victoryMessage: clean(raw.victoryMessage, 140) || fallback.victoryMessage,
    taunts: taunts.length === 3 ? taunts : fallback.taunts,
    reactions: reactions.length === 4 ? reactions : fallback.reactions,
    aura: clean(raw.aura, 42) || fallback.aura,
    vibe,
    color: raw.color && COLORS.includes(raw.color) ? raw.color : fallback.color,
    keywords: [],
    fallback: false,
  };
}

// The transport hands us untrusted provider text. Reject invalid envelopes
// before filling optional fields so fallback content stays labelled as such.
export function parseGeneratedMonster(content: string, fallback: MonsterData, sourceInput: string): MonsterData {
  const raw: unknown = JSON.parse(content);
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    throw new Error("Expected a monster object");
  }
  const monster = normalizeMonster(raw, fallback, sourceInput);

  if (!monster.name || !monster.emoji || !monster.description || monster.taunts.length !== 3) {
    throw new Error("Incomplete monster data from AI");
  }

  const unsafeOutput = findUnsafeGeneratedText([
    monster.name,
    monster.archetype,
    monster.appearance,
    monster.description,
    monster.personality,
    monster.crime,
    monster.toxicSkill,
    monster.weakness,
    monster.finalRoast,
    monster.diagnosis,
    monster.battleIntro,
    monster.victoryMessage,
    monster.aura,
    ...monster.taunts,
    ...monster.reactions,
  ]);
  if (unsafeOutput) {
    throw new Error(`unsafe_model_output:${unsafeOutput}`);
  }

  return monster;
}
