// Asks Chrome whether this machine has WebGPU, which WebLLM needs and Transformers.js can use.
import { openChrome, BASE } from "./browser.mjs";

const { context, page } = await openChrome();
await page.goto(`${BASE}/bench.html`);
const result = await page.evaluate(async () => {
  if (!navigator.gpu) return "navigator.gpu is missing: no WebGPU in this browser";
  const adapter = await navigator.gpu.requestAdapter();
  if (!adapter) return "WebGPU is there but no GPU adapter was found";
  return `WebGPU adapter: ${adapter.info.vendor} ${adapter.info.architecture}, shader-f16: ${adapter.features.has("shader-f16")}`;
});
const brands = await page.evaluate(() => navigator.userAgentData.getHighEntropyValues(["fullVersionList"]));
const chrome = brands.fullVersionList.find((b) => b.brand === "Google Chrome");
console.log(`Google Chrome ${chrome.version}, headless`);
console.log(result);
await context.close();
