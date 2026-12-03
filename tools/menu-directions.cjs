'use strict';
// PLAN S2b's three directions on frames (docs/menus/mock.html): the title, the Boss Rush menu and the Story menu at
// desktop (1280x720) and phone (390x844) width, then one sheet per direction for the judges.
//   node tools/browser-lock.cjs run <pass> -- node tools/menu-directions.cjs
// Out: docs/menus/direction-<d>.jpg (its frames docs/menus/<d>-<screen>-<size>.jpg are left out of git). Nothing here ships to players.
require('../tests/low-priority.cjs');
const fs = require('node:fs');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require('../tests/browser.cjs');

const dir = path.join(__dirname, '..', 'docs', 'menus'), mock = pathToFileURL(path.join(dir, 'mock.html')).href;
const DIRS = ['a', 'b', 'c'], SCREENS = ['title', 'rush', 'story'], SIZES = { desktop: [1280, 720], phone: [390, 844] };
(async () => {
  const browser = await chromium.launch({ channel: 'msedge', headless: true });
  try {
    for (const [size, [w, h]] of Object.entries(SIZES)) {
      const page = await browser.newPage({ viewport: { width: w, height: h } });
      for (const d of DIRS) for (const s of SCREENS) {
        await page.goto(`${mock}?d=${d}&s=${s}`); await page.waitForTimeout(150);
        await page.screenshot({ path: path.join(dir, `${d}-${s}-${size}.jpg`), type: 'jpeg', quality: 80 });
      }
      await page.close();
    }
    // One sheet per direction: the three desktop frames on top, the three phone frames under them.
    const page = await browser.newPage({ viewport: { width: 1960, height: 1240 } }); await page.goto(mock);
    for (const d of DIRS) {
      const img = (s, size) => `<img src="${pathToFileURL(path.join(dir, `${d}-${s}-${size}.jpg`)).href}">`;
      await page.setContent(`<body style="margin:0;background:#222;display:grid;gap:10px;padding:10px;grid-template-columns:repeat(3,640px)">
        ${SCREENS.map(s => img(s, 'desktop').replace('<img', '<img style="width:640px"')).join('')}
        <div style="grid-column:1/4;display:flex;gap:10px;justify-content:center">${SCREENS.map(s => img(s, 'phone').replace('<img', '<img style="height:844px"')).join('')}</div></body>`);
      await page.waitForTimeout(200);
      await page.screenshot({ path: path.join(dir, `direction-${d}.jpg`), type: 'jpeg', quality: 78, fullPage: true });
    }
  } finally { await browser.close(); }
  console.log('menu directions: docs/menus/direction-{a,b,c}.jpg');
})().catch(e => { console.error(e); process.exit(1); });
