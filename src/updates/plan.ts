import type { Files, RepositoryFile } from "./github";

export type UpdatePlan = {
  /** What to write, by path. Null deletes the file. */
  changes: Map<string, RepositoryFile | null>;
  /** Files that the Release changed and this Store changed too, in another way. */
  conflicts: string[];
};

const isSame = (a: RepositoryFile | undefined, b: RepositoryFile | undefined) =>
  a?.sha === b?.sha && a?.mode === b?.mode;

/**
 * Compares whole files, as git does before it looks inside them: what the Release left as it was
 * stays as the Store has it, and what the Store left as it was becomes what the Release has.
 */
export function planUpdate(installed: Files, release: Files, store: Files): UpdatePlan {
  const plan: UpdatePlan = { changes: new Map(), conflicts: [] };
  for (const path of new Set([...installed.keys(), ...release.keys()])) {
    // Vercel leaves these out of the copy it makes, and GitHub wants another permission for them.
    if (path.startsWith(".github/workflows/")) continue;
    const [before, after, own] = [installed.get(path), release.get(path), store.get(path)];
    if (isSame(before, after) || isSame(own, after)) continue;
    if (isSame(own, before)) plan.changes.set(path, after ?? null);
    else plan.conflicts.push(path);
  }
  plan.conflicts.sort();
  return plan;
}
