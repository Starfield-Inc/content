import { test, expect } from "@playwright/test";

test("the first scene loads with the courier on roof A", async ({ page }) => {
  await page.goto("/");
  await page.waitForFunction(() => window.lanternRun?.state === "playing");
  await page.waitForTimeout(500);

  const game = await page.evaluate(() => window.lanternRun);
  console.log("game state:", JSON.stringify(game));
  expect(game.player.onGround).toBe(true);
  expect(Math.abs(game.player.x - 60)).toBeLessThan(5);
  expect(game.hasLantern).toBe(false);
  await expect(page.locator("#status")).toHaveText("Find the lantern.");

  const canvas = page.locator("canvas");
  await expect(canvas).toHaveAttribute("width", "960");
  await page.screenshot({ path: "shots/start.png" });
  console.log("saved shots/start.png");
});
