// Prints what CHANGELOG.md says about the version in package.json. The release workflow uses it.
import { readFileSync } from "node:fs";

export function readReleaseNotes(changelog: string, version: string): string {
  const section = changelog.split(/^## /m).find((part) => part.split("\n", 1)[0]!.trim() === version);
  const notes = section?.slice(section.indexOf("\n")).trim();
  if (!notes) throw new Error(`CHANGELOG.md says nothing about version ${version}.`);
  return notes;
}

if (import.meta.main) {
  const { version } = JSON.parse(readFileSync("package.json", "utf8"));
  console.log(readReleaseNotes(readFileSync("CHANGELOG.md", "utf8"), version));
}
