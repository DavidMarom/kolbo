import {
  callGitHub,
  type Files,
  GitHubError,
  listFiles,
  readBlob,
  type RepositoryFile,
} from "./github";
import { planUpdate } from "./plan";
import { isNewer, isVersion, UPSTREAM } from "./version";

/** A Store's repository and the branch that Vercel deploys. */
export type StoreRepository = { repository: string; branch: string; token: string };

type Head = { commit: string; tree: string; committedAt: Date; files: Files; version: string };

/** The latest code in the Store's repository. It can be newer than what is running. */
export async function readHead({ repository, branch, token }: StoreRepository): Promise<Head> {
  const ref = await callGitHub<{ object: { sha: string } }>(
    `/repos/${repository}/git/ref/heads/${encodePath(branch)}`,
    { token },
  );
  const commit = await callGitHub<{ tree: { sha: string }; committer: { date: string } }>(
    `/repos/${repository}/git/commits/${ref.object.sha}`,
    { token },
  );
  const files = await listFiles(repository, commit.tree.sha, token);
  return {
    commit: ref.object.sha,
    tree: commit.tree.sha,
    committedAt: new Date(commit.committer.date),
    files,
    version: await readVersion(repository, files, token),
  };
}

async function readVersion(repository: string, files: Files, token: string): Promise<string> {
  const file = files.get("package.json");
  if (!file) throw new Error(`${repository} has no package.json.`);
  const { version } = JSON.parse((await readBlob(repository, file.sha, token)).toString());
  if (typeof version !== "string" || !isVersion(version)) {
    throw new Error(`The version in the package.json of ${repository} isn't like 1.2.3.`);
  }
  return version;
}

export type UpdateResult =
  | { done: true }
  /** Nothing was changed, because the Store's own changes would be lost. */
  | { done: false; conflicts: string[] }
  /** Nothing was changed, because something else was committed at the same moment. */
  | { done: false; conflicts?: undefined };

/**
 * Brings the Store's repository to a Release in one commit, which Vercel then builds and puts live.
 * It either succeeds as a whole or changes nothing. ADR-0007 says why it works this way.
 */
export async function updateStore(store: StoreRepository, version: string): Promise<UpdateResult> {
  const { repository, branch, token } = store;
  const head = await readHead(store);
  if (!isNewer(version, head.version)) return { done: true }; // Another Merchant was faster.

  const [installed, release] = await Promise.all([
    listRelease(head.version, token),
    listRelease(version, token),
  ]);
  const { changes, conflicts } = planUpdate(installed, release, head.files);
  if (conflicts.length > 0) return { done: false, conflicts };

  const tree = await callGitHub<{ sha: string }>(`/repos/${repository}/git/trees`, {
    token,
    method: "POST",
    body: {
      base_tree: head.tree,
      tree: await inBatches([...changes], 8, ([path, file]) => treeEntry(store, path, file)),
    },
    timeoutMs: 60_000,
  });
  // With no author given it is the owner of the token. Vercel can refuse a commit by anyone else.
  const commit = await callGitHub<{ sha: string }>(`/repos/${repository}/git/commits`, {
    token,
    method: "POST",
    body: { message: `Update Kolbo to ${version}`, tree: tree.sha, parents: [head.commit] },
  });
  try {
    await callGitHub(`/repos/${repository}/git/refs/heads/${encodePath(branch)}`, {
      token,
      method: "PATCH",
      body: { sha: commit.sha, force: false },
    });
  } catch (error) {
    if (error instanceof GitHubError && error.status === 422) return { done: false };
    throw error;
  }
  return { done: true };
}

/** An error here isn't about the token's permissions, so it isn't a GitHubError. */
async function listRelease(version: string, token: string): Promise<Files> {
  try {
    return await listFiles(UPSTREAM, `v${version}`, token);
  } catch (cause) {
    throw new Error(`The files of Kolbo ${version} can't be read.`, { cause });
  }
}

async function treeEntry(
  { repository, token }: StoreRepository,
  path: string,
  file: RepositoryFile | null,
) {
  if (!file) return { path, mode: "100644", type: "blob", sha: null };
  const entry = { path, mode: file.mode, type: "blob" };
  const data = await readBlob(UPSTREAM, file.sha, token);
  const content = data.toString("utf8");
  // Text goes in with the tree. Anything else needs a call of its own, and GitHub limits how many.
  if (content && Buffer.from(content, "utf8").equals(data)) return { ...entry, content };
  const blob = await callGitHub<{ sha: string }>(`/repos/${repository}/git/blobs`, {
    token,
    method: "POST",
    body: { content: data.toString("base64"), encoding: "base64" },
  });
  return { ...entry, sha: blob.sha };
}

/** Runs up to `size` at a time, and keeps the order. */
async function inBatches<T, R>(items: T[], size: number, run: (item: T) => Promise<R>) {
  const results: R[] = [];
  for (let start = 0; start < items.length; start += size) {
    results.push(...(await Promise.all(items.slice(start, start + size).map(run))));
  }
  return results;
}

/** A branch can have slashes in its name, which stay as they are. */
const encodePath = (path: string) => path.split("/").map(encodeURIComponent).join("/");
