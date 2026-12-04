#!/usr/bin/env node
'use strict';
// Page open to a usable title menu, as a player gets it (PLAN P1 "a first visit's title too"; Aleix, 2026-12-04:
// "straight menu, super fast load"). Not #dev and not taken for an automated browser (navigator.webdriver reads false),
// so whatever a real launch puts before the title (a showcase, its "Press any key" gate) is in the time; a gate is
// pressed through at once. Usable: Game.mode 'menu', the menu shown with a focusable row, no showcase running.
//   node tools/menu-time.cjs [--runs 3] [--headed]     first visit (empty storage) and a second open, per run, in ms
const playwright = require('../tests/browser.cjs');
const { createServer } = require('../server/index.cjs');
const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
const RUNS = Number(arg('--runs', 3)), HEADED = process.argv.includes('--headed');

(async () => {
  const app = createServer({ dev: false }); await new Promise(r => app.server.listen(0, '127.0.0.1', r));
  const url = `http://127.0.0.1:${app.server.address().port}/combat-arena-3d.html`;
  const browser = await playwright.chromium.launch({ headless: !HEADED, channel: process.platform === 'win32' ? 'msedge' : undefined });
  const rows = [];
  try {
    for (let r = 0; r < RUNS; r++) {
      const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 } });
      await ctx.addInitScript(() => Object.defineProperty(Navigator.prototype, 'webdriver', { get: () => false }));
      const page = await ctx.newPage();
      const row = [];
      for (const visit of ['first', 'again']) {
        const t0 = Date.now();
        await page.goto(url, { waitUntil: 'commit' });
        let gate = false;
        for (;;) {
          const s = await page.evaluate(() => {
            if (typeof Game === 'undefined' || typeof showcase === 'undefined') return {};
            const g = document.querySelector('#showcase .sc-gate'), menu = document.getElementById('menu');
            return { gate: !!g && !g.classList.contains('hidden'), ready: Game.mode === 'menu' && !showcase.running &&
              !menu.classList.contains('hidden') && !document.getElementById('loading').classList.contains('show') &&
              !!document.querySelector('#menuList button, #menuList [role="menuitem"], #menuList .item') };
          }).catch(() => ({}));
          if (s.ready) break;
          if (s.gate && !gate) { gate = true; await page.keyboard.press('Enter'); }
          if (Date.now() - t0 > 120000) throw new Error(`no usable title after 120 s (${visit})`);
          await page.waitForTimeout(25);
        }
        row.push(Date.now() - t0);
      }
      rows.push(row);
      console.log(`run ${r + 1}: first visit ${row[0]} ms, again ${row[1]} ms`);
      await ctx.close();
    }
    const med = i => rows.map(x => x[i]).sort((a, b) => a - b)[rows.length >> 1];
    console.log(`median: first visit ${med(0)} ms, again ${med(1)} ms`);
  } finally { await browser.close(); app.server.close(); app.close?.(); }
})().catch(e => { console.error(e); process.exit(1); });
