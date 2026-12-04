// Starts the game's Vite server on port 5142 and a headless Chrome for the scripts.
import { chromium } from '@playwright/test';
import { createServer } from 'vite';

export const PORT = 5142;

export async function startGame() {
  const server = await createServer({ server: { host: '127.0.0.1', port: PORT, strictPort: true }, logLevel: 'error' });
  await server.listen();
  const browser = await chromium.launch({ channel: 'chrome' });
  async function open(query, ready = () => window.lantern?.state()) {
    const page = await browser.newPage({ viewport: { width: 800, height: 450 } });
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.goto(`http://127.0.0.1:${PORT}/?${query}`);
    await page.waitForFunction(ready, null, { timeout: 15000 }).catch(() => {});
    if (errors.length) throw new Error(`the page failed to start: ${errors[0]}`);
    return page;
  }
  async function close() {
    await browser.close();
    await server.close();
  }
  return { open, close };
}
