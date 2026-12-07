// A level is a text map: ROWS lines of COLS characters.
//   #  rooftop (solid)    .  air    S  courier start    E  lantern post (exit)
// This file has no browser or Phaser code, so Node can run it for tests.

export const COLS = 32;
export const ROWS = 8;

// How far the validator assumes the courier can jump, in tiles.
// The game's physics reach a little further, so a level that passes here can be finished.
const MAX_ACROSS = { 0: 4, 1: 4, 2: 3, 3: 2 }; // rows up -> tiles across
const MAX_UP = 3;
const MAX_ACROSS_DOWN = 4;

// Find the map rows in a model reply. Models add fences, labels and chatter around the map.
export function extractMap(reply) {
  return reply
    .split("\n")
    .map((line) => line.trim().replace(/^`+|`+$/g, ""))
    .filter((line) => /^[#.SE]{8,}$/.test(line));
}

// Small models miscount characters. Fix only the shape: cut or pad each row to COLS,
// keep the first ROWS rows and add empty sky on top if there are too few.
// S and E that float in the air drop down until they land, like the courier would.
// Whether the level can be finished is still up to validateLevel.
export function fitMap(rows) {
  const sized = rows.map((r) => r.slice(0, COLS).padEnd(COLS, "."));
  const sky = Array(Math.max(0, ROWS - sized.length)).fill(".".repeat(COLS));
  const grid = [...sky, ...sized.slice(0, ROWS)].map((r) => [...r]);
  for (const ch of ["S", "E"]) {
    const y = grid.findIndex((r) => r.includes(ch));
    if (y < 0) continue;
    const x = grid[y].indexOf(ch);
    let to = y;
    while (to + 1 < ROWS && grid[to + 1][x] === ".") to++;
    grid[y][x] = ".";
    grid[to][x] = ch;
  }
  return grid.map((r) => r.join(""));
}

// Check a map and return { ok, problems, path }. path is the list of standing cells the courier visits.
export function validateLevel(rows) {
  const problems = [];
  if (rows.length !== ROWS) problems.push(`has ${rows.length} rows, needs ${ROWS}`);
  const bad = rows.findIndex((r) => r.length !== COLS);
  if (bad >= 0) problems.push(`row ${bad + 1} is ${rows[bad].length} wide, needs ${COLS}`);
  const count = (ch) => rows.join("").split(ch).length - 1;
  if (count("S") !== 1) problems.push(`has ${count("S")} S, needs 1`);
  if (count("E") !== 1) problems.push(`has ${count("E")} E, needs 1`);
  if (problems.length) return { ok: false, problems, path: [] };

  const solid = (x, y) => y >= 0 && y < ROWS && x >= 0 && x < COLS && rows[y][x] === "#";
  const open = (x, y) => x >= 0 && x < COLS && y >= 0 && y < ROWS && !solid(x, y);
  const standing = (x, y) => open(x, y) && solid(x, y + 1);
  const find = (ch) => {
    const y = rows.findIndex((r) => r.includes(ch));
    return { x: rows[y].indexOf(ch), y };
  };
  const start = find("S");
  const exit = find("E");
  if (!standing(start.x, start.y)) problems.push("S is not standing on a roof");
  if (!standing(exit.x, exit.y)) problems.push("E is not standing on a roof");
  if (problems.length) return { ok: false, problems, path: [] };

  // Breadth-first search over the cells the courier can stand on.
  const key = (x, y) => `${x},${y}`;
  const from = new Map([[key(start.x, start.y), null]]);
  const queue = [start];
  while (queue.length) {
    const cur = queue.shift();
    if (cur.x === exit.x && cur.y === exit.y) {
      const path = [];
      for (let k = key(cur.x, cur.y); k; k = from.get(k)) path.unshift(k);
      return { ok: true, problems: [], path };
    }
    for (const next of moves(cur, open, standing)) {
      const k = key(next.x, next.y);
      if (!from.has(k)) {
        from.set(k, key(cur.x, cur.y));
        queue.push(next);
      }
    }
  }
  return { ok: false, problems: [`no way from S to E (${from.size} cells reachable)`], path: [] };
}

function moves({ x, y }, open, standing) {
  const out = [];
  for (const dx of [-1, 1]) {
    if (!open(x + dx, y)) continue;
    // Walk off the edge and fall to the first roof below. No roof means a pit.
    let fy = y;
    while (open(x + dx, fy) && !standing(x + dx, fy)) fy++;
    if (standing(x + dx, fy)) out.push({ x: x + dx, y: fy });
  }
  for (let ty = 0; ty < ROWS; ty++) {
    const up = y - ty;
    if (up > MAX_UP) continue;
    const across = up >= 0 ? MAX_ACROSS[up] : MAX_ACROSS_DOWN;
    for (let tx = x - across; tx <= x + across; tx++) {
      if ((tx === x && ty === y) || !standing(tx, ty)) continue;
      if (clearArc(x, y, tx, ty, open)) out.push({ x: tx, y: ty });
    }
  }
  return out;
}

// The jump goes up from the start, across one row above the higher cell, then down to the target.
function clearArc(x, y, tx, ty, open) {
  const peak = Math.min(y, ty) - 1;
  for (let r = y - 1; r >= peak; r--) if (!open(x, r)) return false;
  for (let c = Math.min(x, tx); c <= Math.max(x, tx); c++) if (!open(c, peak)) return false;
  for (let r = peak; r < ty; r++) if (!open(tx, r)) return false;
  return true;
}

// Seeded fallback. Same seed, same level, and every level it makes can be finished.
export function fallbackLevel(seed) {
  const rand = mulberry32(seed);
  const pick = (lo, hi) => lo + Math.floor(rand() * (hi - lo + 1));
  const grid = Array.from({ length: ROWS }, () => Array(COLS).fill("."));
  let x = 0;
  let top = pick(4, 6);
  const roofs = [];
  while (x < COLS) {
    const width = Math.min(pick(3, 7), COLS - x);
    for (let c = x; c < x + width; c++) for (let r = top; r < ROWS; r++) grid[r][c] = "#";
    roofs.push({ x, width, top });
    const next = Math.max(3, Math.min(6, top + pick(-2, 2)));
    x += width + pick(1, top - next >= 2 ? 2 : 3);
    top = next;
  }
  const first = roofs[0];
  const last = roofs[roofs.length - 1];
  grid[first.top - 1][first.x] = "S";
  grid[last.top - 1][last.x + last.width - 1] = "E";
  return grid.map((r) => r.join(""));
}

function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// The hand-made starter level, used before any model is involved.
export const STARTER_LEVEL = [
  "................................",
  "................................",
  "...........................E....",
  "......................#######...",
  "S.........#####.......#######...",
  "#######...#####...###.#######...",
  "#######...#####...###.#######..#",
  "#######...#####...###.#######..#",
];
