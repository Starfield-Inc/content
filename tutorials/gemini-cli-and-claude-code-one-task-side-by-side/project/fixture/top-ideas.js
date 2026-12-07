// Prints every idea, highest votes first.
const fs = require("node:fs");

function sortedIdeas(path) {
  const ideas = JSON.parse(fs.readFileSync(path, "utf8"));
  return ideas.slice().sort((a, b) => b.votes - a.votes);
}

function main(argv) {
  const path = argv[0] || "ideas.json";
  for (const { idea, votes } of sortedIdeas(path)) {
    console.log(`${votes}\t${idea}`);
  }
}

module.exports = { sortedIdeas };

if (require.main === module) {
  main(process.argv.slice(2));
}
