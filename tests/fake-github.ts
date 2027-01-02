import { createHash } from "node:crypto";

type File = { mode: string; data: Buffer };
type Files = Record<string, string | Buffer>;
type Commit = { tree: string; parents: string[]; message?: string };

/** The id that git gives a file, which depends only on its content. */
const blobSha = (data: Buffer) =>
  createHash("sha1").update(`blob ${data.length}\0`).update(data).digest("hex");

/** As much of GitHub's API as an update uses, with what git itself would refuse. */
export class FakeGitHub {
  /** The only token that can write, and the repository it can write to. */
  token = "github_pat_good";
  writable = "dana/my-store";
  releases: object[] = [];
  /** Whether to refuse requests without a token, as when too many came from one address. */
  limited = false;
  /** Runs just before a branch moves. */
  beforePush: () => void = () => {};

  private blobs = new Map<string, Buffer>();
  private trees = new Map<string, Map<string, File>>();
  private commits = new Map<string, Commit>();
  /** Branches and tags, such as "dana/my-store main". */
  private refs = new Map<string, string>();
  private made = 0;

  private nextSha = () => (++this.made).toString(16).padStart(40, "0");

  commit(repository: string, ref: string, files: Files) {
    const tree = this.nextSha();
    const entries = Object.entries(files).map(([path, content]): [string, File] => {
      const data = Buffer.from(content as string);
      this.blobs.set(blobSha(data), data);
      return [path, { mode: "100644", data }];
    });
    this.trees.set(tree, new Map(entries));
    const commit = this.nextSha();
    this.commits.set(commit, { tree, parents: [] });
    this.refs.set(`${repository} ${ref}`, commit);
  }

  release(version: string, notes: string, files: Files) {
    this.commit("DavidMarom/kolbo", `v${version}`, files);
    this.releases.push({ tag_name: `v${version}`, body: notes, draft: false, prerelease: false });
  }

  /** What is at the head of a branch now. */
  head(repository: string, ref: string) {
    const sha = this.refs.get(`${repository} ${ref}`)!;
    const commit = this.commits.get(sha)!;
    const files = [...this.trees.get(commit.tree)!].map(([path, { data }]) => [path, data]);
    return { sha, ...commit, files: Object.fromEntries(files) as Record<string, Buffer> };
  }

  fetch = async (input: string | URL | Request, init: RequestInit = {}): Promise<Response> => {
    const url = new URL(String(input instanceof Request ? input.url : input));
    const [, owner, name, ...rest] = url.pathname.split("/").slice(1).map(decodeURIComponent);
    const repository = `${owner}/${name}`;
    const path = rest.join("/");
    const method = init.method ?? "GET";
    const body = init.body ? JSON.parse(String(init.body)) : undefined;
    const sent = new Headers(init.headers).get("Authorization");
    const fail = (status: number, message: string) => Response.json({ message }, { status });

    if (sent && sent !== `Bearer ${this.token}`) return fail(401, "Bad credentials");
    if (this.limited && !sent) return fail(403, "API rate limit exceeded for 1.2.3.4.");
    const isOwn = repository === this.writable;
    if (!isOwn && repository !== "DavidMarom/kolbo") return fail(404, "Not Found");
    if (isOwn && !sent) return fail(404, "Not Found");
    if (method !== "GET" && !isOwn) return fail(403, "Resource not accessible");

    const [kind, sha = ""] = path.replace(/^git\//, "").split(/\/(.*)/);
    if (path === "releases") return Response.json(this.releases);
    if (method === "GET" && kind === "ref") {
      const commit = this.refs.get(`${repository} ${sha.replace(/^heads\//, "")}`);
      return commit ? Response.json({ object: { sha: commit } }) : fail(404, "Not Found");
    }
    if (method === "GET" && kind === "commits") {
      const tree = { sha: this.commits.get(sha)!.tree };
      return Response.json({ tree, committer: { date: new Date().toISOString() } });
    }
    if (method === "GET" && kind === "trees") {
      const commit = this.commits.get(this.refs.get(`${repository} ${sha}`) ?? sha);
      const files = this.trees.get(commit?.tree ?? sha);
      if (!files) return fail(404, "Not Found");
      const tree = [...files].map(([file, { mode, data }]) => {
        return { path: file, mode, type: "blob", sha: blobSha(data) };
      });
      return Response.json({ truncated: false, tree: [{ path: "src", type: "tree" }, ...tree] });
    }
    if (method === "GET" && kind === "blobs") {
      const data = this.blobs.get(sha);
      // GitHub breaks the text into lines.
      const content = data?.toString("base64").replace(/.{60}/g, "$&\n");
      return data ? Response.json({ content }) : fail(404, "Not Found");
    }
    if (method === "POST" && kind === "blobs") {
      const data = Buffer.from(body.content, body.encoding === "base64" ? "base64" : "utf8");
      this.blobs.set(blobSha(data), data);
      return Response.json({ sha: blobSha(data) }, { status: 201 });
    }
    if (method === "POST" && kind === "trees") {
      const files = new Map(this.trees.get(body.base_tree));
      for (const entry of body.tree) {
        if (entry.sha === null) {
          if (!files.delete(entry.path)) return fail(422, "GitRPC::BadObjectState");
          continue;
        }
        const data = entry.sha ? this.blobs.get(entry.sha) : Buffer.from(entry.content);
        if (!data) return fail(422, "tree.sha is not a valid blob");
        this.blobs.set(blobSha(data), data);
        files.set(entry.path, { mode: entry.mode, data });
      }
      const tree = this.nextSha();
      this.trees.set(tree, files);
      return Response.json({ sha: tree }, { status: 201 });
    }
    if (method === "POST" && kind === "commits") {
      const commit = this.nextSha();
      this.commits.set(commit, body);
      return Response.json({ sha: commit }, { status: 201 });
    }
    if (method === "PATCH" && kind === "refs") {
      this.beforePush();
      const ref = `${repository} ${sha.replace(/^heads\//, "")}`;
      if (this.commits.get(body.sha)!.parents[0] !== this.refs.get(ref)) {
        return fail(422, "Update is not a fast forward");
      }
      this.refs.set(ref, body.sha);
      return Response.json({});
    }
    throw new Error(`The stand-in for GitHub doesn't know ${method} ${url.pathname}.`);
  };
}
