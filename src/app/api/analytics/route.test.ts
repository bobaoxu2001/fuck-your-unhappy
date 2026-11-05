import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { TEST_SESSION_1, TEST_UUID_A } from "@/lib/analyticsTestUtils";
import { POST } from "./route";

const originalEnv = {
  enabled: process.env.NEXT_PUBLIC_ANALYTICS_ENABLED,
  redisUrl: process.env.UPSTASH_REDIS_REST_URL,
  redisToken: process.env.UPSTASH_REDIS_REST_TOKEN,
};

function request(event: Record<string, unknown>) {
  return new NextRequest("http://localhost/api/analytics", {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-forwarded-for": "203.0.113.8" },
    body: JSON.stringify({ events: [event] }),
  });
}

const validVisit = {
  v: 1,
  i: TEST_UUID_A,
  s: TEST_SESSION_1,
  e: "visit",
};

describe("analytics ingestion acknowledgement", () => {
  beforeEach(() => {
    process.env.NEXT_PUBLIC_ANALYTICS_ENABLED = "true";
    process.env.UPSTASH_REDIS_REST_URL = "https://analytics.example";
    process.env.UPSTASH_REDIS_REST_TOKEN = "test-token";
  });

  afterEach(() => {
    if (originalEnv.enabled === undefined) delete process.env.NEXT_PUBLIC_ANALYTICS_ENABLED;
    else process.env.NEXT_PUBLIC_ANALYTICS_ENABLED = originalEnv.enabled;
    if (originalEnv.redisUrl === undefined) delete process.env.UPSTASH_REDIS_REST_URL;
    else process.env.UPSTASH_REDIS_REST_URL = originalEnv.redisUrl;
    if (originalEnv.redisToken === undefined) delete process.env.UPSTASH_REDIS_REST_TOKEN;
    else process.env.UPSTASH_REDIS_REST_TOKEN = originalEnv.redisToken;
    vi.unstubAllGlobals();
  });

  it("returns 202 only after both persistence stages succeed", async () => {
    const fetchImpl = vi.fn(async (_input: RequestInfo | URL, init?: RequestInit) => {
      const commands = JSON.parse(String(init?.body)) as Array<Array<string | number>>;
      return new Response(JSON.stringify(commands.map((command) => {
        if (command[0] === "SET" && command.includes("NX")) return { result: "OK" };
        if (command[0] === "GET") return { result: null };
        return { result: 1 };
      })), { status: 200 });
    });
    vi.stubGlobal("fetch", fetchImpl);

    const response = await POST(request(validVisit));
    expect(response.status).toBe(202);
    expect(fetchImpl).toHaveBeenCalledTimes(2);
  });

  it("quietly rejects invalid batches without acknowledging persistence", async () => {
    const fetchImpl = vi.fn();
    vi.stubGlobal("fetch", fetchImpl);
    const response = await POST(request({ ...validVisit, p: { vent: "private text" } }));
    expect(response.status).toBe(204);
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it("returns 204 on storage failure so client session flags stay retryable", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response("unavailable", { status: 503 })));
    const response = await POST(request(validVisit));
    expect(response.status).toBe(204);
  });
});
