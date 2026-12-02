'use strict';
// The installed app's shell on an iPhone (PLAN.md item 9 slice c), in headless Edge with the iPhone 15 Pro's profile:
//   manifest   served as application/manifest+json, its start_url the game, its icons real PNGs of their sizes,
//              and the page's iOS tags (viewport-fit=cover, black-translucent, apple-touch-icon)
//   hint       the title's Add to Home Screen line on a phone in the browser; closed, it stays closed after a reload
//   notch      a fight with the iPhone's landscape insets (59/59/21 px) and a forced 40 px status strip at the top
//              (iOS 26.1-27.2 installed apps, WebKit bug 301994: the strip shows while safe-area-inset-top reads 0;
//              only the visual viewport knows): every HUD anchor and touch button sits inside the safe box
//   upright    the phone held upright shows "Turn your phone" and pauses the fight; turned back, it goes
// Frames: docs/scorecard/now/phone-shell-<moment>.jpg. Exit 1 on any failure or page error.
// Usage: node tools/phone-shell.cjs
require('../tests/low-priority.cjs');
const fs = require('node:fs');
const path = require('node:path');
const { chromium, devices } = require('playwright');
require('../tests/browser.cjs');   // idle priority for the browser
const { createServer } = require('../server/index.cjs');

const out = path.join(__dirname, '..', 'docs', 'scorecard', 'now');
const phone = devices['iPhone 15 Pro'], land = devices['iPhone 15 Pro landscape'];
const NOTCH = { l: 59, r: 59, b: 21 }, STRIP = 40;

(async () => {
  fs.mkdirSync(out, { recursive: true });
  const app = createServer({ dev: true }); await new Promise(r => app.server.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${app.server.address().port}/`;
  const browser = await chromium.launch({ channel: 'msedge', headless: true });
  const bad = [], ok = msg => console.log('  ok: ' + msg), fail = msg => { console.log('  FAIL: ' + msg); bad.push(msg); };
  const shot = (page, name) => page.screenshot({ path: path.join(out, `phone-shell-${name}.jpg`), type: 'jpeg', quality: 70 });
  try {
    // manifest: what the home screen reads.
    const res = await fetch(base + 'assets/app/manifest.webmanifest');
    const type = res.headers.get('content-type') || '';
    type.startsWith('application/manifest+json') ? ok(`manifest as ${type}`) : fail(`manifest served as ${type}`);
    const manifest = await res.json(), murl = new URL('assets/app/manifest.webmanifest', base);
    new URL(manifest.start_url, murl).pathname === '/combat-arena-3d.html' ? ok('start_url is the game') : fail(`start_url resolves to ${new URL(manifest.start_url, murl)}`);
    manifest.display === 'fullscreen' && manifest.orientation === 'landscape' ? ok('full screen, landscape') : fail('display/orientation');
    const icons = [...manifest.icons.map(i => [new URL(i.src, murl).href, +i.sizes.split('x')[0]]), [base + 'assets/app/apple-touch-icon.png', 180]];
    for (const [href, size] of icons) {
      const buf = Buffer.from(await (await fetch(href)).arrayBuffer());
      const png = buf.readUInt32BE(0) === 0x89504e47, w = png ? buf.readUInt32BE(16) : 0, h = png ? buf.readUInt32BE(20) : 0;
      png && w === size && h === size ? ok(`${path.basename(href)} ${w}x${h}`) : fail(`${href}: ${png ? `${w}x${h}` : 'not a PNG'}, wanted ${size}`);
    }

    const ctx = await browser.newContext({ ...land });
    const page = await ctx.newPage();
    page.on('pageerror', e => fail('page error: ' + e.message.slice(0, 160)));
    await page.addInitScript(() => {
      localStorage.setItem('combat-arena-3d.settings', JSON.stringify({ graphics: 'normal', volume: 0, lessons: false }));
      localStorage.setItem('combatArena.sparring', JSON.stringify({ done: true }));
      // A status strip over the top of the page that the visual viewport leaves out, switched on by the script.
      window.__strip = 0;
      const proto = VisualViewport.prototype, top = Object.getOwnPropertyDescriptor(proto, 'offsetTop'), h = Object.getOwnPropertyDescriptor(proto, 'height');
      Object.defineProperty(proto, 'offsetTop', { configurable: true, get() { return top.get.call(this) + window.__strip; } });
      Object.defineProperty(proto, 'height', { configurable: true, get() { return h.get.call(this) - window.__strip; } });
    });
    const load = async () => { await page.goto(base + 'combat-arena-3d.html#dev'); await page.waitForFunction(() => window.__arenaReady, null, { timeout: 120000 }); };
    await load();
    const tags = await page.evaluate(() => ({
      viewport: document.querySelector('meta[name=viewport]').content,
      bar: document.querySelector('meta[name=apple-mobile-web-app-status-bar-style]')?.content,
      icon: !!document.querySelector('link[rel=apple-touch-icon]'), manifest: !!document.querySelector('link[rel=manifest]'),
    }));
    tags.viewport.includes('viewport-fit=cover') && tags.bar === 'black-translucent' && tags.icon && tags.manifest ? ok('iOS tags') : fail('iOS tags ' + JSON.stringify(tags));

    // hint
    await page.waitForTimeout(500);
    const hint = () => page.evaluate(() => { const el = document.getElementById('installHint'), r = el.getBoundingClientRect();
      return { shown: getComputedStyle(el).display !== 'none' && r.width > 0, text: el.textContent.trim(), r: [r.left, r.top, r.right, r.bottom] }; });
    let h = await hint();
    h.shown && /Add to Home Screen/.test(h.text) ? ok(`hint: "${h.text}"`) : fail('hint not shown on the title: ' + JSON.stringify(h));
    await shot(page, 'title');
    await page.evaluate(n => { const s = document.documentElement.style; s.setProperty('--safe-l', n.l + 'px'); s.setProperty('--safe-r', n.r + 'px'); window.dispatchEvent(new Event('resize')); }, NOTCH);
    await page.waitForTimeout(300);
    h = await hint();
    h.r[2] <= land.viewport.width - NOTCH.r + 0.5 ? ok('hint clear of the notch') : fail('hint under the notch ' + h.r);
    await shot(page, 'title-notch');
    await page.tap('#installHintClose');
    (await hint()).shown ? fail('hint still shown after closing') : ok('hint closes');
    await load();
    (await hint()).shown ? fail('hint back after a reload') : ok('hint stays closed');

    // notch + strip, in a fight
    await page.evaluate(async () => {
      Game.startFight('pillagerCaptain');
      while (!(Game.player && Game.loading <= 0 && !Game.pendingLoad)) await new Promise(r => setTimeout(r, 100));
      Game.player.maxHp = Game.player.hp = 1e7;
      const b = Game.enemies.find(e => e.isBoss()); b.hp = 1e6; Game.setLock?.(b);
    });
    await page.tap('canvas#view', { position: { x: 200, y: 200 } }).catch(() => {});   // the touch controls on
    await page.evaluate(([n, strip]) => {
      const s = document.documentElement.style; for (const k of ['l', 'r', 'b']) s.setProperty('--safe-' + k, n[k] + 'px');
      window.__strip = strip; window.dispatchEvent(new Event('resize'));
      const band = document.createElement('div');   // what the strip covers, drawn for the frame
      band.style.cssText = `position:fixed;left:0;right:0;top:0;height:${strip}px;background:#000;z-index:55;pointer-events:none`;
      document.body.appendChild(band);
    }, [NOTCH, STRIP]);
    await page.waitForTimeout(800);
    const spots = await page.evaluate(() => {
      const list = [...document.querySelectorAll('#aTL, #aTC, #aBC, #aBL, #aBR, #touchPad .touch-btn')];
      const seen = el => { const c = getComputedStyle(el), r = el.getBoundingClientRect(); return c.display !== 'none' && c.visibility !== 'hidden' && r.width > 0 && r.height > 0; };
      // an anchor's box is its content's: measure the visible children, not the flex column's full width
      return list.filter(seen).map(el => { let r = el.getBoundingClientRect();
        if (el.classList.contains('anchor')) { const kids = [...el.children].filter(seen).map(k => k.getBoundingClientRect());
          if (!kids.length) return null; r = { left: Math.min(...kids.map(k => k.left)), top: Math.min(...kids.map(k => k.top)), right: Math.max(...kids.map(k => k.right)), bottom: Math.max(...kids.map(k => k.bottom)) }; }
        return { id: el.id || el.dataset.touch, r: [r.left, r.top, r.right, r.bottom].map(Math.round) }; }).filter(Boolean);
    });
    const W = land.viewport.width, H = land.viewport.height, box = [NOTCH.l, STRIP, W - NOTCH.r, H - NOTCH.b];
    const outside = spots.filter(s => s.r[0] < box[0] - 0.5 || s.r[1] < box[1] - 0.5 || s.r[2] > box[2] + 0.5 || s.r[3] > box[3] + 0.5);
    spots.length >= 8 && !outside.length ? ok(`${spots.length} HUD pieces and buttons inside ${box.join(',')}`)
      : fail(`outside the safe box ${box.join(',')}: ${outside.map(s => `${s.id} ${s.r}`).join('; ') || `only ${spots.length} measured`}`);
    await shot(page, 'strip');

    // upright
    await page.setViewportSize(phone.viewport); await page.waitForTimeout(600);
    const up = await page.evaluate(() => ({ turn: !document.getElementById('turnPhone').hidden, mode: Game.mode }));
    up.turn && up.mode !== 'play' ? ok(`upright: "Turn your phone", game ${up.mode}`) : fail('upright ' + JSON.stringify(up));
    await shot(page, 'upright');
    await page.setViewportSize(land.viewport); await page.waitForTimeout(600);
    (await page.evaluate(() => document.getElementById('turnPhone').hidden)) ? ok('turned back: the screen goes') : fail('turn screen stays in landscape');
    await ctx.close();
  } finally { await browser.close(); await app.close(); }
  if (bad.length) { console.log(`phone-shell: ${bad.length} failed`); process.exit(1); }
  console.log('phone-shell: passed');
})().catch(e => { console.error(e); process.exit(1); });
