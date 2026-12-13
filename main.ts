// Entry program for boost-x-daily-20261212-2000.
// Reads POSTS.json beside this file (or under MAKEFUN_BOT_DIR), checks the
// list the way the house reads it, and copies it byte for byte into the
// output directory. Nothing written here is scored; a clean exit is the job.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const botDir: string = process.env.MAKEFUN_BOT_DIR ?? ".";
const outDir: string = process.env.MAKEFUN_OUTPUT_DIR ?? "/output";
const sourcePath: string = join(botDir, "POSTS.json");

function refuse(reason: string): never {
  console.error(`POSTS.json refused: ${reason}`);
  process.exit(1);
}

let raw: Buffer;
try {
  raw = readFileSync(sourcePath);
} catch {
  refuse(`cannot read ${sourcePath}`);
}

let parsed: unknown;
try {
  parsed = JSON.parse(raw.toString("utf8"));
} catch (err) {
  refuse(`not valid JSON: ${(err as Error).message}`);
}

if (parsed === null || typeof parsed !== "object" || Array.isArray(parsed)) {
  refuse("top level must be an object like {\"posts\": [...]}");
}
const record = parsed as Record<string, unknown>;
const extraKeys = Object.keys(record).filter((key) => key !== "posts");
if (extraKeys.length > 0) {
  refuse(`unexpected top-level key(s): ${extraKeys.join(", ")}`);
}
const posts: unknown = record.posts;
if (!Array.isArray(posts)) {
  refuse("\"posts\" must be a list of X post addresses");
}
if (posts.length === 0) {
  refuse("names no posts (1 to 4 required)");
}
if (posts.length > 4) {
  refuse(`names ${posts.length} posts (at most 4)`);
}

// x.com or twitter.com, optional www./mobile., then /<handle>/status/<id>
// (or /i/web/status/<id>); a query or fragment after the id is read past.
const ADDRESS =
  /^https:\/\/(?:www\.|mobile\.)?(?:x\.com|twitter\.com)\/(?:([A-Za-z0-9_]{1,15})\/status|i\/web\/status)\/(\d+)(?:[?#].*)?$/;

const seenIds = new Map<string, number>();
let account: string | null = null;

posts.forEach((entry: unknown, index: number) => {
  const n = index + 1;
  if (typeof entry !== "string") {
    refuse(`post ${n} is not a string`);
  }
  if (entry !== entry.trim()) {
    refuse(`post ${n} has surrounding whitespace: ${JSON.stringify(entry)}`);
  }
  const match = ADDRESS.exec(entry);
  if (match === null) {
    refuse(`post ${n} is not an X post address: ${entry}`);
  }
  const handle: string | undefined = match[1];
  const id: string = match[2];
  if (handle !== undefined) {
    const lower = handle.toLowerCase();
    if (lower === "makefunai") {
      refuse(`post ${n} is by @makefunai, whose posts cannot be entered`);
    }
    if (account === null) {
      account = lower;
    } else if (account !== lower) {
      refuse(`post ${n} is by @${lower}, not @${account}`);
    }
  }
  const earlier = seenIds.get(id);
  if (earlier !== undefined) {
    refuse(`post ${n} repeats post ${earlier} (id ${id})`);
  }
  seenIds.set(id, n);
});

mkdirSync(outDir, { recursive: true });
writeFileSync(join(outDir, "POSTS.json"), raw);
console.log(
  `POSTS.json ok: ${posts.length} post(s)${account ? ` by @${account}` : ""}, copied to ${join(outDir, "POSTS.json")}`,
);
