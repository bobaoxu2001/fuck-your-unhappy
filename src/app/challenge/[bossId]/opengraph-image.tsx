import { ImageResponse } from "next/og";
import { getDailyBossById } from "@/lib/dailyBoss";

export const alt = "A private Unhappy Buster boss challenge";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default async function ChallengeOpenGraphImage({
  params,
}: {
  params: Promise<{ bossId: string }>;
}) {
  const { bossId } = await params;
  const boss = getDailyBossById(bossId);
  const monster = boss?.monster;

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: "linear-gradient(135deg, #FFF4D6 0%, #FFE14A 45%, #FF8DBA 100%)",
          color: "#17140F",
          padding: 56,
          fontFamily: "sans-serif",
        }}
      >
        <div
          style={{
            width: "100%",
            height: "100%",
            display: "flex",
            alignItems: "center",
            gap: 52,
            border: "8px solid #17140F",
            borderRadius: 48,
            background: "#2A1038",
            color: "white",
            padding: 52,
            boxShadow: "14px 14px 0 #17140F",
          }}
        >
          <div
            style={{
              width: 330,
              height: 330,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              borderRadius: 44,
              border: "6px solid rgba(255,255,255,.25)",
              background: monster?.color ?? "#6D28D9",
              fontSize: 190,
            }}
          >
            {monster?.emoji ?? "👾"}
          </div>
          <div style={{ flex: 1, display: "flex", flexDirection: "column" }}>
            <div style={{ color: "#FFE14A", fontSize: 28, fontWeight: 900, letterSpacing: 5 }}>
              FRIEND CHALLENGE · ZERO VENT ATTACHED
            </div>
            <div style={{ marginTop: 18, fontSize: 72, fontWeight: 900, lineHeight: 0.95 }}>
              {monster?.name ?? "MYSTERY BOSS"}
            </div>
            <div style={{ marginTop: 24, fontSize: 32, fontWeight: 700, color: "rgba(255,255,255,.82)" }}>
              Read the cue. Pick the counter. Beat my reset.
            </div>
            <div style={{ marginTop: 34, display: "flex", fontSize: 30, fontWeight: 900, color: "#17140F", background: "#FFE14A", borderRadius: 999, padding: "16px 28px", alignSelf: "flex-start" }}>
              UNHAPPY BUSTER →
            </div>
          </div>
        </div>
      </div>
    ),
    size,
  );
}
