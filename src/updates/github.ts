// GitHub's REST API. Nothing here touches the database.
// https://docs.github.com/en/rest/git

const API = "https://api.github.com";
const TIMEOUT_MS = 20_000;

export class GitHubError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
  }
}

type Options = {
  token?: string;
  method?: "GET" | "POST" | "PATCH";
  body?: object;
  /** Seconds to keep the answer for. By default it is always asked again. */
  cacheFor?: number;
  timeoutMs?: number;
};

export async function callGitHub<T>(path: string, options: Options = {}): Promise<T> {
  const { token, method = "GET", body, cacheFor, timeoutMs = TIMEOUT_MS } = options;
  const response = await fetch(API + path, {
    method,
    headers: {
      Accept: "application/vnd.github+json",
      "User-Agent": "kolbo",
      "X-GitHub-Api-Version": "2022-11-28",
      ...(token && { Authorization: `Bearer ${token}` }),
    },
    body: body && JSON.stringify(body),
    signal: AbortSignal.timeout(timeoutMs),
    ...(cacheFor ? { next: { revalidate: cacheFor } } : { cache: "no-store" }),
  });
  if (!response.ok) {
    const answer = (await response.json().catch(() => null)) as { message?: unknown } | null;
    throw new GitHubError(
      response.status,
      `GitHub answered ${method} ${path} with ${response.status}: ${answer?.message}`,
    );
  }
  return response.json() as Promise<T>;
}

/** A file in a repository. Git's sha is a hash of the content, so it's the same in every repository. */
export type RepositoryFile = { mode: string; sha: string };
export type Files = Map<string, RepositoryFile>;

/** Every file at a tag, a commit or a tree. */
export async function listFiles(repository: string, ref: string, token: string): Promise<Files> {
  const { tree, truncated } = await callGitHub<{
    tree: { path: string; mode: string; type: string; sha: string }[];
    truncated: boolean;
  }>(`/repos/${repository}/git/trees/${encodeURIComponent(ref)}?recursive=1`, { token });
  if (truncated) throw new Error(`GitHub didn't list all the files of ${repository}.`);
  return new Map(
    tree.filter(({ type }) => type !== "tree").map(({ path, mode, sha }) => [path, { mode, sha }]),
  );
}

export async function readBlob(repository: string, sha: string, token: string): Promise<Buffer> {
  const { content } = await callGitHub<{ content: string }>(
    `/repos/${repository}/git/blobs/${sha}`,
    { token },
  );
  return Buffer.from(content, "base64");
}
