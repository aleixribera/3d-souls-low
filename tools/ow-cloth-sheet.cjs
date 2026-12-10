'use strict';
// Screenshots tools/ow-cloth (the outfits in motion at the same moments) from a Vite dev server.
//   node tools/ow-cloth-sheet.cjs [--out file.png] [--query nocloth] [--page ow-heads]
const path = require('node:path');
const { chromium } = require('playwright');
const args = process.argv.slice(2), opt = (n, d) => { const i = args.indexOf('--' + n); return i >= 0 ? args[i + 1] : d; };
(async () => {
  const { createServer } = await import('vite');
  const root = path.resolve(__dirname, '..');
  const server = await createServer({ root, configFile: path.join(root, 'vite.config.mts'), server: { port: 0 }, logLevel: 'error' });
  await server.listen();
  const port = server.httpServer.address().port;
  const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'], executablePath: process.env.ARENA_CHROMIUM || undefined });
  try {
    const page = await browser.newPage({ viewport: { width: 1600, height: 900 } });
    page.on('pageerror', e => console.error(e.message));
    await page.goto(`http://127.0.0.1:${port}/tools/${opt('page', 'ow-cloth')}/index.html?${opt('query', '')}`);
    await page.waitForFunction(() => window.done, null, { timeout: 60000 });
    await page.screenshot({ path: opt('out', 'reports/ow-cloth.png') });
  } finally { await browser.close(); await server.close(); }
})().catch(e => { console.error(e); process.exit(1); });
