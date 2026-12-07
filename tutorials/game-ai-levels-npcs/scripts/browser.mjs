// Opens the installed Google Chrome with a profile kept in .cache/, so downloaded models stay cached between runs.
import { chromium } from "playwright";

export const BASE = process.env.BASE_URL ?? "http://127.0.0.1:5143";
export const PROFILE = process.env.CHROME_PROFILE ?? ".cache/chrome-profile";

export async function openChrome() {
  const context = await chromium.launchPersistentContext(PROFILE, {
    channel: "chrome",
    headless: true,
    viewport: { width: 960, height: 600 },
  });
  const page = context.pages()[0] ?? (await context.newPage());
  page.on("pageerror", (err) => console.log("page error:", err.message));
  return { context, page };
}
