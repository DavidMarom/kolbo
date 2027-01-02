import { UPSTREAM } from "./version";

export type StoreHost =
  /** Vercel deploys each commit to `branch` of the Store's own repository. */
  | { kind: "repository"; repository: string; branch: string }
  /** Vercel deploys Kolbo's own repository, so every Release arrives by itself. */
  | { kind: "automatic" }
  /** Nothing that the Store can update from inside, such as Docker. */
  | { kind: "manual" };

/** Says how this Store gets new code, from the variables that Vercel sets. */
export function findStoreHost(env: Record<string, string | undefined> = process.env): StoreHost {
  const { VERCEL_GIT_REPO_OWNER: owner, VERCEL_GIT_REPO_SLUG: name } = env;
  const branch = env.VERCEL_GIT_COMMIT_REF;
  // A preview deployment is another branch, and a deployment from the command line has no repository.
  if (env.VERCEL_ENV !== "production" || env.VERCEL_GIT_PROVIDER !== "github") {
    return { kind: "manual" };
  }
  if (!owner || !name || !branch) return { kind: "manual" };
  const repository = `${owner}/${name}`;
  if (repository.toLowerCase() === UPSTREAM.toLowerCase()) return { kind: "automatic" };
  return { kind: "repository", repository, branch };
}
