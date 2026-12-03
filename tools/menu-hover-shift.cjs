'use strict';
// Aleix (2026-12-03): "when you hover one option, the text below moves everything". Points at every entry of the
// title and the menus under it, by mouse (desktop) and by touch-sized viewport (a phone on its side), and measures
// whether anything else on the menu moves: the title, every button and the footer must keep their place to the pixel.
//   node tools/browser-lock.cjs run <name> -- node tools/menu-hover-shift.cjs [--shots=<dir>]
// Prints the largest move per screen; exits 1 when any element moves more than 1 px.
require('../tests/low-priority.cjs');
const { chromium } = require('../tests/browser.cjs');
const { createServer } = require('../server/index.cjs');
// The title and the menus under it (Aleix: "not only present on the main menu, also inside the submenus").
const SCREENS = ['main', 'storyRun', 'more', 'practice', 'practiceLevels', 'practiceBosses', 'practiceEnemies', 'options', 'changelog'];
const shots = (process.argv.find(a => a.startsWith('--shots=')) || '').slice(8);

(async () => {
  const app = createServer({ dev: true }); await new Promise(r => app.server.listen(0, '127.0.0.1', r));
  const url = `http://127.0.0.1:${app.server.address().port}/combat-arena-3d.html`;
  const browser = await chromium.launch({ channel: 'msedge', headless: true });
  const errors = []; let worst = 0;
  try {
    for (const [name, viewport] of [['desktop', { width: 1280, height: 720 }], ['phone', { width: 844, height: 390 }]]) {
      const context = await browser.newContext({ viewport });
      const page = await context.newPage();
      page.on('pageerror', e => errors.push(`${name}: ${e.message.slice(0, 200)}`));
      await page.addInitScript(() => {
        localStorage.setItem('combat-arena-3d.settings', JSON.stringify({ graphics: 'normal', volume: 0, lessons: false }));
        localStorage.setItem('combatArena.onlineName', 'Wanderer');
        localStorage.setItem('combatArena.sparring', JSON.stringify({ done: true }));
      });
      await page.goto(url); await page.waitForFunction(() => window.__arenaReady, null, { timeout: 120000 });
      for (const screen of SCREENS) {
        if (!await page.evaluate(s => { try { Game.showMenu(s); return Game.screen === s; } catch (e) { return false; } }, screen)) {
          console.log(`${name} ${screen}: no such menu here, skipped`); continue;
        }
        await page.waitForTimeout(300);
        // Everything on the menu but the description itself, by a stable key.
        const layout = () => page.evaluate(() => {
          const out = {};
          const box = document.querySelector('#menuBox');
          box.querySelectorAll('h1, h2, button, #menuFoot, #menuList').forEach((el, i) => {
            if (el.closest('#menuDesc')) return;
            // Layout boxes, not screen boxes: a long list scrolling to the row pointed at, and the chosen row's 2 px lift
            // (a transform), are meant to move; the layout under them is not.
            let x = 0, y = 0;
            for (let e = el; e && e !== box; e = e.offsetParent) { x += e.offsetLeft; y += e.offsetTop; }
            if (!el.offsetWidth && !el.offsetHeight) return;
            out[`${el.tagName}#${el.id || ''}.${i}:${(el.textContent || '').trim().slice(0, 20)}`] = [x, y, el.offsetWidth, el.offsetHeight];
          });
          return out;
        });
        await page.mouse.move(2, viewport.height - 2);   // pointer off the menu
        await page.waitForTimeout(150);
        const base = await layout();
        // The rows and the footer's entries (Back, a new version): every one the pointer can choose.
        // (A long list, the changelog's, by its first 12 rows: they show every kind of row it has.)
        const rows = (await page.locator('#menuList button:visible').all()).slice(0, 12)
          .concat(await page.locator('#menuFootActions button:visible').all());
        let screenWorst = 0, where = '';
        for (let i = 0; i < rows.length; i++) {
          // Two points on the row: the menu takes only real pointer movement (game-menus.js), and a hover that chose
          // nothing would measure nothing.
          await rows[i].scrollIntoViewIfNeeded(); const b = await rows[i].boundingBox();
          await page.mouse.move(b.x + 10, b.y + b.height / 2); await page.mouse.move(b.x + 14, b.y + b.height / 2 + 1);
          await page.waitForTimeout(120);
          if (!await rows[i].evaluate(el => Game.menuButtons[Game.selected] === el)) {
            errors.push(`${name} ${screen}: pointing at row ${i} did not choose it`); continue;
          }
          const now = await layout();
          for (const k of Object.keys(base)) {
            if (!now[k]) continue;
            const d = Math.max(...base[k].map((v, j) => Math.abs(v - now[k][j])));
            if (d > screenWorst) { screenWorst = d; where = `hover row ${i} moved ${k} by ${d.toFixed(1)} px`; }
          }
          if (shots && i < 3) await page.screenshot({ path: `${shots}/${name}-${screen}-hover${i}.png` });
        }
        worst = Math.max(worst, screenWorst);
        console.log(`${name} ${screen}: ${rows.length} rows, largest move ${screenWorst.toFixed(1)} px${where ? ` (${where})` : ''}`);
      }
      await context.close();
    }
  } finally { await browser.close(); app.server.close(); }
  if (errors.length) { console.log(errors.join('\n')); process.exit(1); }
  process.exit(worst > 1 ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
