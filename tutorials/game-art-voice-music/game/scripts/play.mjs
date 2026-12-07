// Opens the built game in Chrome with Playwright and prints what the page reports.
//   node scripts/play.mjs sfx     render the four sound effects and screenshot their waveforms
//   node scripts/play.mjs scene   play Lantern Run to the lantern and print every sound it started
//   node scripts/play.mjs sprites show the made sprites, and the transparent-background mistake, on a checkerboard
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync } from 'node:fs';
import net from 'node:net';
import { chromium } from 'playwright';

const mode = process.argv[2];
const PORT = 5144;
const BASE = `http://127.0.0.1:${PORT}/`;

function waitForPort(ms) {
  const end = Date.now() + ms;
  return new Promise((resolve, reject) => {
    const tryOnce = () => {
      const s = net.connect(PORT, '127.0.0.1', () => { s.end(); resolve(); });
      s.on('error', () => (Date.now() > end ? reject(new Error(`nothing on port ${PORT}`)) : setTimeout(tryOnce, 200)));
    };
    tryOnce();
  });
}

const server = mode === 'sprites' ? null : spawn('npx', ['vite', 'preview', '--host', '127.0.0.1', '--port', String(PORT), '--strictPort'],
  { stdio: 'ignore', detached: true });
const browser = await chromium.launch({ channel: 'chrome' });
let failed = false;
try {
  if (server) await waitForPort(20000);
  const page = await browser.newPage({ viewport: { width: 960, height: 540 }, deviceScaleFactor: 2 });
  page.on('pageerror', (e) => { console.log('page error:', e.message); failed = true; });
  mkdirSync('shots', { recursive: true });

  if (mode === 'sprites') {
    const files = [['../assets/raw/courier-naive.png', 'asked for a transparent background'],
      ...['courier', 'lantern', 'rooftop', 'skyline'].map((n) => [`public/assets/sprites/${n}.png`, n])];
    const cells = files.filter(([f]) => existsSync(f)).map(([f, label]) =>
      `<figure><img src="data:image/png;base64,${readFileSync(f).toString('base64')}"><figcaption>${label}</figcaption></figure>`);
    await page.setViewportSize({ width: 1280, height: 300 });
    await page.setContent(`<style>body{margin:0;padding:16px;display:flex;gap:16px;align-items:end;font:14px system-ui;
      background:repeating-conic-gradient(#bbb 0 25%,#eee 0 50%) 0 0/20px 20px}
      figure{margin:0;text-align:center} img{height:200px;image-rendering:pixelated}
      figcaption{background:#fff;padding:2px 6px;margin-top:6px}</style>${cells.join('')}`);
    for (const [f, label] of files) console.log(`${existsSync(f) ? 'shown' : 'missing'}  ${f.replaceAll('../', '')}  (${label})`);
    await page.screenshot({ path: 'shots/sprites.png' });
    console.log('saved shots/sprites.png');
  } else if (mode === 'sfx') {
    await page.setViewportSize({ width: 820, height: 380 });
    await page.goto(BASE + 'sfx.html');
    const report = await page.waitForFunction(() => window.__sfxReport).then((h) => h.jsonValue());
    for (const r of report) {
      console.log(`${r.name.padEnd(7)} ${r.seconds.toFixed(3)} s  ${r.sampleRate} Hz  peak ${r.peak.toFixed(3)}  RMS ${r.rms.toFixed(3)}`);
      if (r.peak === 0) failed = true;
    }
    await page.screenshot({ path: 'shots/sfx.png' });
    console.log('saved shots/sfx.png');
  } else if (mode === 'scene') {
    console.log(`Chrome ${browser.version()}`);
    await page.goto(BASE);
    await page.waitForFunction(() => window.__game?.scene.scenes[0]?.courier);
    const loaded = await page.evaluate(() => {
      const s = window.__game.scene.scenes[0];
      const img = (k) => { const src = s.textures.get(k).source[0]; return `${k} ${src.width}x${src.height}`; };
      const snd = (k) => `${k} ${s.cache.audio.get(k).duration.toFixed(2)} s at ${s.cache.audio.get(k).sampleRate} Hz`;
      return [...['skyline', 'rooftop', 'courier', 'lantern'].map(img),
        ...['music', 'line-lamplighter', 'line-dispatcher'].map(snd), `audio context ${s.sound.context.sampleRate} Hz`];
    });
    loaded.forEach((l) => console.log('loaded', l));

    await page.keyboard.press('ArrowRight');
    await page.keyboard.down('ArrowRight');
    let shot = false;
    // Jump when the courier is near the end of a roof, like a player would.
    const edges = await page.evaluate(() => window.__roofs.map((r) => r.x + r.w));
    for (let i = 0; i < 600; i++) {
      const c = await page.evaluate(() => {
        const s = window.__game.scene.scenes[0];
        return { x: s.courier.x, grounded: s.courier.body.blocked.down };
      });
      if (c.grounded && edges.some((e) => e - c.x > 0 && e - c.x < 70)) {
        await page.keyboard.down('ArrowUp');
        await page.waitForTimeout(80);
        await page.keyboard.up('ArrowUp');
      }
      if (!shot && c.x > 1640) {
        await page.screenshot({ path: 'shots/scene.png' });
        shot = true;
      }
      if (await page.evaluate(() => window.__played.some((p) => p.key === 'dispatcher.wav'))) break;
      await page.waitForTimeout(30);
    }
    await page.keyboard.up('ArrowRight');
    await page.waitForTimeout(400);
    const played = await page.evaluate(() => window.__played);
    console.log('\nplayed-event log from the page:');
    for (const p of played) {
      const extra = [p.seconds && `${p.seconds} s`, p.loop && 'loop'].filter(Boolean).join(', ');
      console.log(`  t=${p.audioTime.toFixed(2)} s  ${p.state.padEnd(9)} ${p.what.padEnd(5)} ${p.key.padEnd(16)} ${extra.padEnd(12)} level after 300 ms ${p.levelAfter300ms}`);
    }
    const now = await page.evaluate(() => window.__game.scene.scenes[0].status());
    console.log(`\nat the end: audio context ${now.context}, clock ${now.audioTime} s, output level ${now.level}`);
    console.log(`music playing: ${now.musicPlaying}, position ${now.musicPosition} s, loop: ${now.musicLoops}`);
    const kinds = new Set(played.map((p) => p.what));
    const heard = played.filter((p) => p.levelAfter300ms > 0.001).length;
    console.log(`\nkinds played: ${[...kinds].sort().join(', ')}; events with sound at the output: ${heard} of ${played.length}`);
    console.log(`lantern picked up: ${played.some((p) => p.key === 'dispatcher.wav')}; screenshot taken: ${shot}`);
    if (!['music', 'voice', 'sfx'].every((k) => kinds.has(k)) || !shot || !now.musicPlaying) failed = true;
  } else {
    throw new Error('use: node scripts/play.mjs sprites|sfx|scene');
  }
} finally {
  await browser.close();
  if (server) process.kill(-server.pid);
}
process.exit(failed ? 1 : 0);
