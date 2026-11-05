"use client";

import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { ArenaMode, MonsterData, ReleaseSummaryData, Screen } from "@/lib/types";
import { GenerationError, generateCharacterImage, generateMonsterAI, rerollMonsterAI } from "@/lib/generateMonster";
import { buildSummary } from "@/lib/buildSummary";
import { LocalProgress, readLocalProgress, recordLocalRelease } from "@/lib/localProgress";
import {
  DailyBoss,
  buildSafeChallengeUrl,
  getDailyBoss,
  getDailyBossById,
  getNextDailyBoss,
  readSafeChallenge,
  readSafeChallengeBenchmark,
} from "@/lib/dailyBoss";
import {
  CollectionSnapshot,
  UnlockStatus,
  createEmptyCollectionSnapshot,
  getNewUnlocks,
  getNextUnlock,
  readCollection,
  recordEncounter,
} from "@/lib/localCollection";
import {
  LocalAnalyticsSnapshot,
  createEmptyLocalAnalyticsSnapshot,
  readLocalAnalytics,
  trackLocalEvent,
} from "@/lib/localAnalytics";
import { sanitizeInput } from "@/lib/safety";
import { trackRemoteEvent } from "@/lib/remoteAnalytics";
import { BossSource, GenerationMode, getDurationBucket } from "@/lib/analyticsSchema";
import {
  ProgressionAwardResult,
  ProgressionState,
  createEmptyProgression,
  getUnlockedProgressionRewards,
  readProgression,
  recordProgressionEvent,
  writeProgression,
} from "@/lib/progression";
import AppHeader from "@/components/AppHeader";
import BottomNav from "@/components/BottomNav";
import VentInput from "@/components/VentInput";
import CharacterReveal from "@/components/CharacterReveal";
import VentArena from "@/components/VentArena";
import ReleaseSummary from "@/components/ReleaseSummary";

const EXIT_ANIMATION = { opacity: 0, x: -24 };

const PROGRESSION_EQUIPMENT_IDS: Readonly<Record<string, string>> = {
  "hammer-prop": "hammer",
  "home-glow-scene": "home",
  "rubber-chicken-prop": "chicken",
  "classroom-chaos-scene": "classroom",
  "cooked-finisher": "cooked",
  "coffee-splash-prop": "coffee",
  "keyboard-prop": "keyboard",
  "vibe-cleared-finisher": "vibe-cleared",
  "after-hours-office-scene": "after-hours-office",
  "midnight-home-scene": "midnight-home",
  "muted-finisher": "muted",
  "big-red-button-prop": "big-red-button",
  "subway-scene": "subway",
  "out-of-office-stamp": "out-of-office",
  "boundary-set-finisher": "boundary-set",
  "moon-office-scene": "moon-office",
  "tiny-gavel-prop": "tiny-gavel",
  "not-my-circus-finisher": "not-my-circus",
};

function buildImageDescription(monster: MonsterData) {
  return [
    `Fictional stress monster: ${monster.name}, a ${monster.archetype}.`,
    `Visual concept: ${monster.appearance}`,
    `Symbolic bad habit: ${monster.toxicSkill}.`,
    `Comedic weakness: ${monster.weakness}.`,
    `Context only: ${monster.vibe}.`,
  ].join(" ").slice(0, 600);
}

interface HomeProps {
  initialChallengeId?: string;
  initialChallengeSeconds?: number | null;
}

export default function GameHome({ initialChallengeId, initialChallengeSeconds = null }: HomeProps = {}) {
  const [screen, setScreen] = useState<Screen>("input");
  const [userInput, setUserInput] = useState("");
  const [monster, setMonster] = useState<MonsterData | null>(null);
  const [summary, setSummary] = useState<ReleaseSummaryData | null>(null);
  const [generating, setGenerating] = useState(false);
  const [imageGenerating, setImageGenerating] = useState(false);
  const [generationError, setGenerationError] = useState("");
  const [imageError, setImageError] = useState("");
  const [rerollsLeft, setRerollsLeft] = useState(1);
  const [progress, setProgress] = useState<LocalProgress | null>(null);
  const [progression, setProgression] = useState<ProgressionState>(() => createEmptyProgression("2026-01-01"));
  const [progressionAward, setProgressionAward] = useState<ProgressionAwardResult | null>(null);
  const [moodProgressionAward, setMoodProgressionAward] = useState<ProgressionAwardResult | null>(null);
  const [dailyBoss, setDailyBoss] = useState<DailyBoss>(() => getDailyBoss(new Date("2026-01-01T00:00:00.000Z")));
  const [tomorrowBoss, setTomorrowBoss] = useState<DailyBoss>(() => getNextDailyBoss(new Date("2026-01-01T00:00:00.000Z")));
  const [challengeBoss, setChallengeBoss] = useState<DailyBoss | null>(null);
  const [challengeBenchmarkSeconds, setChallengeBenchmarkSeconds] = useState<number | null>(initialChallengeSeconds);
  const [activePublicBoss, setActivePublicBoss] = useState<DailyBoss | null>(null);
  const [collection, setCollection] = useState<CollectionSnapshot>(createEmptyCollectionSnapshot);
  const [analytics, setAnalytics] = useState<LocalAnalyticsSnapshot>(createEmptyLocalAnalyticsSnapshot);
  const [newUnlocks, setNewUnlocks] = useState<UnlockStatus[]>([]);
  const generationIdRef = useRef(0);
  const openedRef = useRef(false);
  const challengeLandedRef = useRef(false);
  const [fightSource, setFightSource] = useState<BossSource>("custom");
  const fightContextRef = useRef<{ bossSource: BossSource; generationMode?: GenerationMode }>({
    bossSource: "custom",
  });
  const mainRef = useRef<HTMLElement>(null);

  useEffect(() => {
    // Browser storage and challenge URLs are unavailable during SSR. Keep the
    // deterministic server snapshot, then hydrate once from those external sources.
    // eslint-disable-next-line react-hooks/set-state-in-effect -- post-hydration external storage initialization
    setProgress(readLocalProgress());
    setProgression(writeProgression(readProgression()));
    setDailyBoss(getDailyBoss());
    setTomorrowBoss(getNextDailyBoss());
    setCollection(readCollection());
    setAnalytics(readLocalAnalytics());
    const routeChallenge = getDailyBossById(initialChallengeId);
    const legacyChallenge = readSafeChallenge(window.location.search);
    const resolvedChallenge = routeChallenge ?? legacyChallenge;
    setChallengeBoss(resolvedChallenge);
    setChallengeBenchmarkSeconds(
      routeChallenge ? initialChallengeSeconds : readSafeChallengeBenchmark(window.location.search),
    );
    if (!openedRef.current) {
      openedRef.current = true;
      setAnalytics(trackLocalEvent("app_opened"));
      // Anonymous remote visit event: fires once per tab session (session ID
      // survives reloads, so Flow E never double-counts visits).
      trackRemoteEvent({ event: "visit" });
    }
    if (resolvedChallenge && !challengeLandedRef.current) {
      challengeLandedRef.current = true;
      trackRemoteEvent({ event: "challenge_landed" });
    }
  }, [initialChallengeId, initialChallengeSeconds]);

  useEffect(() => {
    if (screen === "input") return;
    const frame = requestAnimationFrame(() => mainRef.current?.focus({ preventScroll: true }));
    return () => cancelAnimationFrame(frame);
  }, [screen]);

  const generatePortrait = async (candidate: MonsterData, generationId: number) => {
    setImageGenerating(true);
    setImageError("");
    try {
      const image = await generateCharacterImage(buildImageDescription(candidate));
      if (generationIdRef.current !== generationId) return;
      setMonster((current) =>
        current?.name === candidate.name ? { ...current, image } : current,
      );
    } catch {
      if (generationIdRef.current !== generationId) return;
      setImageError("The custom portrait missed this round. The house mascot is filling in.");
    } finally {
      if (generationIdRef.current === generationId) setImageGenerating(false);
    }
  };

  const handleVent = async (text: string, source: "custom" | "scenario" = "custom") => {
    if (generating) return;
    const safeInput = sanitizeInput(text);
    if (!safeInput || safeInput.isSensitive) {
      setGenerationError("Edit the vent into a safe, non-identifying description of the situation.");
      return;
    }

    // Explicit loop start: once per session, with the entry surface as the
    // acquisition-relevant dimension (typed vent = organic, one-tap scenario
    // = custom, daily boss = daily, challenge link = challenge).
    trackRemoteEvent({ event: "start", entryType: source === "scenario" ? "custom" : "organic" });

    const generationId = ++generationIdRef.current;
    setUserInput(safeInput.cleaned);
    setActivePublicBoss(null);
    setAnalytics(trackLocalEvent("generation_started"));
    setGenerating(true);
    setGenerationError("");
    setImageError("");
    setRerollsLeft(1);
    try {
      const monsterResult = await generateMonsterAI(safeInput.cleaned);
      if (generationIdRef.current !== generationId) return;

      // Activation comes first: reveal the playable boss immediately, then paint it in the background.
      const generationMode: GenerationMode = monsterResult.fallback ? "curated_fallback" : "live_ai";
      fightContextRef.current = { bossSource: source, generationMode };
      setFightSource(source);
      setMonster(monsterResult);
      setAnalytics(trackLocalEvent("monster_revealed"));
      trackRemoteEvent({ event: "boss_revealed", bossSource: source, generationMode });
      setScreen("reveal");
      setGenerating(false);
      void generatePortrait(monsterResult, generationId);
    } catch (error) {
      if (generationIdRef.current !== generationId) return;
      if (error instanceof GenerationError && error.kind === "safety") {
        setGenerationError("Edit the vent into a safe, non-identifying description of the situation.");
        return;
      }
      if (error instanceof GenerationError && error.kind === "rate_limit") {
        setGenerationError(error.message);
        return;
      }
      const variants = [
        "The cartoon portal jammed. Give it one more tap.",
        "The boss escaped under the sofa. Try summoning again.",
        "The chaos department dropped the paperwork. Try again.",
      ];
      setGenerationError(variants[Math.floor(Math.random() * variants.length)]);
    } finally {
      if (generationIdRef.current === generationId) setGenerating(false);
    }
  };

  const handleQuickBoss = (boss: DailyBoss) => {
    setAnalytics(trackLocalEvent("quick_context_selected"));
    handlePublicBoss(boss, "scenario");
  };

  const handlePublicBoss = (boss: DailyBoss, sourceOverride?: BossSource) => {
    generationIdRef.current += 1;
    setUserInput("");
    setMonster({ ...boss.monster });
    setSummary(null);
    setActivePublicBoss(boss);
    setGenerating(false);
    setImageGenerating(false);
    setImageError("");
    setRerollsLeft(0);
    const source: BossSource = sourceOverride ?? (challengeBoss?.id === boss.id ? "challenge" : "daily");
    fightContextRef.current = { bossSource: source };
    setFightSource(source);
    if (source === "challenge") {
      setAnalytics(trackLocalEvent("challenge_opened"));
    } else if (source === "daily") {
      setAnalytics(trackLocalEvent("daily_boss_opened"));
    }
    trackRemoteEvent({ event: "start", entryType: source === "scenario" ? "custom" : source });
    trackRemoteEvent({ event: "boss_revealed", bossSource: source });
    if (source === "challenge") {
      setAnalytics(trackLocalEvent("battle_started"));
      trackRemoteEvent({ event: "challenge_started" });
      trackRemoteEvent({ event: "arena_started", bossSource: source });
      setScreen("arena");
    } else {
      setScreen("reveal");
    }
  };

  const handleStartArena = () => {
    const fight = fightContextRef.current;
    setAnalytics(trackLocalEvent("battle_started"));
    trackRemoteEvent({
      event: "arena_started",
      bossSource: fight.bossSource,
      ...(fight.generationMode ? { generationMode: fight.generationMode } : {}),
    });
    setScreen("arena");
  };

  const handleGameEvent = (event: "first_attack" | "phase_two_reached" | "rage_activated" | "boss_defeated") => {
    setAnalytics(trackLocalEvent(event));
    if (event === "first_attack") {
      const fight = fightContextRef.current;
      trackRemoteEvent({
        event: "first_attack",
        bossSource: fight.bossSource,
        ...(fight.generationMode ? { generationMode: fight.generationMode } : {}),
      });
    }
  };

  const handleReroll = async () => {
    if (!monster || generating || rerollsLeft <= 0) return;
    const generationId = ++generationIdRef.current;
    setGenerating(true);
    setImageGenerating(false);
    setImageError("");
    try {
      const nextMonster = await rerollMonsterAI(userInput, monster);
      if (generationIdRef.current !== generationId) return;
      setMonster(nextMonster);
      setRerollsLeft((count) => Math.max(0, count - 1));
      setGenerating(false);
      void generatePortrait(nextMonster, generationId);
    } catch (error) {
      if (generationIdRef.current !== generationId) return;
      if (error instanceof GenerationError && error.kind === "safety") {
        setImageError("That re-roll crossed the safety boundary. Your current boss is still ready.");
        return;
      }
      if (error instanceof GenerationError && error.kind === "rate_limit") {
        setImageError(error.message);
        return;
      }
      setImageError("The re-roll bounced. Your current boss is still ready.");
    } finally {
      if (generationIdRef.current === generationId) setGenerating(false);
    }
  };

  const handleFinish = (
    hitCount: number,
    bestCombo: number,
    sceneId: string,
    toolId: string,
    totalDamage: number,
    maxSingleHit: number,
    rageActivations: number,
    remainingHP: number,
    elapsedSeconds: number,
    arenaMode: ArenaMode,
    correctCounterCount: number,
    uniqueAttackCount: number,
  ) => {
    if (!monster) return;
    const data = buildSummary(
      monster,
      hitCount,
      bestCombo,
      totalDamage,
      maxSingleHit,
      rageActivations,
      remainingHP,
      elapsedSeconds,
      arenaMode,
      correctCounterCount,
      uniqueAttackCount,
    );
    data.sceneId = sceneId;
    data.toolId = toolId;
    setSummary(data);
    const fight = fightContextRef.current;
    const rankAward = recordProgressionEvent({
      type: "round_completed",
      outcome: data.outcome,
      source: fight.bossSource,
      ...(activePublicBoss ? { fixedBossId: activePublicBoss.id } : {}),
    });
    setProgression(rankAward.state);
    setProgressionAward(rankAward);
    setMoodProgressionAward(null);
    setProgress(recordLocalRelease(data.outcome));
    const before = readCollection();
    const after = recordEncounter({
      monster,
      outcome: data.outcome,
      bestCombo,
      bestTimeMs: data.outcome === "defeated" ? elapsedSeconds * 1_000 : undefined,
      fixedBossId: activePublicBoss?.id,
      arenaMode,
      accuracyPercent: data.accuracyPercent,
      uniqueAttackCount,
    });
    const earned = getNewUnlocks(before, after);
    setCollection(after);
    setNewUnlocks(earned);
    if (earned.length > 0) {
      earned.forEach(() => trackLocalEvent("unlock_earned"));
    }
    if (data.outcome !== "defeated") {
      setAnalytics(trackLocalEvent("round_released"));
    }
    setAnalytics(trackLocalEvent("summary_viewed"));
    trackRemoteEvent({
      event: "arena_completed",
      bossSource: fight.bossSource,
      ...(fight.generationMode ? { generationMode: fight.generationMode } : {}),
      result: data.outcome,
      durationBucket: getDurationBucket(elapsedSeconds),
    });
    if (fight.bossSource === "challenge") {
      trackRemoteEvent({
        event: "challenge_completed",
        result: data.outcome,
        durationBucket: getDurationBucket(elapsedSeconds),
      });
    }
    setScreen("summary");
  };

  const handleRestart = () => {
    generationIdRef.current += 1;
    setUserInput("");
    setMonster(null);
    setSummary(null);
    setGenerating(false);
    setImageGenerating(false);
    setGenerationError("");
    setImageError("");
    setRerollsLeft(1);
    setActivePublicBoss(null);
    setNewUnlocks([]);
    setProgressionAward(null);
    setMoodProgressionAward(null);
    setScreen("input");
    if (typeof window !== "undefined" && challengeBoss) {
      window.history.replaceState({}, "", "/");
      setChallengeBoss(null);
      setChallengeBenchmarkSeconds(null);
    }
  };

  const handleReplaySameMonster = () => {
    if (!monster) return;
    setSummary(null);
    setAnalytics(trackLocalEvent("replay_started"));
    setScreen("arena");
  };

  const handleOpenCollection = () => {
    setAnalytics(trackLocalEvent("collection_opened"));
  };

  const handleSummaryShareEvent = (event: "share_started" | "share_completed" | "mood_better" | "mood_same" | "mood_worse") => {
    setAnalytics(trackLocalEvent(event));
    if (event.startsWith("mood_")) {
      const mood = event.slice("mood_".length) as "better" | "same" | "worse";
      const award = recordProgressionEvent({ type: "mood_checked", mood });
      setProgression(award.state);
      setMoodProgressionAward(award);
    }
    const shareChannel = typeof navigator !== "undefined" && "share" in navigator ? "native" : "download";
    if (event === "share_started") {
      trackRemoteEvent({
        event: "share_attempt",
        channel: shareChannel,
      });
    }
    if (event === "share_completed") {
      trackRemoteEvent({ event: "share_success", channel: shareChannel });
    }
  };

  const progressionEquipmentIds = getUnlockedProgressionRewards(progression.totalXp)
    .map(({ id }) => PROGRESSION_EQUIPMENT_IDS[id])
    .filter((id): id is string => Boolean(id));
  const unlockedIds = [...new Set([
    ...collection.unlocks.filter(({ unlocked }) => unlocked).map(({ id }) => id),
    ...progressionEquipmentIds,
  ])];
  const challengeUrl = activePublicBoss && typeof window !== "undefined"
    ? buildSafeChallengeUrl(
        window.location.origin,
        activePublicBoss.id,
        summary?.outcome === "defeated" ? summary.elapsedSeconds : null,
      )
    : null;

  return (
    <div className="min-h-dvh text-brand-ink">
      <div className="relative mx-auto flex min-h-dvh w-full max-w-6xl flex-col overflow-hidden">
        <div className="pointer-events-none absolute -right-16 -top-20 h-64 w-64 rounded-full bg-brand-pink/25 blur-3xl" />
        <div className="pointer-events-none absolute -left-20 top-40 h-64 w-64 rounded-full bg-brand-cyan/20 blur-3xl" />
        <div className="absolute inset-x-0 top-0 z-50 h-2.5 bg-[repeating-linear-gradient(90deg,#17140f_0_18px,#ffe14a_18px_36px,#ff2d7b_36px_54px,#00d6c4_54px_72px)]" />
        <AppHeader screen={screen} />

        <main
          ref={mainRef}
          tabIndex={-1}
          className={`relative z-10 flex flex-1 items-start justify-center overflow-y-auto px-3 pb-28 outline-none md:px-6 ${
            screen === "arena" ? "pt-0 md:pt-1" : "pt-2 md:pt-4"
          }`}
        >
          <AnimatePresence mode="wait" initial={false}>
            {screen === "input" && (
              <motion.div key="input" exit={EXIT_ANIMATION} className="w-full">
                <VentInput
                  onSubmit={handleVent}
                  onPlayScenario={handleQuickBoss}
                  loading={generating}
                  error={generationError}
                  progress={progress}
                  progression={progression}
                  dailyBoss={dailyBoss}
                  challengeBoss={challengeBoss}
                  challengeBenchmarkSeconds={challengeBenchmarkSeconds}
                  collection={collection}
                  analytics={analytics}
                  onPlayPublicBoss={(boss) => handlePublicBoss(boss)}
                  onOpenCollection={handleOpenCollection}
                  onInputStarted={() => setAnalytics(trackLocalEvent("input_started"))}
                />
              </motion.div>
            )}
            {screen === "reveal" && monster && (
              <motion.div key="reveal" exit={EXIT_ANIMATION} className="w-full">
                <CharacterReveal
                  monster={monster}
                  onReady={handleStartArena}
                  onReroll={handleReroll}
                  loading={generating}
                  imageLoading={imageGenerating}
                  imageError={imageError}
                  rerollsLeft={rerollsLeft}
                  publicBoss={Boolean(activePublicBoss)}
                />
              </motion.div>
            )}
            {screen === "arena" && monster && (
              <motion.div key="arena" exit={EXIT_ANIMATION} className="w-full">
                <VentArena
                  monster={monster}
                  unlockedIds={unlockedIds}
                  initialMode={fightSource === "challenge" ? "arcade" : "calm"}
                  lockMode={fightSource === "challenge"}
                  deterministicSeed={activePublicBoss?.id}
                  onGameEvent={handleGameEvent}
                  onFinish={handleFinish}
                />
              </motion.div>
            )}
            {screen === "summary" && summary && (
              <motion.div key="summary" exit={EXIT_ANIMATION} className="w-full">
                <ReleaseSummary
                  data={summary}
                  onRestart={handleRestart}
                  onReplaySameMonster={handleReplaySameMonster}
                  challengeUrl={challengeUrl}
                  challengeTargetSeconds={fightSource === "challenge" ? challengeBenchmarkSeconds : null}
                  progression={progression}
                  progressionAward={progressionAward}
                  moodProgressionAward={moodProgressionAward}
                  completedRounds={collection.stats.encounters}
                  newUnlocks={newUnlocks}
                  nextUnlock={getNextUnlock(collection)}
                  tomorrowBossName={tomorrowBoss.monster.name}
                  onShareEvent={handleSummaryShareEvent}
                />
              </motion.div>
            )}
          </AnimatePresence>
        </main>

        <BottomNav screen={screen} onRestart={handleRestart} />
      </div>
    </div>
  );
}
