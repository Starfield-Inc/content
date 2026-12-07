// Loads one Transformers.js model in Chrome and asks it one line. Usage: node scripts/try-model.mjs <repo id> <dtype>
import { openChrome, BASE } from "./browser.mjs";

const [model, dtype = "q4f16"] = process.argv.slice(2);
const { context, page } = await openChrome();
await page.goto(`${BASE}/bench.html`);
await page.waitForFunction(() => window.runBench);
const tasks = [{ name: "hello", messages: [{ role: "user", content: "Say hello in five words." }], maxTokens: 20 }];
try {
  const res = await page.evaluate((cfg) => window.runBench(cfg), { model: { engine: "transformers.js", model, device: "webgpu", dtype }, tasks });
  console.log(`loaded in ${res.loaded.ms} ms, reply: ${res.replies[0].text}`);
} catch (err) {
  console.log(`could not load ${model}: ${err.message.split("\n")[0].replace(/^page.evaluate: Error: /, "")}`);
  process.exitCode = 1;
}
await context.close();
