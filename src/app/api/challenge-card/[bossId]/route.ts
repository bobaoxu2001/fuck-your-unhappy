import { createElement as h } from "react";
import { ImageResponse } from "next/og";
import { getDailyBossById } from "@/lib/dailyBoss";

export const runtime = "nodejs";

function readBenchmark(request: Request) {
  const raw = new URL(request.url).searchParams.get("time");
  if (!raw || !/^[1-9]\d{0,2}$/.test(raw)) return null;
  const seconds = Number(raw);
  return seconds >= 1 && seconds <= 300 ? seconds : null;
}

export async function GET(
  request: Request,
  { params }: { params: Promise<{ bossId: string }> },
) {
  const { bossId } = await params;
  const boss = getDailyBossById(bossId);
  if (!boss) return new Response("Not found", { status: 404 });
  const seconds = readBenchmark(request);
  const monster = boss.monster;

  return new ImageResponse(
    h("div", {
      style: {
        width: "100%", height: "100%", display: "flex", alignItems: "center", justifyContent: "center",
        background: "linear-gradient(135deg, #FFF4D6 0%, #FFE14A 45%, #FF8DBA 100%)",
        color: "#17140F", padding: 56, fontFamily: "sans-serif",
      },
    }, h("div", {
      style: {
        width: "100%", height: "100%", display: "flex", alignItems: "center", gap: 52,
        border: "8px solid #17140F", borderRadius: 48, background: "#2A1038", color: "white",
        padding: 52, boxShadow: "14px 14px 0 #17140F",
      },
    },
    h("div", {
      style: {
        width: 330, height: 330, display: "flex", alignItems: "center", justifyContent: "center",
        borderRadius: 44, border: "6px solid rgba(255,255,255,.25)", background: monster.color, fontSize: 190,
      },
    }, monster.emoji),
    h("div", { style: { flex: 1, display: "flex", flexDirection: "column" } },
      h("div", { style: { color: "#FFE14A", fontSize: 28, fontWeight: 900, letterSpacing: 5 } }, "FRIEND CHALLENGE · ZERO VENT ATTACHED"),
      h("div", { style: { marginTop: 18, fontSize: 72, fontWeight: 900, lineHeight: 0.95 } }, monster.name),
      h("div", { style: { marginTop: 24, fontSize: 34, fontWeight: 800, color: "rgba(255,255,255,.86)" } },
        seconds ? `TARGET · CLEAR IN ${seconds} SECONDS` : "CAN YOU CLEAR THIS BOSS?"),
      h("div", {
        style: {
          marginTop: 34, display: "flex", fontSize: 30, fontWeight: 900, color: "#17140F",
          background: "#FFE14A", borderRadius: 999, padding: "16px 28px", alignSelf: "flex-start",
        },
      }, "UNHAPPY BUSTER →"),
    ))),
    { width: 1200, height: 630 },
  );
}
