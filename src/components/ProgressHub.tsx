"use client";

import { useState } from "react";
import Link from "next/link";
import {
  clearCollection,
  CollectionSnapshot,
  type CollectionEncounter,
} from "@/lib/localCollection";
import {
  clearLocalAnalytics,
  LocalAnalyticsSnapshot,
  type FunnelMilestone,
} from "@/lib/localAnalytics";
import { clearLocalProgress } from "@/lib/localProgress";
import { resetRemoteIdentity } from "@/lib/remoteAnalytics";
import { DAILY_BOSSES } from "@/lib/dailyBoss";
import {
  ProgressionState,
  clearProgression,
  getResetRankProgress,
  getResetRankTitle,
  getUnlockedProgressionRewards,
  getWeeklyRhythmStatus,
} from "@/lib/progression";

interface ProgressHubProps {
  collection: CollectionSnapshot;
  analytics: LocalAnalyticsSnapshot;
  progression: ProgressionState;
  open: boolean;
  onToggle: () => void;
}

const FUNNEL_LABELS: Record<FunnelMilestone, string> = {
  app_opened: "App opens",
  generation_started: "Boss builds",
  monster_revealed: "Boss reveals",
  battle_started: "Arena starts",
  first_attack: "First attacks",
  summary_viewed: "Results seen",
  share_completed: "Shares sent",
  replay_started: "Replays",
};

function prettyLabel(value: string) {
  return value
    .split(/[-_\s]+/)
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

function latestUniqueEncounters(encounters: readonly CollectionEncounter[]) {
  const seen = new Set<string>();
  return [...encounters].reverse().filter((encounter) => {
    const key = `${encounter.name.toLowerCase()}::${encounter.archetype}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  }).slice(0, 4);
}

export default function ProgressHub({ collection, analytics, progression, open, onToggle }: ProgressHubProps) {
  const [confirmClear, setConfirmClear] = useState(false);
  const unlocked = collection.unlocks.filter(({ unlocked: value }) => value);
  const nextUnlock = collection.unlocks.find(({ unlocked: value }) => !value);
  const recentDiscoveries = latestUniqueEncounters(collection.encounters);
  const rank = getResetRankProgress(progression.totalXp);
  const rhythm = getWeeklyRhythmStatus(progression);
  const masteryStars = collection.publicBossMastery.reduce((sum, boss) => sum + boss.stars, 0);
  const masteryByBoss = new Map(collection.publicBossMastery.map((boss) => [boss.bossId, boss]));
  const rankRewards = getUnlockedProgressionRewards(progression.totalXp);

  const clearDeviceData = () => {
    clearCollection();
    clearLocalAnalytics();
    clearLocalProgress();
    clearProgression();
    resetRemoteIdentity();
    try {
      localStorage.removeItem("fyu-tts-enabled");
    } catch {
      // Storage may be unavailable; the rest already cleared.
    }
    window.location.reload();
  };

  return (
    <section className="rounded-[1.5rem] bg-white/90 p-3 text-left shadow-md ring-1 ring-black/5">
      <button
        type="button"
        onClick={() => {
          setConfirmClear(false);
          onToggle();
        }}
        aria-expanded={open}
        aria-controls="private-field-guide"
        className="flex min-h-11 w-full items-center justify-between gap-3 text-left"
      >
        <span>
          <span className="block text-[11px] font-black uppercase tracking-[0.14em] text-brand-purple">Private field guide · Lv.{rank.level}</span>
          <span className="block text-sm font-black text-gray-900">
            {getResetRankTitle(rank.level)} · {rank.totalXp} XP
          </span>
          <span className="mt-1 block h-1.5 w-40 max-w-full overflow-hidden rounded-full bg-gray-200" aria-hidden>
            <span className="block h-full rounded-full bg-brand-purple" style={{ width: `${rank.percentToNextLevel}%` }} />
          </span>
        </span>
        <span className="rounded-full bg-gray-100 px-3 py-1 text-xs font-black text-gray-600">{open ? "Close" : "Open"}</span>
      </button>

      {open && (
        <div id="private-field-guide" className="mt-3 space-y-4 border-t border-gray-100 pt-3">
          <section className="rounded-2xl bg-brand-purple-deep p-3 text-white" aria-labelledby="reset-rank-title">
            <div className="flex items-end justify-between gap-3">
              <div>
                <h3 id="reset-rank-title" className="text-[11px] font-black uppercase tracking-widest text-brand-yellow">Reset Rank {rank.level}</h3>
                <p className="text-base font-black">{getResetRankTitle(rank.level)}</p>
              </div>
              <p className="text-right text-xs font-black text-white/80">
                {rank.xpForNextLevel === 0 ? "Max rank" : `${rank.xpIntoLevel} / ${rank.xpForNextLevel} XP`}
              </p>
            </div>
            <div className="mt-2 h-2 overflow-hidden rounded-full bg-white/20" role="progressbar" aria-label="XP toward next Reset Rank" aria-valuemin={0} aria-valuemax={rank.xpForNextLevel || 1} aria-valuenow={rank.xpForNextLevel ? rank.xpIntoLevel : 1}>
              <div className="h-full rounded-full bg-brand-yellow" style={{ width: `${rank.percentToNextLevel}%` }} />
            </div>
            <div className="mt-2 grid grid-cols-2 gap-2 text-[11px] font-bold">
              <p className="rounded-xl bg-white/10 px-2.5 py-2">Latest reward: {rank.currentReward.label}</p>
              <p className="rounded-xl bg-white/10 px-2.5 py-2">
                {rhythm.complete && !rhythm.rewardAvailable
                  ? "Rolling 7 days: 3/3 · +100 XP collected"
                  : `Rolling 7 days: ${rhythm.activeDays}/${rhythm.targetDays} · +100 XP at 3`}
              </p>
            </div>
            <p className="mt-2 text-[10px] font-bold text-white/65">Next cosmetic: {rank.nextReward?.label ?? "All rewards earned"} · {rankRewards.length}/30 collected</p>
          </section>
          <div className="grid grid-cols-4 gap-1.5 text-center">
            {[
              [collection.stats.encounters, "Rounds"],
              [collection.stats.defeated, "Cleared"],
              [collection.stats.uniqueArchetypes, "Types"],
              [collection.stats.bestCombo, "Best combo"],
            ].map(([value, label]) => (
              <div key={label} className="rounded-xl bg-gray-50 px-1 py-2">
                <p className="text-lg font-black leading-none text-brand-purple">{value}</p>
                <p className="mt-1 text-[10px] font-black uppercase tracking-wide text-gray-500">{label}</p>
              </div>
            ))}
          </div>

          <section aria-labelledby="monster-field-guide-title">
            <div className="flex items-end justify-between gap-3">
              <div>
                <h3 id="monster-field-guide-title" className="text-[10px] font-black uppercase tracking-widest text-gray-500">
                  Monster field guide
                </h3>
                <p className="text-xs font-bold text-gray-800">Fictional bosses discovered on this device</p>
              </div>
              <span className="shrink-0 text-[10px] font-black text-brand-purple">
                {collection.publicBossMastery.length} / {DAILY_BOSSES.length} season bosses
              </span>
            </div>

            <div className="mt-2 grid grid-cols-2 gap-2">
              <p className="rounded-xl bg-brand-yellow-light px-3 py-2 text-[11px] font-black text-amber-950">
                ⭐ {masteryStars} mastery stars
              </p>
              <p className="rounded-xl bg-purple-50 px-3 py-2 text-[11px] font-black text-brand-purple">
                1★ any finish · 2★ Arcade win at 75% · 3★ 90% + all moves
              </p>
            </div>

            <details className="mt-2 rounded-xl bg-gray-50 ring-1 ring-black/5">
              <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between px-3 py-2 text-[11px] font-black uppercase tracking-wide text-gray-700 [&::-webkit-details-marker]:hidden">
                Season codex · {collection.publicBossMastery.length}/{DAILY_BOSSES.length}
                <span aria-hidden>⌄</span>
              </summary>
              <div className="grid grid-cols-4 gap-1.5 border-t border-gray-100 p-2 sm:grid-cols-7">
                {DAILY_BOSSES.map((boss) => {
                  const mastery = masteryByBoss.get(boss.id);
                  return (
                    <article
                      key={boss.id}
                      className={`min-w-0 rounded-xl p-2 text-center ${mastery ? "bg-white" : "bg-gray-100 text-gray-400"}`}
                      title={mastery ? `${boss.monster.name}: ${mastery.stars} mastery stars` : "Undiscovered season boss"}
                    >
                      <p className={`text-2xl ${mastery ? "" : "grayscale opacity-25"}`} aria-hidden>{boss.monster.emoji}</p>
                      <p className="mt-1 truncate text-[10px] font-black">{mastery ? boss.collectibleLabel : "???"}</p>
                      <p className="text-[10px] font-black text-amber-600">{mastery ? "★".repeat(mastery.stars) : "☆☆☆"}</p>
                    </article>
                  );
                })}
              </div>
            </details>

            {recentDiscoveries.length > 0 ? (
              <div className="mt-2 grid grid-cols-2 gap-2">
                {recentDiscoveries.map((encounter) => (
                  <article key={`${encounter.dateKey}-${encounter.name}-${encounter.archetype}`} className="min-w-0 rounded-xl bg-brand-purple/5 p-2.5 ring-1 ring-brand-purple/10">
                    <p className="truncate text-xs font-black text-gray-900" title={encounter.name}>{encounter.name}</p>
                    <p className="mt-0.5 truncate text-[10px] font-bold text-brand-purple" title={encounter.archetype}>
                      {prettyLabel(encounter.archetype)}
                    </p>
                    <p className="mt-1 text-[10px] font-semibold text-gray-500">
                      {prettyLabel(encounter.vibe)} · {prettyLabel(encounter.outcome)}
                    </p>
                  </article>
                ))}
              </div>
            ) : (
              <p className="mt-2 rounded-xl border border-dashed border-gray-200 bg-gray-50 px-3 py-3 text-xs font-bold leading-relaxed text-gray-500">
                No monsters catalogued yet. Finish a round to pin its fictional type and vibe here.
              </p>
            )}

            {(collection.archetypes.length > 0 || collection.vibes.length > 0) && (
              <div className="mt-2 flex flex-wrap gap-1.5" aria-label="Discovered monster types and vibes">
                {collection.archetypes.map((archetype) => (
                  <span key={`type-${archetype}`} className="rounded-full bg-gray-100 px-2.5 py-1 text-[10px] font-black text-gray-700">
                    Type: {prettyLabel(archetype)}
                  </span>
                ))}
                {collection.vibes.map((vibe) => (
                  <span key={`vibe-${vibe}`} className="rounded-full bg-pink-50 px-2.5 py-1 text-[10px] font-black text-pink-700">
                    Vibe: {prettyLabel(vibe)}
                  </span>
                ))}
              </div>
            )}
          </section>

          <section aria-labelledby="unlock-title">
            <h3 id="unlock-title" className="text-[10px] font-black uppercase tracking-widest text-gray-500">Unlocked gear</h3>
            <div className="mt-1.5 flex flex-wrap gap-1.5">
              {unlocked.map((item) => (
                <span key={item.id} className="rounded-full bg-brand-yellow-light px-2.5 py-1 text-[10px] font-black text-amber-950">
                  {item.emoji} {item.label}
                </span>
              ))}
            </div>
          </section>

          {nextUnlock && (
            <section aria-labelledby="next-unlock-title" className="rounded-xl bg-brand-purple/5 px-3 py-2.5">
              <h3 id="next-unlock-title" className="text-[10px] font-black uppercase tracking-widest text-brand-purple">Next unlock</h3>
              <p className="text-xs font-black text-gray-800">{nextUnlock.emoji} {nextUnlock.label} · {nextUnlock.requirement}</p>
              <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-gray-200" aria-hidden>
                <div className="h-full rounded-full bg-brand-purple" style={{ width: `${Math.min(100, nextUnlock.target === 0 ? 100 : (nextUnlock.current / nextUnlock.target) * 100)}%` }} />
              </div>
              <p className="mt-1 text-[10px] font-bold text-gray-500">{nextUnlock.current} of {nextUnlock.target}</p>
            </section>
          )}

          <section aria-labelledby="local-funnel-title" className="rounded-2xl border border-gray-100 p-3">
            <div className="flex items-end justify-between gap-3">
              <div>
                <h3 id="local-funnel-title" className="text-[10px] font-black uppercase tracking-widest text-gray-500">Your local journey</h3>
                <p className="text-xs font-bold text-gray-800">Readable activity counts, never a hidden profile</p>
              </div>
              <span className="shrink-0 text-xs font-black text-brand-purple">{analytics.totalEvents} events</span>
            </div>
            <ol className="mt-2 grid grid-cols-2 gap-x-3 gap-y-1.5">
              {analytics.funnel.map((step) => (
                <li key={step.event} className="flex min-w-0 items-center justify-between gap-2 rounded-lg bg-gray-50 px-2.5 py-2">
                  <span className="truncate text-[10px] font-bold text-gray-600">{FUNNEL_LABELS[step.event]}</span>
                  <span className="min-w-5 text-right text-xs font-black text-gray-900">{step.count}</span>
                </li>
              ))}
            </ol>
            <p className="mt-2 text-[10px] font-semibold leading-relaxed text-gray-500">
              These local counts stay in this browser and are never sent anywhere. Separately, when product analytics is enabled, the app sends anonymous aggregate product events (no vent text) to Unhappy Buster&apos;s own storage — see the{" "}
              <Link href="/privacy" className="underline decoration-brand-purple/40 underline-offset-2">
                Privacy
              </Link>{" "}
              page.
            </p>
          </section>

          <section aria-labelledby="local-data-title" className="rounded-xl bg-gray-50 px-3 py-2.5">
            <h3 id="local-data-title" className="text-[10px] font-black uppercase tracking-widest text-gray-500">Local data controls</h3>
            {!confirmClear ? (
              <div className="mt-1 flex items-center justify-between gap-3">
                <p className="text-[10px] font-semibold leading-relaxed text-gray-500">Erase this device&apos;s field guide, unlock progress, streaks, voice preference, activity counts, and the anonymous analytics ID.</p>
                <button
                  type="button"
                  onClick={() => setConfirmClear(true)}
                  className="min-h-10 shrink-0 rounded-full bg-white px-3 text-[10px] font-black text-gray-700 ring-1 ring-gray-200 transition-colors hover:bg-red-50 hover:text-red-700"
                >
                  Clear data
                </button>
              </div>
            ) : (
              <div className="mt-2 rounded-xl border border-red-200 bg-red-50 p-2.5">
                <p className="text-[10px] font-bold leading-relaxed text-red-900">This cannot be undone. The app will reload after clearing this browser&apos;s saved progress.</p>
                <div className="mt-2 grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setConfirmClear(false)}
                    className="min-h-10 rounded-full bg-white px-3 text-[10px] font-black text-gray-700 ring-1 ring-gray-200"
                  >
                    Keep it
                  </button>
                  <button
                    type="button"
                    onClick={clearDeviceData}
                    className="min-h-10 rounded-full bg-red-600 px-3 text-[10px] font-black text-white"
                  >
                    Clear &amp; reload
                  </button>
                </div>
              </div>
            )}
          </section>
        </div>
      )}
    </section>
  );
}
