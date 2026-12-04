// Runs the validator and the fallback generator in Node, with no model and no browser.
import { STARTER_LEVEL, validateLevel, fallbackLevel } from "../src/level.js";

const show = (name, rows) => {
  const check = validateLevel(rows);
  console.log(`${name}: ${check.ok ? `can be finished, ${check.path.length} stops on the way` : check.problems.join("; ")}`);
  console.log(rows.join("\n") + "\n");
};

show("starter level", STARTER_LEVEL);
// The same level with the middle roof removed: the gap is now too wide to jump.
show("starter level, middle roof removed", STARTER_LEVEL.map((r) => r.slice(0, 10) + r.slice(10, 15).replace(/#/g, ".") + r.slice(15)));
show("fallback seed 7", fallbackLevel(7));

let failed = 0;
for (let seed = 1; seed <= 1000; seed++) if (!validateLevel(fallbackLevel(seed)).ok) failed++;
console.log(`fallback seeds 1 to 1000: ${1000 - failed} can be finished, ${failed} cannot`);
