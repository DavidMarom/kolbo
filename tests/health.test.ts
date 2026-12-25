import { afterEach, describe, expect, it, vi } from "vitest";

// A fresh module and no cached client, so each test connects with its own DATABASE_URL.
async function getHealth() {
  vi.resetModules();
  delete (globalThis as { kolboDb?: unknown }).kolboDb;
  const { GET } = await import("@/app/api/health/route");
  return GET();
}

describe("GET /api/health", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  it("reports ok when the database answers", async () => {
    const response = await getHealth();
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ status: "ok" });
  });

  it.each([
    ["is unreachable", "postgres://kolbo:kolbo@127.0.0.1:1/kolbo"],
    ["is not configured", ""],
  ])("reports 503 without details when the database %s", async (_case, url) => {
    vi.stubEnv("DATABASE_URL", url);
    vi.spyOn(console, "error").mockImplementation(() => {});
    const response = await getHealth();
    expect(response.status).toBe(503);
    expect(await response.json()).toEqual({ status: "error" });
  });
});
