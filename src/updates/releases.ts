import { findGitHubToken } from "./connection";
import { callGitHub, GitHubError } from "./github";
import { isNewer, isVersion, UPSTREAM } from "./version";

export type Release = { version: string; notes: string };

const CACHE_SECONDS = 60 * 60;

/**
 * The Releases that came out after a version, the newest first. Throws if GitHub can't be reached.
 * With `cached` it can be an old answer, for a screen that opens often: GitHub limits how often a
 * server may ask.
 */
export async function listNewReleases(version: string, cached = false): Promise<Release[]> {
  const path = `/repos/${UPSTREAM}/releases?per_page=30`;
  const options = { cacheFor: cached ? CACHE_SECONDS : undefined, timeoutMs: 5_000 };
  type Answer = { tag_name: string; body: string | null; draft: boolean; prerelease: boolean }[];
  const answer = await callGitHub<Answer>(path, options).catch(async (error) => {
    // The limit is for each address, which a Store on Vercel shares with others. A token has its own.
    const isLimited = error instanceof GitHubError && [403, 429].includes(error.status);
    const token = isLimited ? await findGitHubToken() : undefined;
    if (!token) throw error;
    return callGitHub<Answer>(path, { ...options, token });
  });
  return answer
    .filter(({ tag_name, draft, prerelease }) => {
      const isOut = !draft && !prerelease && /^v/.test(tag_name);
      return isOut && isVersion(tag_name.slice(1)) && isNewer(tag_name.slice(1), version);
    })
    .map(({ tag_name, body }) => ({ version: tag_name.slice(1), notes: body ?? "" }))
    .sort((a, b) => (isNewer(a.version, b.version) ? -1 : 1));
}
