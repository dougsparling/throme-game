// What the bot's tools share: serving the game, and opening a page of it
// with the harness in (harness.js).
import { createServer } from 'node:http';
import { chromium } from 'playwright';
import { sendFile, pathOf } from '../serve.mjs';

export async function serve() {
  const server = createServer((req, res) => sendFile(res, pathOf(req) || ''));
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  return { url: `http://127.0.0.1:${server.address().port}/`, close: () => server.close() };
}

export async function launch() {
  return chromium.launch({ args: ['--disable-background-timer-throttling', '--disable-renderer-backgrounding'] });
}

// A page at the title screen, not moving until it is told to.
export async function open(browser, url, { quiet = true, viewport = { width: 600, height: 560 } } = {}) {
  const context = await browser.newContext({ viewport });
  const page = await context.newPage();
  page.errors = [];
  page.on('pageerror', (e) => page.errors.push(String(e.stack || e)));
  if (quiet) await page.addInitScript(() => { window.THROME_QUIET = true; });
  await page.addInitScript({ path: new URL('harness.js', import.meta.url).pathname });
  await page.goto(url);
  await page.evaluate(() => window.harness.ready());
  return page;
}
