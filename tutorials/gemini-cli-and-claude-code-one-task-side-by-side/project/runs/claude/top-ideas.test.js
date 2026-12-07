const test = require("node:test");
const assert = require("node:assert");
const { execFileSync } = require("node:child_process");
const path = require("node:path");

const script = path.join(__dirname, "top-ideas.js");
const ideas = path.join(__dirname, "ideas.json");
const run = (...args) =>
  execFileSync("node", [script, ideas, ...args], { encoding: "utf8" }).trim().split("\n");

test("default output lists every idea, highest votes first", () => {
  assert.deepStrictEqual(run(), [
    "31\tPair-match bot",
    "22\tBug bounty tracker",
    "14\tHackathon scoreboard",
    "9\tDemo recorder",
    "3\tLunch picker",
  ]);
});

test("--top 2 prints only the two most-voted ideas", () => {
  assert.deepStrictEqual(run("--top", "2"), [
    "31\tPair-match bot",
    "22\tBug bounty tracker",
  ]);
});
