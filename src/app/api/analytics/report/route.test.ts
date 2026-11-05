import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { NextRequest } from "next/server";
import { GET, readBearerToken, safeKeyMatches } from "./route";

const originalEnv = {
  reportKey: process.env.ANALYTICS_REPORT_KEY,
  redisUrl: process.env.UPSTASH_REDIS_REST_URL,
  redisToken: process.env.UPSTASH_REDIS_REST_TOKEN,
};

describe("analytics report authorization", () => {
  beforeEach(() => {
    process.env.ANALYTICS_REPORT_KEY = "founder-report-secret";
    delete process.env.UPSTASH_REDIS_REST_URL;
    delete process.env.UPSTASH_REDIS_REST_TOKEN;
  });

  afterEach(() => {
    if (originalEnv.reportKey === undefined) delete process.env.ANALYTICS_REPORT_KEY;
    else process.env.ANALYTICS_REPORT_KEY = originalEnv.reportKey;
    if (originalEnv.redisUrl === undefined) delete process.env.UPSTASH_REDIS_REST_URL;
    else process.env.UPSTASH_REDIS_REST_URL = originalEnv.redisUrl;
    if (originalEnv.redisToken === undefined) delete process.env.UPSTASH_REDIS_REST_TOKEN;
    else process.env.UPSTASH_REDIS_REST_TOKEN = originalEnv.redisToken;
  });

  it("parses only a single Bearer credential", () => {
    expect(readBearerToken("Bearer founder-report-secret")).toBe("founder-report-secret");
    expect(readBearerToken("bearer\tfounder-report-secret")).toBe("founder-report-secret");
    expect(readBearerToken("Basic founder-report-secret")).toBe("");
    expect(readBearerToken("Bearer one, Bearer two")).toBe("");
    expect(readBearerToken(null)).toBe("");
    expect(safeKeyMatches("founder-report-secret", "founder-report-secret")).toBe(true);
    expect(safeKeyMatches("wrong", "founder-report-secret")).toBe(false);
  });

  it("rejects a secret supplied only in the query string", async () => {
    const response = await GET(new NextRequest(
      "http://localhost/api/analytics/report?key=founder-report-secret&days=14",
    ));
    expect(response.status).toBe(404);
    expect(response.headers.get("cache-control")).toContain("no-store");
  });

  it("uses the Authorization header even when the query contains a different value", async () => {
    const response = await GET(new NextRequest(
      "http://localhost/api/analytics/report?key=wrong&days=14",
      { headers: { Authorization: "Bearer founder-report-secret" } },
    ));
    // Authorization passed; execution reached the deliberately absent store.
    expect(response.status).toBe(503);
    await expect(response.json()).resolves.toEqual({ error: "Analytics storage is not configured." });
  });
});
