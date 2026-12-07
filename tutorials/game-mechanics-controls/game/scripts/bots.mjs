// Plays Lantern Run with bots in Chrome and prints what happened.
// node scripts/bots.mjs [--seeds 1-200] [--set rule:value,...] [--sweep rule:v1,v2,...] [--probes-only]
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { startGame } from './browser.mjs';

const args = process.argv.slice(2);
const opt = (name, fallback) => (args.includes(name) ? args[args.indexOf(name) + 1] : fallback);
const [from, to] = opt('--seeds', '1-200').split('-').map(Number);
const set = opt('--set', '');
const sweep = opt('--sweep', '');
const probesOnly = args.includes('--probes-only');

const game = await startGame();
const open = (setting) => game.open(`bots${setting ? `&set=${setting}` : ''}`, () => window.botlab && window.lantern?.state());

const pad = (v, n) => String(v).padEnd(n);
const count = (runs, key) => {
  const c = { goal: 0, fell: 0, hit: 0, timeout: 0 };
  for (const r of runs) c[r[key].outcome] += 1;
  return Object.entries(c).map(([k, v]) => `${k} ${v}`).join('   ');
};

async function report(setting) {
  const page = await open(setting);
  const rules = await page.evaluate(() => window.botlab.rules);
  console.log(`Rules: ${Object.entries(rules).map(([k, v]) => `${k} ${v}`).join(', ')}`);
  const probes = await page.evaluate(() => window.botlab.probes());
  console.log('\nRule checks (fixed test levels)');
  for (const p of probes) console.log(`  ${p.ok ? 'PASS' : 'FAIL'}  ${pad(p.rule, 22)}${p.detail}`);
  let failed = probes.filter((p) => !p.ok).length;
  if (!probesOnly) {
    const started = Date.now();
    const runs = await page.evaluate(([a, b]) => window.botlab.seeded(a, b), [from, to]);
    const secs = ((Date.now() - started) / 1000).toFixed(1);
    const breaks = runs.flatMap((r) => [...r.runner.violations, ...r.masher.violations].map((v) => `seed ${r.seed}: ${v}`));
    const lost = runs.filter((r) => r.runner.outcome !== 'goal');
    console.log(`\nSeeded runs: seeds ${from}-${to}, 2 bots per seed, ${runs.length * 2} runs in ${secs} s`);
    console.log(`  runner bot   ${count(runs, 'runner')}`);
    console.log(`  masher bot   ${count(runs, 'masher')}`);
    console.log(`  frames that broke a rule: ${breaks.length}`);
    for (const b of breaks.slice(0, 5)) console.log(`    ${b}`);
    console.log('\n  seed  widest gap  runner                 masher');
    for (const r of runs.slice(0, 5)) {
      console.log(`  ${pad(r.seed, 6)}${pad(`${r.widestGap} px`, 12)}${pad(`${r.runner.outcome} at frame ${r.runner.frames}`, 23)}${r.masher.outcome} at frame ${r.masher.frames}`);
    }
    if (lost.length) {
      console.log(`\n  The runner bot did not reach the goal on ${lost.length} seeds. First ones:`);
      for (const r of lost.slice(0, 5)) console.log(`    seed ${r.seed}: ${r.runner.outcome} at x ${r.runner.maxX}, widest gap ${r.widestGap} px`);
    }
    const hash = createHash('sha256').update(JSON.stringify(runs)).digest('hex').slice(0, 16);
    mkdirSync('results', { recursive: true });
    const file = `results/seeds-${from}-${to}${setting ? `-${setting.replace(/[:,]/g, '_')}` : ''}.json`;
    const before = existsSync(file) ? readFileSync(file, 'utf8') : null;
    writeFileSync(file, JSON.stringify(runs, null, 1));
    console.log(`\nResults hash ${hash}, saved to ${file}`);
    if (before === null) console.log('No earlier run of these seeds was saved, so there is nothing to compare yet.');
    else if (before === readFileSync(file, 'utf8')) console.log(`Same as the last saved run: yes, all ${runs.length * 2} runs match frame for frame.`);
    else {
      console.log('Same as the last saved run: NO. Something in the game is not deterministic.');
      failed += 1;
    }
    failed += breaks.length + lost.length;
  }
  await page.close();
  return failed;
}

async function sweepRule() {
  const [rule, values] = sweep.split(':');
  console.log(`Sweep of ${rule}, seeds ${from}-${to}, runner bot only counts here`);
  for (const value of values.split(',')) {
    const page = await open(`${rule}:${value}`);
    const probes = await page.evaluate(() => window.botlab.probes());
    const runs = await page.evaluate(([a, b]) => window.botlab.seeded(a, b), [from, to]);
    const goals = runs.filter((r) => r.runner.outcome === 'goal').length;
    const fails = probes.filter((p) => !p.ok).map((p) => p.rule);
    console.log(`  ${rule} ${pad(value, 6)} runner reached the goal on ${pad(`${goals}/${runs.length}`, 8)} seeds, rule checks ${probes.length - fails.length}/${probes.length}${fails.length ? ` (failed: ${fails.join(', ')})` : ''}`);
    await page.close();
  }
  return 0;
}

let failed = 0;
try {
  failed = sweep ? await sweepRule() : await report(set);
  if (!sweep) console.log(failed ? `\nRESULT: FAIL (${failed} problems)` : '\nRESULT: PASS');
} finally {
  await game.close();
}
process.exit(failed ? 1 : 0);
