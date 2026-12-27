// What the bot's tools share: serving the game, and opening a page of it
// with the harness in (harness.js).
import { createServer } from 'node:http';
import { cpus, getPriority, setPriority } from 'node:os';
import { chromium } from 'playwright';
import { sendFile, pathOf } from '../serve.mjs';

// What follows --name on the command line, as text, or `or` if it is not there.
export const arg = (name, or) => { const i = process.argv.indexOf(`--${name}`); return i < 0 ? or : process.argv[i + 1]; };

// How many games to play at once, or BOT_WORKERS of them. They all run at the
// lowest priority (the browser takes it from here), so that they do not get in
// the way of somebody playing on the same machine.
export const workers = () => Number(process.env.BOT_WORKERS) || Math.max(2, Math.floor(cpus().length / 2));
if (getPriority() < 19) setPriority(19);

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
  // An error before the title screen means that the game will not get there: say what it was.
  const broke = new Promise((_, no) => page.once('pageerror', (e) => no(new Error(`the game broke while starting: ${e.stack || e}`))));
  broke.catch(() => {}); // one after the title screen is only noted, in page.errors
  await page.goto(url);
  await Promise.race([page.evaluate(() => window.harness.ready()), broke]);
  return page;
}
