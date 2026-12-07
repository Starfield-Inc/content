// Opens the game in Chrome, optionally talks to Wren, prints the game's log and saves a screenshot.
// Usage: node scripts/play.mjs "<query string>" <screenshot.png> [line to say ...]
import { mkdirSync } from "node:fs";
import { dirname } from "node:path";
import { openChrome, BASE } from "./browser.mjs";
import { followPath } from "./bot.mjs";
import { validateLevel } from "../src/level.js";

const [query, shot, ...lines] = process.argv.slice(2);
const { context, page } = await openChrome();
const hosts = new Map();
context.on("request", (req) => {
  const url = new URL(req.url());
  const host = url.host;
  if (url.protocol.startsWith("http") && host !== "127.0.0.1:5143") hosts.set(host, (hosts.get(host) ?? 0) + 1);
});
await page.goto(`${BASE}/?${query}`);
const t0 = Date.now();
await page.waitForFunction(() => ["playing", "error"].includes(window.lantern?.status), null, { timeout: 1_800_000 });
console.log(`game ready after ${((Date.now() - t0) / 1000).toFixed(1)} s`);

for (const line of lines) {
  await page.fill("#say", line);
  await page.press("#say", "Enter");
  await page.waitForFunction(() => window.lantern.status === "playing" && window.lantern.lastReply, null, { timeout: 120_000 });
  await page.evaluate(() => (window.lantern.lastReply = null));
}
let bot = "";
if (!lines.length) {
  const rows = await page.evaluate(() => window.lantern.rows);
  bot = `bot following the validator's path: ${await followPath(page, validateLevel(rows).path)}`;
}

const state = await page.evaluate(() => window.lantern);
for (const line of state.log) console.log(line);
console.log(`level source: ${state.source}`);
if (state.rows) console.log(`level on screen:\n${state.rows.join("\n")}`);
if (bot) console.log(bot);
console.log(`requests to other sites: ${[...hosts].map(([h, n]) => `${h} (${n})`).join(", ") || "none"}`);
mkdirSync(dirname(shot), { recursive: true });
await page.screenshot({ path: shot });
console.log(`saved ${shot}`);
await context.close();
process.exit(state.status === "error" ? 1 : 0);
