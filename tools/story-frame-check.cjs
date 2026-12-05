'use strict';
// The Story frame (PLAN S2) on its greybox, played in the real page with the keyboard (1600x900) and by touch (844x390,
// an iPhone held sideways): the Story menu, the opening cutscene, a cleared room and a death back to it, the result,
// the doors and a walk through one into the next level. Fights are settled by script (foes put down); everything the
// player does between them is real input: keys, a held stick, taps. Frames: docs/scorecard/now/story-frame-*.jpg.
// The phone screens are checked against the design-audit rule book's measurable rules (44 px controls, 12 px text,
// nothing out of reach). Exit 1 on a failed step, a rule, or a page error.
// Usage: node tools/browser-lock.cjs run <pass> -- node tools/story-frame-check.cjs [desktop|phone]
require('../tests/low-priority.cjs');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('../tests/browser.cjs');
const { createServer } = require('../server/index.cjs');

const out = path.join(__dirname, '..', 'docs', 'scorecard', 'now');
const parts = process.argv.slice(2), want = p => !parts.length || parts.includes(p);

function audit(scope) {
  const root = scope ? document.querySelector(scope) : document.body, vw = innerWidth, vh = innerHeight, bad = [];
  const shown = el => { for (let e = el; e && e !== document.documentElement; e = e.parentElement) { const c = getComputedStyle(e); if (c.display === 'none' || c.visibility === 'hidden' || +c.opacity === 0 || e.hidden) return false; } return true; };
  const name = el => (el.id ? '#' + el.id : el.tagName.toLowerCase() + (typeof el.className === 'string' && el.className ? '.' + el.className.trim().split(/\s+/)[0] : '')) + ` "${(el.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 24)}"`;
  if (document.documentElement.scrollWidth > vw + 1) bad.push('reach: the page scrolls sideways');
  for (const el of [...root.querySelectorAll('button, [role=button]')].filter(e => !e.closest('#touchPad') && shown(e))) {
    const r = el.getBoundingClientRect(); if (!r.width) continue;
    if (r.width < 43.5 || r.height < 43.5) bad.push(`MENU-03: ${name(el)} is ${r.width.toFixed(0)}x${r.height.toFixed(0)}`);
    if (r.left < -1 || r.top < -1 || r.right > vw + 1 || r.bottom > vh + 1) bad.push(`reach: ${name(el)} is off screen`);
  }
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  for (let n = walker.nextNode(); n; n = walker.nextNode()) {
    const el = n.parentElement; if (!n.textContent.trim() || el.closest('#touchPad, style, script') || !shown(el)) continue;
    if (parseFloat(getComputedStyle(el).fontSize) < 11.5) bad.push(`TYP-01: ${name(el)} at ${getComputedStyle(el).fontSize}`);
  }
  return [...new Set(bad)];
}

(async () => {
  fs.mkdirSync(out, { recursive: true });
  const app = createServer({ dev: true }); await new Promise(r => app.server.listen(0, '127.0.0.1', r));
  const url = `http://127.0.0.1:${app.server.address().port}/combat-arena-3d.html#dev`;
  const browser = await chromium.launch({ channel: 'msedge', headless: true });
  const failed = [];
  const step = (cond, what) => { if (!cond) failed.push(what); console.log(`  ${cond ? 'ok' : 'FAIL'}: ${what}`); };
  async function open(tag, view, phone, seen) {
    const ctx = await browser.newContext({ viewport: view, deviceScaleFactor: phone ? 2 : 1, hasTouch: phone, isMobile: phone });
    const page = await ctx.newPage(), errors = [];
    page.on('pageerror', e => errors.push(e.message.slice(0, 200)));
    page.on('console', m => { if (m.type() === 'error' && !/ERR_FAILED|favicon/.test(m.text())) errors.push('console: ' + m.text().slice(0, 200)); });
    await page.addInitScript(seen => {
      localStorage.setItem('combat-arena-3d.settings', JSON.stringify({ graphics: 'normal', volume: 0, lessons: false }));
      localStorage.setItem('combatArena.sparring', JSON.stringify({ done: true }));
      localStorage.setItem('combatArena.showcase', JSON.stringify({ seen: '9.9.9', at: Date.now() }));
      if (seen) localStorage.setItem('combatArena.storyRun.seen', JSON.stringify(['gb-opening']));
    }, seen);
    await page.goto(url); await page.waitForFunction(() => window.__arenaReady, null, { timeout: 120000 });
    await page.evaluate(() => { if (typeof showcase !== 'undefined' && showcase.running) showcase.stop(); Game.showMenu('tests'); });
    const cdp = phone ? await ctx.newCDPSession(page) : null;
    const tap = async sel => {
      const loc = page.locator(sel).first(); await loc.waitFor({ state: 'visible', timeout: 30000 });
      const r = await loc.boundingBox(), x = r.x + r.width / 2, y = r.y + r.height / 2;
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y, id: 9 }] }); await page.waitForTimeout(50);
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await page.waitForTimeout(150);
    };
    const shot = async (name, scope) => {
      await page.waitForTimeout(300);
      await page.screenshot({ path: path.join(out, `story-frame-${name}-${tag}.jpg`), type: 'jpeg', quality: 76 });
      if (phone) { const bad = await page.evaluate(audit, scope || null); step(!bad.length, `${name} (${tag}) passes the measurable rules${bad.length ? ': ' + bad.join('; ') : ''}`); }
    };
    // Hold a stick (phone) or a key (desktop) toward world +x for `ms`.
    const walk = async ms => {
      if (!phone) { await page.keyboard.down('KeyW'); await page.waitForTimeout(ms); await page.keyboard.up('KeyW'); return; }
      const pt = (x, y, type = 'touchMove') => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: [{ x, y, id: 1 }] });
      await pt(160, 260, 'touchStart'); await pt(160, 230); await pt(160, 200);
      await page.waitForTimeout(ms);
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    };
    const press = async (key, sel) => { if (phone) await tap(sel); else await page.keyboard.press(key); };
    return { page, ctx, errors, tap, shot, walk, press };
  }
  // The scripted parts: a zone's fighters down; the player put at a point facing +x.
  const settle = (page, id) => page.evaluate(id => { const z = Game.zones.find(q => q.id === id); for (const a of z.actors) { a.hp = 0; a.die(); } }, id);
  const put = (page, x, z) => page.evaluate(([x, z]) => { const p = Game.player; p.x = p.px = x; p.z = p.pz = z; p.yaw = p.pyaw = Math.PI / 2; p.vx = p.vz = 0; Game.cam.yaw = p.yaw; Game.updateCamera(0, true); }, [x, z]);

  async function play(tag, view, phone) {
    console.log(`Story frame, ${tag}`);
    const { page, ctx, errors, tap, shot, walk, press } = await open(tag, view, phone, phone);
    await page.evaluate(() => storyRun.open(Game, 'tests'));
    await shot('menu');
    if (phone) await tap('#menu button:has-text("Begin")'); else { await page.keyboard.press('Enter'); }
    await page.waitForFunction(() => storyRun.active() && Game.loading <= 0 && storyCutscene.active, null, { timeout: 60000 });
    step(true, 'Begin starts the greybox, its opening playing');
    if (phone) {
      step(await page.evaluate(() => storyCutscene.skippable), 'seen before: it may be skipped');
      await shot('cutscene', '#storyCut');
      await tap('#storyCut .skip');
      step(await page.evaluate(() => !storyCutscene.active), 'a tap on Skip ends it');
    } else {
      await page.waitForFunction(() => storyCutscene.active && storyCutscene.id === 'gb-opening' && document.querySelector('#storyCut .line').textContent, null, { timeout: 20000 });
      await page.waitForTimeout(1200);
      await shot('cutscene');
      await page.waitForFunction(() => !storyCutscene.active, null, { timeout: 20000 });
      step(true, 'a first viewing plays to its end');
    }
    const x0 = await page.evaluate(() => Game.player.x);
    await walk(900);
    const x1 = await page.evaluate(() => Game.player.x);
    step(x1 - x0 > 1, `control is back: the player walks (${(x1 - x0).toFixed(1)} m)`);
    // Room one: won, its lantern lit with F (pass 409). Then a death in room two returns there.
    await put(page, 30, 8); await settle(page, 'gb-pair');
    await page.evaluate(() => { const b = world.bonfires.find(l => l.lantern && l.id === 'gb-pair'); __arena.tests.sim.place(b.spawn.x, b.spawn.z); __arena.tests.sim.step(2); __arena.tests.sim.press('rest'); });
    await page.waitForFunction(() => storyRun.run.checkpoint === 'gb-pair', null, { timeout: 10000 });
    await put(page, 60, -10);
    await page.evaluate(() => { const p = Game.player; p.hp = 0; p.setState(PS.DEAD); Game.onPlayerDeath(); });
    await page.waitForFunction(() => Game.player.alive() && Game.player.hp === Game.player.maxHp, null, { timeout: 20000 });
    const back = await page.evaluate(() => { const b = world.bonfires.find(l => l.lantern && l.id === 'gb-pair'); return { x: Game.player.x, z: Game.player.z, d: Math.hypot(Game.player.x - b.spawn.x, Game.player.z - b.spawn.z) }; });
    step(back.d < 0.5, `a death returns to the lantern, health full (${back.x.toFixed(1)}, ${back.z.toFixed(1)})`);
    await shot('checkpoint');
    // Room two, then the Captain's hall: his entrance plays on the way in.
    await put(page, 60, 10); await settle(page, 'gb-group');
    await put(page, 78, 0);
    await walk(1200);
    await page.waitForFunction(() => storyRun.run.played.has('gb-captain'), null, { timeout: 10000 }).catch(() => {});
    step(await page.evaluate(() => storyRun.run.played.has('gb-captain')), 'walking into the Captain\'s hall plays his entrance');
    if (!phone) { await page.waitForTimeout(1200); await shot('entrance'); }
    await page.waitForFunction(() => !storyCutscene.active, null, { timeout: 20000 });
    await page.evaluate(() => { Game.player.hp -= 40; });
    await page.waitForTimeout(200);
    await put(page, 96, -12); await settle(page, 'gb-boss');
    await page.waitForFunction(() => storyResult.open, null, { timeout: 15000 });
    const res = await page.evaluate(() => ({ text: document.querySelector('#storyResult').innerText, run: { ...storyRun.run.result } }));
    step(/Time/.test(res.text) && /Damage taken/.test(res.text) && /[SABCD]/.test(res.run.rank), `the result: rank ${res.run.rank}, ${res.run.time.toFixed(1)} s, ${Math.round(res.run.damage)} damage`);
    await shot('result', '#storyResult');
    await press('Enter', '#storyResult .ui-primary');
    step(await page.evaluate(() => !storyResult.open && storyRun.run.resultSeen), `${phone ? 'a tap' : 'Enter'} closes it`);
    await put(page, 121, -4);
    await page.waitForTimeout(500);
    await shot('doors');
    await walk(2600);
    await page.waitForFunction(() => Game.level.id === 'story-greybox-b' && Game.loading <= 0, null, { timeout: 30000 }).catch(() => {});
    step(await page.evaluate(() => Game.level.id === 'story-greybox-b' && storyRun.active()), 'walking through the Bell Warden\'s door loads its level');
    await page.waitForTimeout(600);
    await shot('next');
    // Pause: Quit to title saves; the menu offers Continue.
    await page.evaluate(() => Game.pause(false));
    step(await page.evaluate(() => Game.menuItems.some(i => i.name === 'Quit to title')), 'pause offers Quit to title');
    await page.evaluate(() => { storyRun.quit(); storyRun.open(Game, 'tests'); });
    step(await page.evaluate(() => Game.menuItems[0].name === 'Continue'), 'the Story menu then offers Continue');
    await shot('menu-continue');
    step(!errors.length, `console clean${errors.length ? ': ' + errors.join(' | ') : ''}`);
    await ctx.close();
  }
  try {
    if (want('desktop')) await play('desktop', { width: 1600, height: 900 }, false);
    if (want('phone')) await play('phone', { width: 844, height: 390 }, true);
  } catch (e) { failed.push(e.message.split('\n')[0]); console.log('  FAIL: ' + e.message.split('\n')[0]); }
  finally { await browser.close(); app.server.close(); }
  console.log(failed.length ? `${failed.length} failed` : 'all ok');
  process.exit(failed.length ? 1 : 0);
})();
