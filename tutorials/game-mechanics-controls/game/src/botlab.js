import { RULES } from './rules.js';
import { COURIER, PROBE_LEVELS, makeLevel, randomFrom } from './level.js';

const DT = 1000 / 60;
const JUMP_START = -100; // a vertical speed below this counts as a jump that started

const press = (o = {}) => ({ left: false, right: false, jump: false, ...o });
const overlaps = (a, b, margin) =>
  a.x < b.x + b.w - margin && a.x + a.w > b.x + margin && a.y < b.y + b.h - margin && a.y + a.h > b.y + margin;

// Runs the game one fixed step at a time with no rendering, so a run takes the same
// steps on every machine and at any speed.
export function createBotLab(game) {
  let clock = 0;

  function play({ level, bot, maxFrames = 1500, keepSamples = false }) {
    game.loop.sleep();
    game.scene.getScene('run').scene.restart({ level, bot });
    const samples = [];
    const violations = [];
    let jumps = 0;
    let maxX = 0;
    let wasRising = false;
    let pending = null;
    let scene;
    for (let f = 0; f < maxFrames; f++) {
      game.headlessStep(clock, DT);
      clock += DT;
      scene = game.scene.getScene('run');
      const b = scene.courier.body;
      const s = { f: scene.frame, x: b.x, y: b.y, vx: b.velocity.x, vy: b.velocity.y, ground: b.blocked.down || b.touching.down };
      if (keepSamples) samples.push(s);
      maxX = Math.max(maxX, b.x);
      const rising = s.vy < JUMP_START;
      if (rising && !wasRising) jumps += 1;
      wasRising = rising;
      if (scene.outcome) break;
      check(scene, s, violations, pending, (p) => (pending = p));
    }
    return { outcome: scene.outcome ?? 'timeout', frames: scene.frame, jumps, maxX: Math.round(maxX), violations, samples };
  }

  // Rules every frame must obey, whatever the mechanics code looks like.
  function check(scene, s, violations, pending, setPending) {
    const body = { x: s.x, y: s.y, w: COURIER.width, h: COURIER.height };
    if (Math.abs(s.vx) > RULES.runSpeed + 0.5) violations.push(`frame ${s.f}: speed ${s.vx.toFixed(1)} is over runSpeed`);
    if (s.vy > RULES.maxFallSpeed + 0.5) violations.push(`frame ${s.f}: falling at ${s.vy.toFixed(1)}, over maxFallSpeed`);
    for (const r of scene.level.roofs) {
      if (overlaps(body, { x: r.x, y: r.y, w: r.w, h: 1000 }, 3)) violations.push(`frame ${s.f}: courier is inside the roof at x ${r.x}`);
    }
    if (pending) violations.push(`frame ${pending.f}: touched a ${pending.what} and the run did not end`);
    let touching = null;
    for (const sp of scene.sparks.getChildren()) {
      const hb = sp.body;
      if (overlaps(body, { x: hb.x, y: hb.y, w: hb.width, h: hb.height }, 1)) touching = { f: s.f, what: 'spark' };
    }
    const g = scene.goal.body;
    if (overlaps(body, { x: g.x, y: g.y, w: g.width, h: g.height }, 1)) touching = { f: s.f, what: 'goal' };
    setPending(touching);
  }

  // ---- Rule checks: one fixed level and one scripted input each. ----

  const frames = (ms) => ms / DT;
  const plural = (n) => `${n} frame${n === 1 ? '' : 's'}`;
  const holdRight = () => press({ right: true });
  const jumpStarted = (samples, from, to) => samples.some((s) => s.f >= from && s.f <= to && s.vy < JUMP_START);

  function leftGroundFrame(samples) {
    return samples.find((s, i) => i > 5 && !s.ground && s.vy >= 0 && samples[i - 1].ground)?.f;
  }

  function coyote(late) {
    let leftAt = null;
    const bot = (scene) => {
      const b = scene.courier.body;
      if (leftAt === null && scene.frame > 5 && !(b.blocked.down || b.touching.down) && b.velocity.y >= 0) leftAt = scene.frame;
      return press({ right: true, jump: leftAt !== null && scene.frame >= leftAt + late && scene.frame < leftAt + late + 10 });
    };
    const run = play({ level: PROBE_LEVELS.ledge, bot, keepSamples: true, maxFrames: 200 });
    return { jumped: jumpStarted(run.samples, leftAt + late, leftAt + late + 3), late, leftAt };
  }

  function buffer(early) {
    const free = play({ level: PROBE_LEVELS.drop, bot: () => press(), keepSamples: true, maxFrames: 120 });
    const landAt = free.samples.find((s) => s.ground)?.f;
    const tapAt = landAt - early;
    const run = play({ level: PROBE_LEVELS.drop, bot: (scene) => press({ jump: scene.frame === tapAt }), keepSamples: true, maxFrames: 120 });
    return { jumped: jumpStarted(run.samples, landAt, landAt + 3), early, landAt };
  }

  const probes = [
    () => {
      const run = play({ level: PROBE_LEVELS.flat, bot: holdRight, keepSamples: true, maxFrames: 120 });
      const top = Math.max(...run.samples.map((s) => s.vx));
      const reach = run.samples.find((s) => s.vx >= 0.95 * RULES.runSpeed)?.f ?? Infinity;
      const limit = Math.ceil(frames((0.95 * RULES.runSpeed / RULES.runAccel) * 1000)) + 2;
      return { rule: 'top speed', ok: top >= RULES.runSpeed - 2 && reach <= limit,
        detail: `top ${top.toFixed(1)} px/s (rule ${RULES.runSpeed}), 95% after ${reach} frames (rule at most ${limit})` };
    },
    () => {
      const run = play({ level: PROBE_LEVELS.flat, bot: (s) => press({ right: s.frame <= 60 }), keepSamples: true, maxFrames: 120 });
      const stop = run.samples.find((s) => s.f > 60 && Math.abs(s.vx) < 5)?.f - 60;
      const limit = Math.ceil(frames((RULES.runSpeed / RULES.runDecel) * 1000)) + 2;
      return { rule: 'stops', ok: stop <= limit, detail: `stopped ${stop} frames after release (rule at most ${limit})` };
    },
    () => {
      const run = play({ level: PROBE_LEVELS.flat, bot: (s) => press({ jump: s.frame > 10 }), keepSamples: true, maxFrames: 90 });
      const startY = run.samples[9].y;
      const rise = startY - Math.min(...run.samples.map((s) => s.y));
      return { rule: 'jump height', ok: Math.abs(rise - RULES.jumpHeight) <= RULES.jumpHeight * 0.06,
        detail: `rose ${rise.toFixed(1)} px (rule ${RULES.jumpHeight} px, 6% allowed)` };
    },
    () => {
      const r = coyote(Math.max(1, Math.floor(frames(RULES.coyoteMs)) - 2));
      return { rule: 'coyote time, inside', ok: r.jumped, detail: `jump pressed ${plural(r.late)} after leaving the edge: ${r.jumped ? 'jumped' : 'no jump'}` };
    },
    () => {
      const r = coyote(Math.ceil(frames(RULES.coyoteMs)) + 3);
      return { rule: 'coyote time, outside', ok: !r.jumped, detail: `jump pressed ${plural(r.late)} after leaving the edge: ${r.jumped ? 'jumped' : 'no jump'}` };
    },
    () => {
      const r = buffer(Math.max(1, Math.floor(frames(RULES.jumpBufferMs)) - 2));
      return { rule: 'jump buffer, inside', ok: r.jumped, detail: `jump tapped ${plural(r.early)} before landing: ${r.jumped ? 'jumped on landing' : 'no jump'}` };
    },
    () => {
      const r = buffer(Math.ceil(frames(RULES.jumpBufferMs)) + 4);
      return { rule: 'jump buffer, outside', ok: !r.jumped, detail: `jump tapped ${plural(r.early)} before landing: ${r.jumped ? 'jumped on landing' : 'no jump'}` };
    },
    () => {
      const run = play({ level: PROBE_LEVELS.spark, bot: holdRight, maxFrames: 300 });
      return { rule: 'spark is a hit', ok: run.outcome === 'hit', detail: `ran into a spark: ${run.outcome}` };
    },
    () => {
      const run = play({ level: PROBE_LEVELS.goal, bot: holdRight, maxFrames: 300 });
      return { rule: 'goal ends the run', ok: run.outcome === 'goal', detail: `ran into the goal: ${run.outcome}` };
    },
    () => {
      const run = play({ level: PROBE_LEVELS.ledge, bot: holdRight, maxFrames: 300 });
      return { rule: 'gap is a fall', ok: run.outcome === 'fell', detail: `ran off the edge: ${run.outcome}` };
    }
  ];

  // ---- Seeded bots: the level and every bot choice come from the seed. ----

  // Runs right and jumps near each roof edge and each spark. Its timing is off by a
  // few frames, the way a person's is: from 6 frames before its back foot leaves the
  // roof to 3 frames after, when only coyote time can save it.
  function runnerBot(level, rand) {
    const step = RULES.runSpeed / 60;
    const edgeLead = level.roofs.map(() => Math.round(-3 + rand() * 9) * step + 0.01);
    const sparkLead = level.sparks.map(() => 30 + rand() * 40);
    let holdUntil = -1;
    let jumping = false;
    const used = new Set();
    const jump = (key, frame) => {
      used.add(key);
      holdUntil = frame + 14;
      jumping = true;
    };
    return (scene) => {
      const b = scene.courier.body;
      const front = b.x + COURIER.width;
      const ground = b.blocked.down || b.touching.down;
      if (ground && scene.frame > holdUntil) jumping = false;
      const i = Math.max(0, level.roofs.findLastIndex((r) => r.x <= b.x + COURIER.width / 2));
      const edge = level.roofs[i].x + level.roofs[i].w;
      // A person waits until they land before planning the next jump.
      if (!jumping && !used.has(`r${i}`) && i < level.roofs.length - 1 && edge - b.x <= edgeLead[i]) jump(`r${i}`, scene.frame);
      level.sparks.forEach((sp, k) => {
        const d = sp.x - 8 - front;
        if (ground && !jumping && !used.has(`s${k}`) && d > 0 && d <= sparkLead[k]) jump(`s${k}`, scene.frame);
      });
      return press({ right: true, jump: scene.frame <= holdUntil });
    };
  }

  // Presses things at random. It does not try to win; it looks for frames that break a rule.
  function masherBot(_level, rand) {
    let mode = 'right';
    let until = 0;
    return (scene) => {
      if (scene.frame >= until) {
        const r = rand();
        mode = r < 0.6 ? 'right' : r < 0.75 ? 'left' : 'idle';
        until = scene.frame + 10 + Math.floor(rand() * 30);
      }
      return press({ left: mode === 'left', right: mode === 'right', jump: rand() < 0.05 });
    };
  }

  function seeded(seed) {
    const level = makeLevel(seed);
    const runner = play({ level, bot: runnerBot(level, randomFrom(seed * 2 + 1)) });
    const masher = play({ level, bot: masherBot(level, randomFrom(seed * 2 + 2)), maxFrames: 900 });
    const widest = Math.max(...level.roofs.slice(1).map((r, i) => r.x - (level.roofs[i].x + level.roofs[i].w)));
    const strip = ({ samples, ...rest }) => rest;
    return { seed, widestGap: widest, runner: strip(runner), masher: strip(masher) };
  }

  return {
    rules: RULES,
    probes: () => probes.map((p) => p()),
    seeded: (from, to) => Array.from({ length: to - from + 1 }, (_, i) => seeded(from + i))
  };
}
