// Loaded into the Store's server before it starts, in place of GitHub's API. There is one Release
// after the version that is running, and the Store's repository has a file that it changed.
import { readFileSync } from "node:fs";
import { FakeGitHub } from "../fake-github.ts";

const { version } = JSON.parse(readFileSync("package.json", "utf8"));
const packageJson = (v: string) => JSON.stringify({ version: v });

const github = new FakeGitHub();
github.release(version, "- הגרסה המותקנת", { "package.json": packageJson(version) });
github.release("99.0.0", "- עגלה מהירה יותר\n- תיקון בעמוד המוצר", {
  "package.json": packageJson("99.0.0"),
});
github.commit(github.writable, "main", {
  "package.json": packageJson(version),
  "README.md": "My store",
});

const realFetch = globalThis.fetch;
globalThis.fetch = async (input, init) => {
  const url = String(input instanceof Request ? input.url : input);
  return url.startsWith("https://api.github.com/") ? github.fetch(input, init) : realFetch(input, init);
};
