export const VIEW = { width: 800, height: 450 };
export const COURIER = { width: 20, height: 32 };
export const SPARK = { size: 16, hitbox: 10 };
export const FALL_LINE = VIEW.height + 60;
export const GOAL_HEIGHT = 160;

// Small seeded random generator (mulberry32). Same seed, same numbers, on every machine.
export function randomFrom(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const between = (rand, lo, hi) => Math.round(lo + rand() * (hi - lo));

// A level is plain data: roofs are rectangles from their top edge down past the screen.
// Gaps are 48 to 140 px wide and a roof is at most 60 px higher than the one before.
// A spark sits 200 px in from the start of a wide roof, so a courier who lands has room to jump it.
export function makeLevel(seed) {
  const rand = randomFrom(seed);
  const roofs = [{ x: 0, y: 330, w: 320 }];
  const sparks = [];
  for (let i = 0; i < 10; i++) {
    const prev = roofs[roofs.length - 1];
    const x = prev.x + prev.w + between(rand, 48, 140);
    const y = Math.min(390, Math.max(270, prev.y + between(rand, -60, 60)));
    const w = between(rand, 160, 380);
    roofs.push({ x, y, w });
    if (w >= 340 && rand() < 0.6) sparks.push({ x: x + 200, y: y - SPARK.size / 2 });
  }
  const last = roofs[roofs.length - 1];
  const goal = { x: last.x + last.w - 40, y: last.y - GOAL_HEIGHT / 2 };
  return { seed, roofs, sparks, goal, start: { x: 60, y: roofs[0].y - COURIER.height / 2 }, width: last.x + last.w };
}

// Fixed levels for the rule checks in the bot harness.
export const PROBE_LEVELS = {
  flat: { roofs: [{ x: 0, y: 330, w: 3000 }], sparks: [], goal: { x: 2960, y: 250 }, start: { x: 60, y: 314 }, width: 3000 },
  ledge: { roofs: [{ x: 0, y: 330, w: 300 }, { x: 700, y: 330, w: 300 }], sparks: [], goal: { x: 960, y: 250 }, start: { x: 60, y: 314 }, width: 1000 },
  drop: { roofs: [{ x: 0, y: 330, w: 1000 }], sparks: [], goal: { x: 960, y: 250 }, start: { x: 200, y: 120 }, width: 1000 },
  spark: { roofs: [{ x: 0, y: 330, w: 1000 }], sparks: [{ x: 400, y: 322 }], goal: { x: 960, y: 250 }, start: { x: 60, y: 314 }, width: 1000 },
  goal: { roofs: [{ x: 0, y: 330, w: 600 }], sparks: [], goal: { x: 400, y: 250 }, start: { x: 60, y: 314 }, width: 600 }
};
