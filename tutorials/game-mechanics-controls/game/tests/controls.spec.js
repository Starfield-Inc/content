import { test, expect } from '@playwright/test';
import { BUTTON, installFakeGamepad } from './fake-gamepad.js';

// The tests run the game in real time, so the numbers get some room either side.
async function open(page, query = 'level=flat') {
  await page.goto(`/?${query}`);
  await page.waitForFunction(() => window.lantern?.state()?.frame > 30);
  // Track the courier's highest point and top speed on every frame.
  await page.evaluate(() => {
    const scene = window.lantern.scene();
    window.track = { minY: Infinity, maxVx: -Infinity, minVx: Infinity };
    scene.events.on('postupdate', () => {
      const b = scene.courier.body;
      window.track.minY = Math.min(window.track.minY, scene.courier.y);
      window.track.maxVx = Math.max(window.track.maxVx, b.velocity.x);
      window.track.minVx = Math.min(window.track.minVx, b.velocity.x);
    });
  });
  return { rules: await page.evaluate(() => window.lantern.rules) };
}
const state = (page) => page.evaluate(() => window.lantern.state());
const track = (page) => page.evaluate(() => window.track);
const resetTrack = (page) => page.evaluate(() => { window.track = { minY: Infinity, maxVx: -Infinity, minVx: Infinity }; });

test('the courier lands and stands on the roof', async ({ page }) => {
  await open(page);
  await expect.poll(async () => (await state(page)).onGround, { timeout: 3000 }).toBe(true);
});

test('arrow keys and A/D run at top speed', async ({ page }) => {
  const { rules } = await open(page);
  const x0 = (await state(page)).x;
  await page.keyboard.down('ArrowRight');
  await page.waitForTimeout(800);
  await page.keyboard.up('ArrowRight');
  expect((await track(page)).maxVx).toBeCloseTo(rules.runSpeed, 0);
  expect((await state(page)).x - x0).toBeGreaterThan(120);
  await page.waitForTimeout(400);
  expect(Math.abs((await state(page)).vx)).toBeLessThan(1);
  await page.keyboard.down('a');
  await page.waitForTimeout(500);
  await page.keyboard.up('a');
  expect((await track(page)).minVx).toBeCloseTo(-rules.runSpeed, 0);
  await page.keyboard.down('d');
  await page.waitForTimeout(300);
  expect((await state(page)).vx).toBeGreaterThan(0);
  await page.keyboard.up('d');
});

test('Space, W and the up arrow jump about jumpHeight', async ({ page }) => {
  const { rules } = await open(page);
  for (const key of ['Space', 'w', 'ArrowUp']) {
    await expect.poll(async () => (await state(page)).onGround).toBe(true);
    const y0 = (await state(page)).y;
    await resetTrack(page);
    await page.keyboard.down(key);
    await page.waitForTimeout(700);
    await page.keyboard.up(key);
    const rise = y0 - (await track(page)).minY;
    console.log(`${key}: rose ${rise.toFixed(1)} px (rule ${rules.jumpHeight})`);
    expect(rise).toBeGreaterThan(rules.jumpHeight * 0.9);
    expect(rise).toBeLessThan(rules.jumpHeight * 1.1);
  }
});

test('gamepad stick and d-pad run, button A jumps', async ({ page }) => {
  await page.addInitScript(installFakeGamepad);
  const { rules } = await open(page);
  await page.evaluate(() => window.fakePad.stick(1));
  await page.waitForTimeout(700);
  expect((await track(page)).maxVx).toBeCloseTo(rules.runSpeed, 0);
  await page.evaluate(() => window.fakePad.stick(0.15));
  await page.waitForTimeout(400);
  expect(Math.abs((await state(page)).vx)).toBeLessThan(1);
  await page.evaluate((b) => window.fakePad.button(b, true), BUTTON.DPAD_LEFT);
  await page.waitForTimeout(400);
  expect((await state(page)).vx).toBeLessThan(0);
  await page.evaluate((b) => window.fakePad.button(b, false), BUTTON.DPAD_LEFT);
  await page.waitForTimeout(400);
  const y0 = (await state(page)).y;
  await resetTrack(page);
  await page.evaluate((b) => window.fakePad.button(b, true), BUTTON.A);
  await page.waitForTimeout(700);
  await page.evaluate((b) => window.fakePad.button(b, false), BUTTON.A);
  const rise = y0 - (await track(page)).minY;
  console.log(`gamepad A: rose ${rise.toFixed(1)} px (rule ${rules.jumpHeight})`);
  expect(rise).toBeGreaterThan(rules.jumpHeight * 0.9);
});

test('the camera starts at the left edge and follows the courier', async ({ page }) => {
  await open(page);
  expect((await state(page)).camera.scrollX).toBe(0);
  await page.keyboard.down('ArrowRight');
  await page.waitForTimeout(2500);
  const s = await state(page);
  await page.keyboard.up('ArrowRight');
  const onScreen = s.x - s.camera.scrollX;
  console.log(`courier x ${s.x.toFixed(0)}, camera scrollX ${s.camera.scrollX.toFixed(0)}, courier ${onScreen.toFixed(0)} px from the left edge`);
  expect(s.camera.scrollX).toBeGreaterThan(0);
  expect(onScreen).toBeGreaterThan(s.camera.width * 0.3);
  expect(onScreen).toBeLessThan(s.camera.width * 0.7);
  await page.screenshot({ path: 'shots/camera.png' });
});
