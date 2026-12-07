// Prints every idea, highest votes first.
const fs = require("node:fs");

function sortedIdeas(path) {
  const ideas = JSON.parse(fs.readFileSync(path, "utf8"));
  return ideas.slice().sort((a, b) => b.votes - a.votes);
}

function main(argv) {
  const path = argv[0] || "ideas.json";
  const i = argv.indexOf("--top");
  let top = Infinity;
  if (i !== -1) {
    top = Number(argv[i + 1]);
    if (!Number.isInteger(top) || top < 0) {
      console.error("--top requires a non-negative integer");
      process.exit(1);
    }
  }
  for (const { idea, votes } of sortedIdeas(path).slice(0, top)) {
    console.log(`${votes}\t${idea}`);
  }
}

module.exports = { sortedIdeas };

if (require.main === module) {
  main(process.argv.slice(2));
}
