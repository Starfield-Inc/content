// Plays a level in the browser by following the validator's path, to check that the game's
// physics can do every move the validator allows.
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export async function followPath(page, path) {
  const pos = () => page.evaluate(() => window.lantern.pos);
  await page.waitForFunction(() => window.lantern.pos);
  const cells = path.map((k) => k.split(",").map(Number));
  for (const [x, y] of cells.slice(1)) {
    const here = await pos();
    const key = x > here.col ? "ArrowRight" : "ArrowLeft";
    const walk = y === here.row && Math.abs(x - here.col) === 1;
    if (!walk) {
      await page.keyboard.down("Space");
      await sleep(50);
    }
    await page.keyboard.down(key);
    await page.keyboard.up("Space");
    const end = Date.now() + 3000;
    // Let go a little early: the key is released one poll late, and the body must end up inside the column.
    const inside = (p) => (key === "ArrowRight" ? p.x >= x + 0.35 : p.x <= x + 0.65);
    while (Date.now() < end && !inside(await pos())) await sleep(5);
    await page.keyboard.up(key);
    while (Date.now() < end && !(await pos()).grounded) await sleep(10);
    await sleep(80);
    if ((await page.evaluate(() => window.lantern.status)) === "delivered") return "delivered";
    const now = await pos();
    if (now.col !== x || now.row !== y) return `stuck: wanted ${x},${y}, at ${now.col},${now.row}`;
  }
  await sleep(200);
  return page.evaluate(() => window.lantern.status);
}
