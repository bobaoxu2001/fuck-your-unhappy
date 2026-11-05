import type { Metadata } from "next";
import { notFound } from "next/navigation";
import GameHome from "@/components/GameHome";
import { getDailyBossById } from "@/lib/dailyBoss";

interface ChallengePageProps {
  params: Promise<{ bossId: string }>;
  searchParams: Promise<{ time?: string | string[] }>;
}

function readBenchmark(value: string | string[] | undefined) {
  const raw = Array.isArray(value) ? value[0] : value;
  if (!raw || !/^[1-9]\d{0,2}$/.test(raw)) return null;
  const seconds = Number(raw);
  return seconds >= 1 && seconds <= 300 ? seconds : null;
}

export async function generateMetadata({ params, searchParams }: ChallengePageProps): Promise<Metadata> {
  const [{ bossId }, query] = await Promise.all([params, searchParams]);
  const boss = getDailyBossById(bossId);
  if (!boss) return { title: "Safe challenge | Unhappy Buster" };
  const seconds = readBenchmark(query.time);
  const title = seconds
    ? `Can you clear ${boss.monster.name} in ${seconds}s?`
    : `Can you clear ${boss.monster.name}?`;
  const description = `${boss.challengeCopy} A private challenge with no vent text attached.`;
  const imageUrl = `/api/challenge-card/${boss.id}${seconds ? `?time=${seconds}` : ""}`;
  return {
    title,
    description,
    alternates: { canonical: `/challenge/${boss.id}${seconds ? `?time=${seconds}` : ""}` },
    openGraph: {
      title,
      description,
      type: "website",
      images: [{ url: imageUrl, width: 1200, height: 630, alt: `${boss.monster.name} challenge card` }],
    },
    twitter: { card: "summary_large_image", title, description, images: [imageUrl] },
  };
}

export default async function ChallengePage({ params, searchParams }: ChallengePageProps) {
  const [{ bossId }, query] = await Promise.all([params, searchParams]);
  const boss = getDailyBossById(bossId);
  if (!boss) notFound();

  return (
    <GameHome
      initialChallengeId={boss.id}
      initialChallengeSeconds={readBenchmark(query.time)}
    />
  );
}
