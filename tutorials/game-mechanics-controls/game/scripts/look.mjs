// Opens one level in Chrome, waits two seconds without pressing anything, and saves a screenshot.
// node scripts/look.mjs [seed]
import { mkdirSync } from 'node:fs';
import { startGame } from './browser.mjs';

const seed = Number(process.argv[2] ?? 33);
const game = await startGame();
mkdirSync('shots', { recursive: true });
try {
  const page = await game.open(`seed=${seed}`);
  await page.waitForTimeout(2000);
  const s = await page.evaluate(() => window.lantern.state());
  const banner = await page.evaluate(() => window.lantern.scene().banner.text);
  console.log(`Level ${seed} loaded. After 2 s: frame ${s.frame}, courier at x ${Math.round(s.x)}, y ${Math.round(s.y)}, on a roof: ${s.onGround}`);
  console.log(`Message on screen: ${banner ? banner.replaceAll('\n', ' / ') : '(none)'}`);
  await page.screenshot({ path: 'shots/look.png' });
  console.log('Saved shots/look.png');
} finally {
  await game.close();
}
