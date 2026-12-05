'use strict';
// The in-play panels in the menus' look (PLAN S4 "One UI style", pass 323; js/play-look.js): a frame of each panel at
// desktop (1280x720, keyboard) and phone (844x390, touch), and the font check: every visible word in those panels, and
// every word the chart draws on its canvas, is set in one of the menus' own two faces (js/menu-look.js, --bb-display
// and --bb-text). The panels: a Gull Rock lesson card, the controls box with the healing tip ("Press e to heal"), the
// interaction prompt, the result and the chart. Each word is also at least 12 px on screen (the rule book's TYP-01).
// Frames: docs/scorecard/now/play-look-<panel>-<desktop|phone>.jpg (OUT=<dir> to put them elsewhere).
// Usage: node tools/browser-lock.cjs run <pass> -- node tools/play-look-check.cjs. Exit 1 on a failed check or a page error.
require('../tests/low-priority.cjs');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('../tests/browser.cjs');
const { createServer } = require('../server/index.cjs');

const out = process.env.OUT ? path.resolve(process.env.OUT) : path.join(__dirname, '..', 'docs', 'scorecard', 'now');
const fails = [];
const check = (ok, what) => { console.log(`  ${ok ? 'ok' : 'FAIL'}: ${what}`); if (!ok) fails.push(what); };

(async () => {
  fs.mkdirSync(out, { recursive: true });
  const app = createServer({ dev: true }); await new Promise(r => app.server.listen(0, '127.0.0.1', r));
  const url = `http://127.0.0.1:${app.server.address().port}/combat-arena-3d.html#dev`;
  const browser = await chromium.launch({ channel: 'msedge', headless: true });
  try {
    for (const [name, view, phone] of [['desktop', { width: 1280, height: 720 }, false], ['phone', { width: 844, height: 390 }, true]]) {
      console.log(`play-look, ${name}`);
      const ctx = await browser.newContext({ viewport: view, deviceScaleFactor: phone ? 2 : 1, hasTouch: phone, isMobile: phone });
      const page = await ctx.newPage(), errors = [];
      page.on('pageerror', e => errors.push(e.message.slice(0, 200)));
      await page.addInitScript(() => {
        localStorage.clear();
        localStorage.setItem('combat-arena-3d.settings', JSON.stringify({ graphics: 'normal', volume: 0, lessons: true }));
        localStorage.setItem('combatArena.showcase', JSON.stringify({ seen: '9.9.9', at: Date.now() }));
        localStorage.setItem('combatArena.sparring', JSON.stringify({ seen: true, done: true }));
        // Every font a canvas is drawn with, so the chart's island names are checked too.
        const d = Object.getOwnPropertyDescriptor(CanvasRenderingContext2D.prototype, 'font');
        window.__canvasFonts = new Set();
        Object.defineProperty(CanvasRenderingContext2D.prototype, 'font', { configurable: true, get() { return d.get.call(this); },
          set(v) { window.__canvasFonts.add(String(v)); d.set.call(this, v); } });
      });
      await page.goto(url);
      await page.waitForFunction(() => window.__arenaReady && window.__arena.tests && window.__arena.tests.course, null, { timeout: 120000 });
      await page.evaluate(() => {
        if (typeof showcase !== 'undefined' && showcase.running) showcase.stop();
        const { sim } = __arena.tests; Game.manualClock = true; sim.begin();
        storyRun.newGame(); sim.until(() => !storyCutscene.active, 12); Game.worldWaiting = false; Game.loading = 0; $('loading').classList.remove('show'); sim.step(30);
      });
      const shot = async panel => { await page.evaluate(() => { Game.render(1, CONFIG.step); }); await page.waitForTimeout(750);
        await page.screenshot({ path: path.join(out, `play-look-${panel}-${name}.jpg`), type: 'jpeg', quality: 82 }); };
      // The faces of every visible word under the given roots, against the menus' two.
      const fonts = roots => page.evaluate(roots => {
        const norm = f => f.split(',').map(s => s.trim().replace(/^["']|["']$/g, '').toLowerCase()).join(',');
        const cs = getComputedStyle(document.documentElement), allowed = [norm(cs.getPropertyValue('--bb-display')), norm(cs.getPropertyValue('--bb-text'))].filter(Boolean);
        const bad = new Set(), seen = new Set(), small = new Set();
        for (const sel of roots) for (const root of document.querySelectorAll(sel)) {
          const walk = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
          for (let n = walk.nextNode(); n; n = walk.nextNode()) {
            const el = n.parentElement; if (!n.textContent.trim() || !el) continue;
            const r = el.getBoundingClientRect(), st = getComputedStyle(el);
            if (!r.width || !r.height || st.visibility === 'hidden' || Number(st.opacity) === 0 || !el.checkVisibility({ opacityProperty: true })) continue;
            const f = norm(st.fontFamily); seen.add(f);
            const px = parseFloat(st.fontSize) * (el.offsetHeight ? r.height / el.offsetHeight : 1);   // on screen, the HUD's scale (--u) in
            if (px < 12 - 0.2) small.add(`${el.id || el.className || el.tagName}: ${px.toFixed(1)}px`);
            if (!allowed.includes(f)) bad.add(`${el.id || el.className || el.tagName}: ${st.fontFamily}`);
          }
        }
        return { allowed: allowed.length, seen: seen.size, bad: [...bad], small: [...small] };
      }, roots);
      const fontCheck = async (what, roots) => { const f = await fonts(roots);
        check(f.allowed === 2 && f.seen > 0 && !f.bad.length, `${what}: ${f.seen} face(s), all the menus' own${f.bad.length ? ` (outside: ${f.bad.join(' | ')})` : ''}`);
        check(!f.small.length, `${what}: no word under 12 px on screen (the rule book's TYP-01)${f.small.length ? ` (${f.small.join(' | ')})` : ''}`); };

      // 1. A lesson card (Gull Rock's block step), with the skip tab under the bars.
      await page.evaluate(ph => { const { sim } = __arena.tests; course.jump(course.steps().indexOf(ph ? 'parry' : 'block')); sim.step(2); sim.seconds(0.6); }, phone);
      await shot('card');
      check(await page.evaluate(() => $('lesson').classList.contains('show')), 'the card shows');
      await fontCheck('card and the HUD round it', ['#hud']);
      // 2. The controls box and the healing tip ("Press e to heal"), and the prompt, as a fight shows them (the course's
      //    cards set aside, so the HUD's own panels draw as they do on Corvel).
      await page.evaluate(() => {
        $('lesson').classList.remove('show');
        hud.__tips = [hud.updateControlsTips, hud.updatePrompt];   // held up for the frame (the HUD's own update hides them under a course)
        hud.updateControlsTips = function () { this.controlsTips.hidden = false; this.healingTip.hidden = false; };
        hud.updatePrompt = function () { this.promptKey.textContent = 'E'; this.promptText.textContent = 'Rest'; this.prompt.classList.add('show'); };
        hud.updateControlsTips(); hud.updatePrompt();
      });
      await shot('tips');
      await fontCheck('controls box, healing tip, prompt', ['#controlsTips', '#healingTip', '#prompt', '#aTL', '#aBL']);
      await page.evaluate(() => { [hud.updateControlsTips, hud.updatePrompt] = hud.__tips; hud.controlsTips.hidden = true; hud.healingTip.hidden = true; hud.prompt.classList.remove('show'); });
      // 3. The result.
      await page.evaluate(() => { storyResult.show({ name: 'Corvel, burning', time: 693, damage: 534, rank: 'B' }, null); });
      await shot('result');
      await fontCheck('result', ['#storyResult']);
      await page.evaluate(() => storyResult.close());
      // 4. The chart, Corvel's three islands (the chart drawn fresh: its canvas fonts counted from here).
      const canvasFonts = await page.evaluate(() => {
        const def = ALL_LEVELS.find(l => l.id === 'corvel');
        const islands = def.story.doors.map(d => { const to = ALL_LEVELS.find(l => l.id === d.to && l.story), boss = to && ENEMY_BY_ID[to.story.boss]; return { ...d, boss: boss ? boss.name : '' }; });
        window.__canvasFonts.clear(); storyChart.show(islands, def.story.chart, () => {}, () => {});
        return [...window.__canvasFonts];
      });
      await shot('chart');
      await fontCheck('chart', ['#storyChart']);
      const fam = await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--bb-display').trim());
      const off = canvasFonts.filter(f => !fam || !f.includes(fam.split(',')[0].trim()));
      check(canvasFonts.length > 0 && !off.length, `the chart's canvas words in the menus' display face (${canvasFonts.join(' | ')})`);
      await page.evaluate(() => storyChart.close());
      check(!errors.length, `no page errors (${errors.join(' | ')})`);
      await ctx.close();
    }
  } finally { await browser.close(); await app.close(); }
  console.log(fails.length ? `play-look-check: ${fails.length} failed` : 'play-look-check: ok');
  if (fails.length) process.exitCode = 1;
})().catch(e => { console.error(e); process.exitCode = 1; });
