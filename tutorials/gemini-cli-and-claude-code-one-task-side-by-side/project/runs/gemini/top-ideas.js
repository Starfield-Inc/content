// Prints ideas, highest votes first, optionally limited by --top N.
const fs = require("node:fs");

function sortedIdeas(path, topOrOptions) {
  const ideas = JSON.parse(fs.readFileSync(path, "utf8"));
  const sorted = ideas.slice().sort((a, b) => b.votes - a.votes);

  let top;
  if (typeof topOrOptions === "number") {
    top = topOrOptions;
  } else if (topOrOptions && typeof topOrOptions === "object" && typeof topOrOptions.top === "number") {
    top = topOrOptions.top;
  }

  if (top !== undefined && !isNaN(top)) {
    return sorted.slice(0, top);
  }
  return sorted;
}

function parseArgs(argv) {
  let path = "ideas.json";
  let top = undefined;

  let args = [...argv];
  if (args.length > 0 && !args[0].startsWith("--")) {
    path = args.shift();
  }

  for (let i = 0; i < args.length; i++) {
    const arg = args[i];
    if (arg === "--top") {
      const next = args[i + 1];
      if (next !== undefined) {
        top = parseInt(next, 10);
        i++;
      }
    } else if (arg.startsWith("--top=")) {
      top = parseInt(arg.split("=")[1], 10);
    }
  }
  return { path, top };
}

function main(argv) {
  const { path, top } = parseArgs(argv);
  for (const { idea, votes } of sortedIdeas(path, top)) {
    console.log(`${votes}\t${idea}`);
  }
}

module.exports = { sortedIdeas, parseArgs };

if (require.main === module) {
  main(process.argv.slice(2));
}
