'use strict';
// Every screen at phone landscape, by touch only (PLAN.md item 9 slice b): the menus, Story, the lobby online, the
// loadout panel (Abilities), a crate, and a gamepad paired to the phone. 844x390 (an iPhone 14 held sideways), touch
// emulation, headless Edge. Each screen is reached by taps from the title, audited against the design-audit rule
// book's measurable rules and shot as docs/scorecard/now/phone-<screen>.jpg:
//   MENU-03  every visible control is at least 44x44 CSS px
//   TYP-01   no text under 12 px; body text under 14 px is listed
//   reach    every control is inside the screen or inside something that scrolls to it; the page never scrolls sideways
// Exit 1 on a failed rule, a failed step or a page error. The touch controls in a fight: tools/touch-check.cjs.
// Usage: node tools/phone-screens.cjs [menus|story|lobby|crate|pad ...]   (no part = all)
require('../tests/low-priority.cjs');
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const { chromium } = require('../tests/browser.cjs');
const { createServer } = require('../server/index.cjs');

const out = path.join(__dirname, '..', 'docs', 'scorecard', 'now');
const parts = process.argv.slice(2), want = p => !parts.length || parts.includes(p);
const W = 844, H = 390;
const SAVE = { v: 2, xp: 1000, crates: 2, owned: ['keen-edge', 'iron-blood', 'breaker', 'keen-eye', 'light-step', 'quick-draught', 'fire-burst',
  'mending', 'grave-hound', 'counterstep', 'thunder-call', 'time-rift', 'cold-riposte', 'bastion', 'pyre'], off: [], counted: [], name: 'Wanderer' };

// In the page: the measurable rules on what is on screen now. `scope` limits it to one root (a panel over the game).
function audit(scope) {
  const root = scope ? document.querySelector(scope) : document.body, vw = innerWidth, vh = innerHeight, bad = [], small = [];
  const shown = el => { for (let e = el; e && e !== document.documentElement; e = e.parentElement) { const c = getComputedStyle(e); if (c.display === 'none' || c.visibility === 'hidden' || +c.opacity === 0 || e.hidden) return false; } return true; };
  const name = el => (el.id ? '#' + el.id : el.tagName.toLowerCase() + (el.className && typeof el.className === 'string' ? '.' + el.className.trim().split(/\s+/)[0] : '')) + ` "${(el.textContent || el.getAttribute('aria-label') || '').trim().replace(/\s+/g, ' ').slice(0, 24)}"`;
  const scroller = el => { for (let e = el.parentElement; e; e = e.parentElement) { const c = getComputedStyle(e); if (/(auto|scroll)/.test(c.overflowY + c.overflowX) && (e.scrollHeight > e.clientHeight + 1 || e.scrollWidth > e.clientWidth + 1)) return e; } return null; };
  if (document.documentElement.scrollWidth > vw + 1) bad.push(`reach: the page scrolls sideways (${document.documentElement.scrollWidth} px wide)`);
  const controls = [...root.querySelectorAll('button, input:not([type=hidden]), select:not(.ui-mirror), a[href], [role=button], [role=slider], [tabindex="0"]')].filter(e => !e.closest('#touchPad') && shown(e));
  for (const el of controls) {
    const r = el.getBoundingClientRect();
    if (!r.width || !r.height) continue;
    if (r.width < 43.5 || r.height < 43.5) bad.push(`MENU-03: ${name(el)} is ${r.width.toFixed(0)}x${r.height.toFixed(0)}`);
    const off = r.right <= 0 || r.bottom <= 0 || r.left >= vw || r.top >= vh || r.left < -1 || r.right > vw + 1 || r.top < -1 || r.bottom > vh + 1;
    if (off && !scroller(el)) bad.push(`reach: ${name(el)} sits at ${r.left.toFixed(0)},${r.top.toFixed(0)}-${r.right.toFixed(0)},${r.bottom.toFixed(0)} with nothing to scroll it in`);
  }
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  const seen = new Set();
  for (let n = walker.nextNode(); n; n = walker.nextNode()) {
    const el = n.parentElement;
    if (!n.textContent.trim() || seen.has(el) || el.closest('#touchPad, svg, script, style, option') || !shown(el)) continue;
    seen.add(el);
    const r = el.getBoundingClientRect(); if (!r.width || !r.height) continue;
    const px = parseFloat(getComputedStyle(el).fontSize);
    if (px < 11.5) bad.push(`TYP-01: ${name(el)} at ${px.toFixed(1)} px`);
    else if (px < 13.5) small.push(`${name(el)} ${px.toFixed(1)}px`);
  }
  return { bad: [...new Set(bad)], small: [...new Set(small)].slice(0, 12) };
}

(async () => {
  fs.mkdirSync(out, { recursive: true });
  const app = createServer({ dev: true }); await new Promise(r => app.server.listen(0, '127.0.0.1', r));
  const url = `http://127.0.0.1:${app.server.address().port}/combat-arena-3d.html`;
  const browser = await chromium.launch({ channel: 'msedge', headless: true });
  const errors = [], failed = [];
  const open = async (save = SAVE, query = '') => {
    const ctx = await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
    const page = await ctx.newPage();
    page.on('pageerror', e => errors.push(e.message.slice(0, 200)));
    page.on('console', m => { if (m.type() === 'error' && !/ERR_FAILED/.test(m.text())) errors.push('console: ' + m.text().slice(0, 200)); });
    await page.addInitScript(save => {
      localStorage.setItem('combat-arena-3d.settings', JSON.stringify({ graphics: 'normal', volume: 0, lessons: false }));
      localStorage.setItem('combatArena.onlineName', 'Wanderer'); localStorage.setItem('combatArena.sparring', JSON.stringify({ done: true }));
      if (save) localStorage.setItem('arena.progress', JSON.stringify(save));
    }, save);
    await page.goto(url + query); await page.waitForFunction(() => window.__arenaReady, null, { timeout: 120000 });
    const cdp = await ctx.newCDPSession(page);
    const tap = async (x, y) => {
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y, id: 9 }] });
      await page.waitForTimeout(50);
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
      await page.waitForTimeout(120);
    };
    // A tap on an element where it is drawn, scrolled into view first as a thumb would.
    const tapEl = async sel => {
      const loc = page.locator(sel).first();
      await loc.waitFor({ state: 'visible', timeout: 30000 });
      await loc.scrollIntoViewIfNeeded();
      const r = await loc.boundingBox();
      await tap(r.x + r.width / 2, r.y + r.height / 2);
    };
    return { page, ctx, cdp, tap, tapEl };
  };
  const check = async (page, screen, scope) => {
    await page.waitForTimeout(350);
    const r = await page.evaluate(audit, scope || null);
    await page.screenshot({ path: path.join(out, `phone-${screen}.jpg`), type: 'jpeg', quality: 72 });
    console.log(`  ${r.bad.length ? 'FAIL' : 'ok'}: ${screen}` + (r.small.length ? `  (12-13 px: ${r.small.length})` : ''));
    for (const b of r.bad) { console.log('     ' + b); failed.push(`${screen}: ${b}`); }
    return r;
  };
  const step = (cond, what) => { if (!cond) failed.push('step: ' + what); console.log(`  ${cond ? 'ok' : 'FAIL'}: ${what}`); };
  try {
    if (want('menus')) {
      console.log('Menus, by touch');
      const { page, tapEl } = await open();
      await page.waitForFunction(() => Game.screen === 'main');
      await check(page, 'title');
      const visit = async (from, label, screen, frame) => {
        try { await visitOnce(from, label, screen, frame); } catch (e) { step(false, `${label}: ${e.message.split('\n')[0]}`); await page.evaluate(s => Game.showMenu(s), from); }
      };
      const visitOnce = async (from, label, screen, frame) => {
        await tapEl(`#menu button:has-text("${label}")`);
        await page.waitForFunction(s => Game.screen === s, screen, { timeout: 10000 }).catch(() => {});
        step(await page.evaluate(s => Game.screen === s, screen), `${label} opens ${screen}`);
        await check(page, frame || screen);
        await tapEl('#menu .menu-back');
        await page.waitForFunction(s => Game.screen === s, from, { timeout: 10000 }).catch(() => {});
        step(await page.evaluate(s => Game.screen === s, from), `Back from ${screen} returns to ${from}`);
      };
      await visit('main', 'Options', 'options');
      await visit('main', 'Controls', 'controls');
      await visit('main', 'Changelog', 'changelog');
      await tapEl('#menu button:has-text("Practice")'); await page.waitForFunction(() => Game.screen === 'practice');
      await check(page, 'practice-menu');
      await visit('practice', 'Fight a boss', 'practiceBosses', 'practice-bosses');
      await visit('practice', 'Fight an enemy', 'practiceEnemies', 'practice-enemies');
      await visit('practice', 'Play a level', 'practiceLevels', 'practice-levels');
      await visit('practice', 'Several at once', 'practiceGroup', 'practice-group');
      // Pause in a fight, then its Options and Controls.
      await tapEl('#menu button:has-text("Fight a boss")'); await page.waitForFunction(() => Game.screen === 'practiceBosses');
      await tapEl('#menu button:has-text("Captain Brann")');
      await page.waitForFunction(() => Game.mode === 'play' && Game.loading <= 0, null, { timeout: 60000 });
      await tapEl('[data-touch=pause]'); await page.waitForFunction(() => Game.mode === 'pause');
      await check(page, 'pause');
      await visit('pause', 'Options', 'options', 'pause-options');
      await page.context().close();
    }
    // The left thumb's stick walks the player, wherever the fight is (Story, online).
    const walks = async ({ page, cdp }, tag) => {
      await page.waitForFunction(() => !document.getElementById('touchPad').hidden, null, { timeout: 30000 }).catch(() => {});
      step(await page.evaluate(() => !document.getElementById('touchPad').hidden), `${tag}: the touch controls show in play`);
      const p0 = await page.evaluate(() => ({ x: Game.player.x, z: Game.player.z }));
      const pt = (x, y) => ({ type: 'touchMove', touchPoints: [{ x, y, id: 1 }] });
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: 160, y: 260, id: 1 }] });
      await cdp.send('Input.dispatchTouchEvent', pt(160, 230)); await cdp.send('Input.dispatchTouchEvent', pt(160, 200));
      await page.waitForTimeout(800);
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
      const p1 = await page.evaluate(() => ({ x: Game.player.x, z: Game.player.z }));
      const d = Math.hypot(p1.x - p0.x, p1.z - p0.z);
      step(d > 1, `${tag}: the stick walks the player (${d.toFixed(2)} m)`);
    };
    if (want('crate')) {
      console.log('Abilities and a crate, by touch');
      const { page, tapEl } = await open();
      await page.waitForFunction(() => Game.screen === 'main');
      await tapEl('#menu button:has-text("Abilities")');
      await page.waitForFunction(() => crateScreen.open, null, { timeout: 10000 });
      await check(page, 'abilities', '#crates');
      await tapEl('#cratesOpen');
      await page.waitForFunction(() => crateScreen.rolling, null, { timeout: 5000 }).catch(() => {});
      await page.waitForFunction(() => !crateScreen.rolling, null, { timeout: 20000 });
      await page.waitForTimeout(600);
      step(await page.evaluate(() => !document.getElementById('rollReveal').hidden), 'a tap opens a crate and it lands');
      await check(page, 'crate', '#crates');
      await tapEl('#rollDone'); await page.waitForTimeout(300);
      await tapEl('#cratesBack');
      await page.waitForFunction(() => !crateScreen.open, null, { timeout: 5000 }).catch(() => {});
      step(await page.evaluate(() => !crateScreen.open && Game.screen === 'main'), 'Back closes Abilities to the title');
      await page.context().close();
    }
    if (want('story')) {
      console.log('Story, by touch');
      const s = await open(), { page, tapEl } = s;
      await page.waitForFunction(() => Game.screen === 'main');
      await tapEl('#menu button:has-text("Story")');
      await page.waitForFunction(() => Game.screen === 'storyRun', null, { timeout: 15000 });
      await check(page, 'story-menu');
      await tapEl('#menuList .ui-primary');   // Begin (or Continue): the pirate story, from Gull Rock (pass 262)
      await page.waitForFunction(() => Game.mode === 'play' && Game.loading <= 0 && !Game.pendingLoad, null, { timeout: 90000 });
      step(await page.evaluate(() => storyRun.active()), 'Story starts from the title by two taps');
      await page.waitForTimeout(1500);
      await page.evaluate(() => { if (storyCutscene.active) storyCutscene.stop(); });
      await walks(s, 'story');
      await page.waitForTimeout(400);
      await check(page, 'story', '#hud');
      await tapEl('[data-touch=pause]'); await page.waitForFunction(() => Game.mode === 'pause');
      await check(page, 'story-pause');
      await page.context().close();
    }
    if (want('lobby')) {
      console.log('The lobby online, by touch');
      const s = await open(), { page, tapEl } = s;
      await page.waitForFunction(() => Game.screen === 'main');
      await tapEl('#menu button:has-text("Boss Rush")');
      await page.waitForFunction(() => !document.getElementById('lobbyLeader').hidden, null, { timeout: 30000 });
      await check(page, 'lobby');
      await tapEl('#lobbyCollection'); await page.waitForFunction(() => crateScreen.open, null, { timeout: 10000 });
      await check(page, 'lobby-abilities', '#crates');
      await tapEl('#cratesBack'); await page.waitForFunction(() => !crateScreen.open, null, { timeout: 5000 });
      await tapEl('#lobbyStart');
      await page.locator('#abilityScreen').waitFor({ timeout: 90000 }); await page.waitForTimeout(800);
      await check(page, 'rush-pick', '#abilityScreen');
      await tapEl('#abilityChoices button'); await page.waitForTimeout(200);
      if (await page.locator('#abilityScreen button:has-text("Confirm")').isVisible()) await tapEl('#abilityScreen button:has-text("Confirm")');
      await page.locator('#abilityScreen').waitFor({ state: 'hidden', timeout: 30000 });
      step(await page.evaluate(() => multiplayer.active() && !multiplayer.alone), 'the run is online, in the lobby');
      await walks(s, 'online');
      await page.waitForTimeout(1200);
      await check(page, 'online', '#hud');
      // A corner tip showing (the controls box) pushes the party list down: they never overlap.
      await page.evaluate(() => { const t = document.getElementById('controlsTips'); t.hidden = false; t.classList.remove('hidden'); });
      await page.waitForTimeout(300);
      const gap = await page.evaluate(() => document.getElementById('onlineParty').getBoundingClientRect().top - document.getElementById('aTL').getBoundingClientRect().bottom);
      step(gap >= 0, `online: the party list sits under the corner's bars and tips (${gap.toFixed(0)} px)`);
      await page.context().close();
    }
    if (want('pad')) {
      // A gamepad paired to the phone: a stand-in for navigator.getGamepads, pressed and pushed by the script.
      console.log('A gamepad on the phone');
      const s = await open(), { page, tapEl, tap } = s;
      await page.evaluate(() => {
        const buttons = Array.from({ length: 17 }, () => ({ pressed: false, value: 0 }));
        window.__pad = { id: 'Xbox Wireless Controller (STANDARD GAMEPAD)', index: 0, connected: true, mapping: 'standard', buttons, axes: [0, 0, 0, 0] };
        navigator.getGamepads = () => [window.__pad];
      });
      await page.waitForFunction(() => Game.screen === 'main');
      await tapEl('#menu button:has-text("Practice")'); await page.waitForFunction(() => Game.screen === 'practice');
      await tapEl('#menu button:has-text("Fight a boss")'); await page.waitForFunction(() => Game.screen === 'practiceBosses');
      await tapEl('#menu button:has-text("Captain Brann")');
      await page.waitForFunction(() => Game.mode === 'play' && Game.loading <= 0, null, { timeout: 60000 });
      await page.waitForFunction(() => !document.getElementById('touchPad').hidden, null, { timeout: 30000 });
      const p0 = await page.evaluate(() => ({ x: Game.player.x, z: Game.player.z }));
      await page.evaluate(() => { __pad.axes[1] = -1; }); await page.waitForTimeout(800); await page.evaluate(() => { __pad.axes[1] = 0; });
      const p1 = await page.evaluate(() => ({ x: Game.player.x, z: Game.player.z }));
      step(Math.hypot(p1.x - p0.x, p1.z - p0.z) > 1, `pad: its stick walks the player (${Math.hypot(p1.x - p0.x, p1.z - p0.z).toFixed(2)} m)`);
      step(await page.evaluate(() => document.getElementById('touchPad').hidden && !document.documentElement.classList.contains('touch')), 'pad: the touch controls step aside for it');
      await page.evaluate(() => { window.__st = new Set(); window.__w = setInterval(() => __st.add(Game.player.state), 16); __pad.buttons[5].pressed = true; });
      await page.waitForTimeout(80); await page.evaluate(() => { __pad.buttons[5].pressed = false; }); await page.waitForTimeout(300);
      step(await page.evaluate(() => { clearInterval(__w); return __st.has(PS.ATTACK); }), 'pad: RB swings');
      await check(page, 'pad', '#hud');
      await tap(600, 120); await page.waitForTimeout(300);
      step(await page.evaluate(() => !document.getElementById('touchPad').hidden), 'pad: a touch brings the touch controls back');
      await page.evaluate(() => { __pad.buttons[9].pressed = true; }); await page.waitForTimeout(80); await page.evaluate(() => { __pad.buttons[9].pressed = false; });
      await page.waitForFunction(() => Game.mode === 'pause', null, { timeout: 3000 }).catch(() => {});
      step(await page.evaluate(() => Game.mode === 'pause'), 'pad: Start pauses');
      await page.context().close();
    }
    assert.deepEqual(errors, [], 'no page errors');
  } finally { await browser.close(); await app.close(); }
  if (failed.length) { console.log(`phone-screens: ${failed.length} failed`); process.exit(1); }
  console.log('phone-screens: passed');
})().catch(e => { console.error(e); process.exit(1); });
