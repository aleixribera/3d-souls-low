'use strict';
// The installable app's icons (PLAN.md item 9c): assets/app/icon.svg drawn to the PNGs the manifest and iOS ask for,
// in headless Edge. Rerun after changing the SVG: node tools/app-icons.cjs
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('../tests/browser.cjs');

const dir = path.join(__dirname, '..', 'assets', 'app');
const SIZES = { 'icon-512.png': 512, 'icon-192.png': 192, 'apple-touch-icon.png': 180 };

(async () => {
  const svg = fs.readFileSync(path.join(dir, 'icon.svg'), 'utf8');
  const browser = await chromium.launch({ channel: 'msedge', headless: true });
  try {
    for (const [name, size] of Object.entries(SIZES)) {
      const page = await browser.newPage({ viewport: { width: size, height: size } });
      await page.setContent(`<style>html,body{margin:0;background:#07060a}svg{display:block;width:${size}px;height:${size}px}</style>${svg}`);
      await page.screenshot({ path: path.join(dir, name), omitBackground: false });
      await page.close();
      console.log(`${name} ${size}x${size}`);
    }
  } finally { await browser.close(); }
})().catch(e => { console.error(e); process.exit(1); });
