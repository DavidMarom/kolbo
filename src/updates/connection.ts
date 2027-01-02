import { getDb } from "@/db";
import { githubConnection } from "@/db/schema";
import { callGitHub, GitHubError } from "./github";

export async function findGitHubToken(): Promise<string | undefined> {
  const [row] = await getDb().select({ token: githubConnection.token }).from(githubConnection);
  return row?.token;
}

/**
 * Saves the token, after checking that it can write to the repository. Returns what is wrong with
 * it, in Hebrew, and then saves nothing.
 */
export async function connectGitHub(
  repository: string,
  token: string,
): Promise<string | undefined> {
  // It goes into an HTTP header, which can't hold Hebrew or spaces.
  if (!/^[\x21-\x7e]{1,300}$/.test(token)) return "צריך להדביק כאן את המפתח כמו ש-GitHub הציג אותו.";
  try {
    // A file that belongs to no commit, so it changes nothing. Reading isn't enough, because
    // every token can read a public repository.
    await callGitHub(`/repos/${repository}/git/blobs`, {
      token,
      method: "POST",
      body: { content: "kolbo", encoding: "utf-8" },
    });
  } catch (error) {
    console.warn("The GitHub token wasn't saved:", error);
    return describeGitHubError(error, repository);
  }
  await getDb()
    .insert(githubConnection)
    .values({ token })
    .onConflictDoUpdate({
      target: githubConnection.id,
      set: { token, updatedAt: new Date() },
    });
}

export async function disconnectGitHub() {
  await getDb().delete(githubConnection);
}

/** What the Merchant can do about it. */
export function describeGitHubError(error: unknown, repository: string): string {
  const isLimit = error instanceof Error && /rate limit/i.test(error.message);
  const status = error instanceof GitHubError && !isLimit ? error.status : undefined;
  if (status === 401) return "GitHub לא מקבל את המפתח. אולי פג תוקפו, ואז צריך ליצור מפתח חדש.";
  if (status === 403 || status === 404) {
    return `למפתח אין הרשאה לעדכן את המאגר ${repository}. צריך לבחור את המאגר הזה ולתת הרשאת כתיבה ל-Contents.`;
  }
  return "GitHub לא ענה כמו שצריך. כדאי לנסות שוב בעוד כמה דקות.";
}
