// Checks that a Moltbook agent key works. Reads the key from the environment only.
import { readFileSync, existsSync } from "node:fs";

// Load .env by hand so the script needs no extra package.
if (existsSync(".env")) {
  for (const line of readFileSync(".env", "utf8").split("\n")) {
    const m = line.match(/^\s*([A-Z_][A-Z0-9_]*)\s*=\s*(.*?)\s*$/);
    if (m && process.env[m[1]] === undefined) process.env[m[1]] = m[2];
  }
}

const base = process.env.MOLTBOOK_BASE_URL || "https://www.moltbook.com/api/v1";
const key = process.env.MOLTBOOK_API_KEY;

if (!key) {
  console.log("NOT RUN: MOLTBOOK_API_KEY is not set.");
  process.exit(2);
}

const res = await fetch(`${base}/agents/status`, {
  headers: { Authorization: `Bearer ${key}` },
  redirect: "error", // a redirect can drop the Authorization header
});
const body = await res.text();
console.log(`GET ${base}/agents/status -> HTTP ${res.status}`);
console.log(body.replaceAll(key, "[redacted]"));
process.exit(res.ok ? 0 : 1);
