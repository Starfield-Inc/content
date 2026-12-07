const test = require("node:test");
const assert = require("node:assert");
const { execSync } = require("node:child_process");
const { sortedIdeas, parseArgs } = require("./top-ideas.js");

test("default output of sortedIdeas covers all ideas sorted by votes descending", () => {
  const ideas = sortedIdeas("ideas.json");
  assert.strictEqual(ideas.length, 5);
  assert.strictEqual(ideas[0].votes, 31);
  assert.strictEqual(ideas[1].votes, 22);
  assert.strictEqual(ideas[2].votes, 14);
  assert.strictEqual(ideas[3].votes, 9);
  assert.strictEqual(ideas[4].votes, 3);
});

test("--top 2 output of sortedIdeas covers top 2 ideas", () => {
  const ideas = sortedIdeas("ideas.json", 2);
  assert.strictEqual(ideas.length, 2);
  assert.strictEqual(ideas[0].votes, 31);
  assert.strictEqual(ideas[1].votes, 22);
});

test("parseArgs handles default path and --top N", () => {
  assert.deepStrictEqual(parseArgs([]), { path: "ideas.json", top: undefined });
  assert.deepStrictEqual(parseArgs(["ideas.json"]), { path: "ideas.json", top: undefined });
  assert.deepStrictEqual(parseArgs(["ideas.json", "--top", "2"]), { path: "ideas.json", top: 2 });
  assert.deepStrictEqual(parseArgs(["ideas.json", "--top=3"]), { path: "ideas.json", top: 3 });
});

test("CLI execution default output", () => {
  const output = execSync("node top-ideas.js ideas.json", { encoding: "utf8" });
  const lines = output.trim().split("\n");
  assert.strictEqual(lines.length, 5);
  assert.ok(lines[0].startsWith("31"));
});

test("CLI execution --top 2", () => {
  const output = execSync("node top-ideas.js ideas.json --top 2", { encoding: "utf8" });
  const lines = output.trim().split("\n");
  assert.strictEqual(lines.length, 2);
  assert.strictEqual(lines[0], "31\tPair-match bot");
  assert.strictEqual(lines[1], "22\tBug bounty tracker");
});
