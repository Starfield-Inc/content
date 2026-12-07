import { test, expect } from "@playwright/test";

const JUMP_FROM = [[250, 300], [570, 620]];

test("a player who runs and jumps delivers the lantern", async ({ page }) => {
  await page.goto("/");
  await page.waitForFunction(() => window.lanternRun?.state === "playing");

  await page.keyboard.down("ArrowRight");
  const started = Date.now();
  let game;
  while (Date.now() - started < 15_000) {
    game = await page.evaluate(() => window.lanternRun);
    if (game.state === "won") break;
    const { x, onGround } = game.player;
    if (onGround && JUMP_FROM.some(([from, to]) => x >= from && x < to)) {
      console.log(`jump at x ${Math.round(x)}`);
      await page.keyboard.down("Space");
      await page.waitForTimeout(120);
      await page.keyboard.up("Space");
    }
    await page.waitForTimeout(30);
  }
  await page.keyboard.up("ArrowRight");

  console.log(`after ${((Date.now() - started) / 1000).toFixed(1)} s:`, JSON.stringify(game));
  expect(game.hasLantern).toBe(true);
  expect(game.state).toBe("won");
  await expect(page.locator("#status")).toHaveText("Lantern delivered!");
  await page.screenshot({ path: "shots/win.png" });
  console.log("saved shots/win.png");
});
