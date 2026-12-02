'use strict';
// The touch controls (js/touch.js, PLAN.md item 9 slice a) played with touch only, at phone landscape in headless Edge
// with touch emulation: Practice against a boss and Boss Rush alone, from the title by taps. Each check says what it
// saw; the frames land in docs/scorecard/now/ (phone-practice, phone-rush). Exit 1 on a failed check or a page error.
// Usage: node tools/touch-check.cjs [practice|rush ...]   (no part = both)
require('../tests/low-priority.cjs');
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const { chromium } = require('../tests/browser.cjs');
const { createServer } = require('../server/index.cjs');

const out = path.join(__dirname, '..', 'docs', 'scorecard', 'now');
const parts = process.argv.slice(2), want = p => !parts.length || parts.includes(p);
const W = 844, H = 390;   // an iPhone 14 held sideways (CSS px)

(async () => {
  fs.mkdirSync(out, { recursive: true });
  const app = createServer({ dev: true }); await new Promise(r => app.server.listen(0, '127.0.0.1', r));
  const url = `http://127.0.0.1:${app.server.address().port}/combat-arena-3d.html#dev`;
  const browser = await chromium.launch({ channel: 'msedge', headless: true });
  const errors = [];
  const open = async () => {
    const ctx = await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
    const page = await ctx.newPage();
    page.on('pageerror', e => errors.push(e.message.slice(0, 200)));
    // ERR_FAILED: the lobby address refused on purpose (rush)
    page.on('console', m => { if (m.type() === 'error' && !/ERR_FAILED/.test(m.text())) errors.push('console: ' + m.text().slice(0, 200)); });
    await page.addInitScript(() => {
      localStorage.setItem('combat-arena-3d.settings', JSON.stringify({ graphics: 'normal', volume: 0, lessons: false }));
      localStorage.setItem('combatArena.onlineName', 'Wanderer'); localStorage.setItem('combatArena.sparring', JSON.stringify({ done: true }));
    });
    await page.goto(url); await page.waitForFunction(() => window.__arenaReady, null, { timeout: 120000 });
    const cdp = await ctx.newCDPSession(page);
    // Touch points by id: start, move and end, several fingers at once as a phone sends them.
    const fingers = new Map();
    const send = (type) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: [...fingers.entries()].map(([id, [x, y]]) => ({ x, y, id })) });
    const t = {
      async start(id, x, y) { fingers.set(id, [x, y]); await send('touchStart'); },
      async move(id, x, y) { fingers.set(id, [x, y]); await send('touchMove'); },
      async end(id) { const [x, y] = fingers.get(id); fingers.delete(id); await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [...fingers.entries()].map(([i, [a, b]]) => ({ x: a, y: b, id: i })) }); void x; void y; },
      async tap(x, y, hold = 60) { await this.start(9, x, y); await page.waitForTimeout(hold); await this.end(9); },
    };
    const centre = sel => page.locator(sel).evaluate(e => { const r = e.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; });
    const tapEl = async (sel, hold) => { const [x, y] = await centre(sel); await t.tap(x, y, hold); };
    return { page, t, centre, tapEl };
  };
  const ok = (cond, what) => { assert.ok(cond, what); console.log('  ok:', what); };
  // The controls in a fight: stick, camera, tap to lock, light, deflect, heavy hold, pause.
  const play = async ({ page, t, centre, tapEl }, tag) => {
    await page.waitForFunction(() => !document.getElementById('touchPad').hidden, null, { timeout: 30000 });
    ok(true, `${tag}: the touch controls show in play`);
    const p0 = await page.evaluate(() => ({ x: Game.player.x, z: Game.player.z }));
    await t.start(1, 160, 260); await t.move(1, 160, 230); await t.move(1, 160, 200);
    await page.waitForTimeout(700);
    const tilt = await page.evaluate(() => Math.hypot(touch.move.x, touch.move.y));
    await t.end(1);
    const p1 = await page.evaluate(() => ({ x: Game.player.x, z: Game.player.z }));
    ok(tilt > 0.9 && Math.hypot(p1.x - p0.x, p1.z - p0.z) > 1, `${tag}: the left-thumb stick walks the player (${Math.hypot(p1.x - p0.x, p1.z - p0.z).toFixed(2)} m)`);
    ok(await page.evaluate(() => touch.move.x === 0 && touch.move.y === 0), `${tag}: letting go stops it`);
    // The lock button lets the boss go; the right half then turns the camera; a tap on the boss locks it again.
    if (await page.evaluate(() => !!Game.lock)) { await tapEl('[data-touch=lock]'); await page.waitForTimeout(150); }
    ok(await page.evaluate(() => !Game.lock), `${tag}: the lock button lets go of the lock`);
    const yaw0 = await page.evaluate(() => Game.cam.yaw);
    await t.start(2, 560, 120); for (let i = 1; i <= 6; i++) await t.move(2, 560 - i * 15, 120); await t.end(2);
    await page.waitForTimeout(100);
    const yaw1 = await page.evaluate(() => Game.cam.yaw);
    ok(Math.abs(yaw1 - yaw0) > 0.15, `${tag}: a right-half drag turns the camera (${(yaw1 - yaw0).toFixed(2)} rad)`);
    // Turn to the boss, then tap it where it is drawn.
    await page.evaluate(() => { const e = Game.enemies.find(x => x.alive() && x.isBoss()); Game.cam.yaw = Math.atan2(e.x - Game.player.x, e.z - Game.player.z); });
    await page.waitForTimeout(400);
    const at = await page.evaluate(() => { const e = Game.enemies.find(x => x.alive() && x.isBoss()), v = Game.inView(e); return v && [(v.x + 1) / 2 * innerWidth, (1 - v.y) / 2 * innerHeight]; });
    ok(!!at, `${tag}: the boss is on screen to tap`);
    await t.tap(at[0], at[1]); await page.waitForTimeout(150);
    ok(await page.evaluate(() => !!Game.lock && Game.lock.isBoss()), `${tag}: a tap on the boss locks onto it`);
    // Light: the swing starts. Deflect held: the guard is up.
    const states = async (sel, hold) => {
      await page.evaluate(() => { window.__states = new Set(); window.__watch = setInterval(() => __states.add(Game.player.state), 16); });
      await tapEl(sel, hold); await page.waitForTimeout(250);
      return page.evaluate(() => { clearInterval(__watch); return [...__states]; });
    };
    const light = await states('[data-touch=light]');
    ok(light.includes(PS_ATTACK), `${tag}: the light button swings (${light.join(', ')})`);
    await page.waitForTimeout(700);
    const guard = await states('[data-touch=deflect]', 500);
    ok(guard.includes(PS_BLOCK), `${tag}: the deflect button held guards (${guard.join(', ')})`);
    await page.waitForTimeout(500);
    const heavy = await states('[data-touch=heavy]', 300);
    ok(heavy.some(s => s !== PS_IDLE), `${tag}: the heavy button acts (${heavy.join(', ')})`);
    await page.waitForTimeout(900);
    // A finger on the stick and one on light at once: both count.
    const q0 = await page.evaluate(() => ({ x: Game.player.x, z: Game.player.z }));
    await t.start(1, 150, 250); await t.move(1, 110, 250);
    const [lx, ly] = await centre('[data-touch=light]'); await t.start(3, lx, ly); await page.waitForTimeout(80); await t.end(3);
    await page.waitForTimeout(500); await t.end(1);
    const q1 = await page.evaluate(() => ({ x: Game.player.x, z: Game.player.z }));
    ok(Math.hypot(q1.x - q0.x, q1.z - q0.z) > 0.3, `${tag}: two thumbs at once (stick and light) both count`);
    await page.waitForTimeout(300);
    await page.screenshot({ path: path.join(out, `phone-${tag}.jpg`), type: 'jpeg', quality: 72 });
    await tapEl('[data-touch=pause]'); await page.waitForTimeout(200);
    ok(await page.evaluate(() => Game.mode === 'pause' && document.getElementById('touchPad').hidden), `${tag}: the pause button pauses and the controls step aside`);
  };
  let PS_ATTACK, PS_BLOCK, PS_IDLE;
  try {
    if (want('practice')) {
      const s = await open(), { page, tapEl } = s;
      ({ PS_ATTACK, PS_BLOCK, PS_IDLE } = await page.evaluate(() => ({ PS_ATTACK: PS.ATTACK, PS_BLOCK: PS.BLOCK, PS_IDLE: PS.IDLE })));
      console.log('Practice, by touch');
      await page.waitForFunction(() => Game.screen === 'main');
      await tapEl('#menu button:has-text("Practice")'); await page.waitForFunction(() => Game.screen === 'practice');
      await tapEl('#menu button:has-text("Fight a boss")'); await page.waitForFunction(() => Game.screen === 'practiceBosses');
      await page.locator('#menu button:has-text("Pillager Captain")').first().scrollIntoViewIfNeeded();
      await tapEl('#menu button:has-text("Pillager Captain") >> nth=0');
      await page.waitForFunction(() => Game.mode === 'play' && Game.loading <= 0, null, { timeout: 60000 });
      await play(s, 'practice');
      await page.context().close();
    }
    if (want('rush')) {
      const s = await open(), { page, tapEl } = s;
      ({ PS_ATTACK, PS_BLOCK, PS_IDLE } = await page.evaluate(() => ({ PS_ATTACK: PS.ATTACK, PS_BLOCK: PS.BLOCK, PS_IDLE: PS.IDLE })));
      console.log('Boss Rush alone, by touch');
      await page.route('**/api/lobby', route => route.abort());
      await page.waitForFunction(() => Game.screen === 'main');
      await tapEl('#menu button:has-text("Boss Rush")');
      await page.locator('#lobbyPrivate').waitFor({ state: 'visible', timeout: 30000 });
      await tapEl('#lobbyPrivate');
      await page.locator('#abilityScreen').waitFor({ timeout: 90000 });
      await page.waitForTimeout(700);
      await tapEl('#abilityChoices button >> nth=0'); await page.waitForTimeout(200);
      const confirm = page.locator('#abilityScreen button:has-text("Confirm")');
      if (await confirm.isVisible()) await tapEl('#abilityScreen button:has-text("Confirm")');
      await page.locator('#abilityScreen').waitFor({ state: 'hidden', timeout: 30000 });
      ok(await page.evaluate(() => multiplayer.alone), 'rush: the run is Boss Rush alone');
      await page.waitForFunction(() => !document.getElementById('touchPad').hidden, null, { timeout: 30000 });
      const keyed = await page.evaluate(() => Object.keys(Game.player.kit.pressed));
      await page.waitForTimeout(300);
      const shown = await page.evaluate(() => [...document.querySelectorAll('#touchPad .touch-ability:not(.empty)')].length);
      ok(shown === keyed.length, `rush: the ability buttons show the keyed abilities picked (${keyed.join(', ') || 'none keyed'}; ${shown} shown)`);
      if (keyed.length) {   // a press of its button reaches the ability: it fires, or says it is not charged yet
        await page.evaluate(() => { window.__ab = []; events.on('abilityPress', d => d.body === Game.player && __ab.push('press')); events.on('abilityNotReady', d => d.body === Game.player && __ab.push('notReady')); });
        const n = await page.evaluate(k => ABILITY_KEYS.indexOf(k) + 1, keyed[0]);
        await s.tapEl(`[data-touch=ability${n}]`); await page.waitForTimeout(200);
        const ab = await page.evaluate(() => __ab);
        ok(ab.length > 0, `rush: the ability button presses ${keyed[0]} (${ab.join(', ')})`);
      }
      await play(s, 'rush');
      await page.context().close();
    }
    assert.deepEqual(errors, [], 'no page errors');
    console.log('touch-check: passed');
  } finally { await browser.close(); await app.close(); }
})().catch(e => { console.error(e); process.exit(1); });
