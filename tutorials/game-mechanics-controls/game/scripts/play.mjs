// Plays one level in Chrome with the keyboard, the way a person would, and saves screenshots.
// node scripts/play.mjs [seed]
import { mkdirSync } from 'node:fs';
import { startGame } from './browser.mjs';

const seed = Number(process.argv[2] ?? 33);
const game = await startGame();
mkdirSync('shots', { recursive: true });

try {
  const page = await game.open(`seed=${seed}`, () => window.lantern?.state()?.frame > 30);
  const level = await page.evaluate(() => window.lantern.scene().level);
  console.log(`Level ${seed}: ${level.roofs.length} roofs, ${level.sparks.length} sparks, ${level.width} px wide`);
  const started = Date.now();
  const jumped = new Set();
  let presses = 0;
  let shot = false;
  await page.keyboard.down('ArrowRight');
  for (;;) {
    const s = await page.evaluate(() => window.lantern.state());
    if (s.outcome || Date.now() - started > 30000) {
      console.log(`Run ended: ${s.outcome ?? 'still running after 30 s'} at x ${Math.round(s.x)} after ${((Date.now() - started) / 1000).toFixed(1)} s`);
      console.log(`Space presses: ${presses}, camera scrollX at the end: ${Math.round(s.camera.scrollX)}`);
      break;
    }
    const back = s.x - 10;
    const front = s.x + 10;
    const roof = level.roofs.findLastIndex((r) => r.x <= s.x);
    const edge = level.roofs[roof].x + level.roofs[roof].w;
    const spark = level.sparks.findIndex((sp) => sp.x - 8 - front > 0 && sp.x - 8 - front < 45);
    const key = edge - back < 24 && roof < level.roofs.length - 1 ? `roof ${roof}` : spark >= 0 ? `spark ${spark}` : null;
    if (key && s.onGround && !jumped.has(key)) {
      jumped.add(key);
      presses += 1;
      await page.keyboard.down('Space');
      await page.waitForTimeout(180);
      await page.keyboard.up('Space');
      if (!shot && key.startsWith('spark')) {
        await page.waitForTimeout(150);
        await page.screenshot({ path: 'shots/play.png' });
        console.log(`Screenshot shots/play.png taken in the air over spark ${spark}`);
        shot = true;
      }
    }
  }
  await page.screenshot({ path: 'shots/play-end.png' });
  await page.keyboard.up('ArrowRight');
} finally {
  await game.close();
}
