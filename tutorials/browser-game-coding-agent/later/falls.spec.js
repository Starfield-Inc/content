import { test, expect } from "@playwright/test";

test("falling into the first gap sends the courier back to the start", async ({ page }) => {
  await page.goto("/");
  await page.waitForFunction(() => window.lanternRun?.state === "playing");

  await page.keyboard.down("ArrowRight");
  await page.waitForFunction(() => window.lanternRun.player.x > 320);
  await page.keyboard.up("ArrowRight");
  console.log("walked off roof A without jumping");

  await page.waitForTimeout(1500);
  const game = await page.evaluate(() => window.lanternRun);
  console.log("game state:", JSON.stringify(game));
  await page.screenshot({ path: "shots/falls.png" });
  console.log("saved shots/falls.png");

  expect(game.falls).toBe(1);
  expect(Math.abs(game.player.x - 60)).toBeLessThan(5);
  await expect(page.locator("#status")).toHaveText("Falls: 1");
});
