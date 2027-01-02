import { readFileSync } from "node:fs";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { connectGitHub, findGitHubToken } from "@/updates/connection";
import { findStoreHost } from "@/updates/host";
import { listNewReleases } from "@/updates/releases";
import { updateStore } from "@/updates/update";
import { isNewer, VERSION } from "@/updates/version";
import { readReleaseNotes } from "../scripts/release-notes";
import { resetDb } from "./db";
import { FakeGitHub } from "./fake-github";

const packageJson = (version: string) => JSON.stringify({ version });
const without = <T extends object>(files: T, path: keyof T) =>
  Object.fromEntries(Object.entries(files).filter(([name]) => name !== path));
const picture = (byte: number) => Buffer.from([0xff, 0xd8, 0, byte]);

let github: FakeGitHub;
let store: { repository: string; branch: string; token: string };

const before = {
  "package.json": packageJson("1.0.0"),
  "README.md": "Kolbo",
  "src/a.ts": "old",
  "src/gone.ts": "gone",
  "src/logo.jpg": picture(1),
  ".github/workflows/ci.yml": "old checks",
};
const after = {
  "package.json": packageJson("1.1.0"),
  "README.md": "Kolbo",
  "src/a.ts": "חדש",
  "src/new.ts": "new",
  "src/empty.ts": "",
  "src/logo.jpg": picture(2),
  ".github/workflows/ci.yml": "new checks",
};
/** The copy that Vercel makes has no workflows. */
const copy = without(before, ".github/workflows/ci.yml");

beforeEach(async () => {
  await resetDb();
  github = new FakeGitHub();
  github.release("1.0.0", "- ראשונה", before);
  github.release("1.1.0", "- שנייה", after);
  github.commit(github.writable, "main", copy);
  store = { repository: github.writable, branch: "main", token: github.token };
  vi.stubGlobal("fetch", github.fetch);
  vi.spyOn(console, "warn").mockImplementation(() => {});
});

describe("an update", () => {
  it("writes what the Release changed in one commit, and keeps the Store's own changes", async () => {
    github.commit(github.writable, "main", { ...copy, "README.md": "Mine", "src/mine.ts": "x" });
    const { sha } = github.head(github.writable, "main");
    expect(await updateStore(store, "1.1.0")).toEqual({ done: true });
    const head = github.head(github.writable, "main");
    expect(head.parents).toEqual([sha]);
    expect(head.files).toEqual({
      "package.json": Buffer.from(packageJson("1.1.0")),
      "README.md": Buffer.from("Mine"),
      "src/mine.ts": Buffer.from("x"),
      "src/a.ts": Buffer.from("חדש"),
      "src/new.ts": Buffer.from("new"),
      "src/empty.ts": Buffer.from(""),
      "src/logo.jpg": picture(2),
    });
  });

  it("changes nothing if the Store and the Release changed the same file", async () => {
    const rest = without(copy, "src/gone.ts");
    github.commit(github.writable, "main", { ...rest, "src/a.ts": "mine", "src/new.ts": "mine" });
    const { sha } = github.head(github.writable, "main");
    expect(await updateStore(store, "1.1.0")).toEqual({
      done: false,
      conflicts: ["src/a.ts", "src/new.ts"],
    });
    expect(github.head(github.writable, "main").sha).toBe(sha);
  });

  it("does nothing the second time", async () => {
    await updateStore(store, "1.1.0");
    const { sha } = github.head(github.writable, "main");
    expect(await updateStore(store, "1.1.0")).toEqual({ done: true });
    expect(github.head(github.writable, "main").sha).toBe(sha);
  });

  it("doesn't overwrite a commit that was made meanwhile", async () => {
    github.beforePush = () => github.commit(github.writable, "main", { ...copy, "b.ts": "b" });
    expect(await updateStore(store, "1.1.0")).toEqual({ done: false });
    expect(github.head(github.writable, "main").files).toHaveProperty(["b.ts"]);
  });

  it("is refused if the version that is installed was never a Release", async () => {
    github.commit(github.writable, "main", { ...copy, "package.json": packageJson("0.9.0") });
    await expect(updateStore(store, "1.1.0")).rejects.toThrow("Kolbo 0.9.0 can't be read");
  });
});

describe("the connection to GitHub", () => {
  it("is saved only with a token that can write to the Store's repository", async () => {
    expect(await connectGitHub(store.repository, "מפתח")).toContain("להדביק");
    expect(await connectGitHub(store.repository, "github_pat_expired")).toContain("פג תוקפו");
    github.writable = "dana/other";
    expect(await connectGitHub(store.repository, github.token)).toContain("אין הרשאה");
    expect(await findGitHubToken()).toBeUndefined();
    github.writable = store.repository;
    expect(await connectGitHub(store.repository, github.token)).toBeUndefined();
    expect(await findGitHubToken()).toBe(github.token);
  });
});

describe("the list of Releases", () => {
  it("has the ones after the installed version, without drafts, the newest first", async () => {
    const draft = { tag_name: "v3.0.0", body: "", draft: true, prerelease: false };
    github.releases.push(draft, { ...draft, draft: false, prerelease: true });
    github.release("1.10.0", "", {});
    expect((await listNewReleases("1.0.0")).map(({ version }) => version)).toEqual([
      "1.10.0",
      "1.1.0",
    ]);
    expect(await listNewReleases("1.10.0")).toEqual([]);
  });

  it("is asked for with the token when GitHub limits the server's address", async () => {
    github.limited = true;
    await expect(listNewReleases("1.0.0")).rejects.toThrow("rate limit");
    await connectGitHub(store.repository, github.token);
    expect(await listNewReleases("1.0.0")).toHaveLength(1);
  });
});

it("compares versions by number", () => {
  expect(isNewer("1.10.0", "1.9.9")).toBe(true);
  expect(isNewer("1.9.9", "1.10.0")).toBe(false);
  expect(isNewer("1.0.0", "1.0.0")).toBe(false);
  expect(isNewer("next", "1.0.0")).toBe(false);
});

it("knows how the Store gets new code", () => {
  const env = {
    VERCEL_ENV: "production",
    VERCEL_GIT_PROVIDER: "github",
    VERCEL_GIT_REPO_OWNER: "dana",
    VERCEL_GIT_REPO_SLUG: "my-store",
    VERCEL_GIT_COMMIT_REF: "main",
  };
  expect(findStoreHost(env)).toEqual({
    kind: "repository",
    repository: "dana/my-store",
    branch: "main",
  });
  const upstream = { ...env, VERCEL_GIT_REPO_OWNER: "davidmarom", VERCEL_GIT_REPO_SLUG: "kolbo" };
  expect(findStoreHost(upstream).kind).toBe("automatic");
  expect(findStoreHost({ ...env, VERCEL_ENV: "preview" }).kind).toBe("manual");
  expect(findStoreHost({}).kind).toBe("manual");
});

it("says in CHANGELOG.md what is new in this version", () => {
  expect(readReleaseNotes(readFileSync("CHANGELOG.md", "utf8"), VERSION)).toMatch(/^- /);
});
