'use strict';
// The three ways to play, all always on (pass 410; docs/combat-freeflow.md "Inputs"), each driven alone in the real page
// in Corvel's first fight (the beach Harpooner): the keyboard by Playwright's keys; the mouse by mouse events on the
// canvas, under the scripted page's own pointer lock (js/boot.js: a page with navigator.webdriver never takes the real
// one, which would trap the PC's mouse); the controller through a stubbed navigator.getGamepads (a standard-mapping Xbox
// pad), so the real poll runs every frame. Each scheme moves, attacks, counters, dodges, jumps, stuns, interacts and
// turns the camera, and the HUD's prompts show its own keys. With the mouse and the right stick, the camera then rests:
// it must hold for the rest time and come back to the automatic camera by a glide, never a jump.
// ARENA_SHOTS=<dir> saves the HUD's tips for each scheme (input-<scheme>.jpg). Exit 1 on a failed check.
// Every wait and every timing check counts the game's own clock (input.clock, one fixed step at a time), never the
// wall: on CI's software GL a frame takes several times as long and the game runs slower than real time (at most
// CONFIG.maxSteps steps a frame), so a wait of wall time saw too little game (main 52f50b7c, run 47536944159).
// Usage: node tools/browser-lock.cjs run <pass> -- node tests/input-schemes-browser.cjs
const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs');
const SHOTS = process.env.ARENA_SHOTS || null;
// On software GL (CI) the page draws a quarter of the pixels (tests/browser.cjs), unless its frames are kept.
if (process.env.ARENA_SOFTWARE_GL === '1' && !SHOTS && !process.env.ARENA_VIEW) process.env.ARENA_VIEW = 'small';
const { chromium } = require('./browser.cjs');
const { createServer } = require('../server/index.cjs');

const PAD = { a: 0, b: 1, x: 2, y: 3, lb: 4, rb: 5, lt: 6, rt: 7, r3: 11 };

(async () => {
  const app = createServer({ dev: true });
  await new Promise(resolve => app.server.listen(0, '127.0.0.1', resolve));
  const browser = await chromium.launch({ channel: 'msedge', headless: true }), errors = [];
  const page = await (await browser.newContext({ viewport: { width: 1280, height: 720 } })).newPage();
  page.on('pageerror', e => errors.push(e.message));
  await page.addInitScript(() => {
    localStorage.setItem('combat-arena-3d.settings', JSON.stringify({ graphics: 'bare', volume: 0, music: 0 }));
    localStorage.setItem('combatArena.sparring', JSON.stringify({ done: true }));
    const pad = { index: 0, id: 'Xbox Wireless Controller (STANDARD GAMEPAD Vendor: 045e Product: 0b13)', connected: true, mapping: 'standard',
      timestamp: 0, buttons: Array.from({ length: 17 }, () => ({ pressed: false, touched: false, value: 0 })), axes: [0, 0, 0, 0] };
    window.__pad = pad;
    navigator.getGamepads = () => [{ ...pad, buttons: pad.buttons.map(b => ({ ...b })), axes: [...pad.axes] }];
  });
  // Waits for <s> seconds of the game's own time (fixed steps), however slowly the page draws.
  const gameWait = s => page.evaluate(s => new Promise(r => { const end = input.clock + s; (function f() { input.clock >= end ? r() : requestAnimationFrame(f); })(); }), s);
  const frames = n => page.evaluate(n => new Promise(r => { let k = 0; const f = () => ++k >= n ? r() : requestAnimationFrame(f); requestAnimationFrame(f); }), n);
  let failures = 0;
  const check = (ok, what) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`); if (!ok) failures++; };
  try {
    await page.goto(`http://127.0.0.1:${app.server.address().port}/combat-arena-3d.html#dev`);
    await page.waitForFunction(() => window.__arenaReady, null, { timeout: 120000 });
    // Corvel as a Story run, its opening stopped; the player 6 m from the beach Harpooner, woken, facing him. A watcher
    // each frame keeps the player whole (a test of the hands, not of the fight) and records what happened.
    await page.evaluate(() => storyRun.begin('corvel'));
    await page.waitForFunction(() => Game.level && Game.level.id === 'corvel' && Game.loading <= 0 && Game.zones.some(q => q.id === 'cv-beach'), null, { timeout: 60000 })
      .catch(async e => { console.log(await page.evaluate(() => JSON.stringify({ mode: Game.mode, screen: Game.screen, level: Game.level && Game.level.id, loading: Game.loading, zones: (Game.zones || []).map(z => z.id), cut: storyCutscene.active }))); throw e; });
    await page.evaluate(() => {
      if (storyCutscene.active) storyCutscene.stop();
      Game.worldWaiting = false;
      const z = Game.zones.find(q => q.id === 'cv-beach'), e = z.actors[0], p = Game.player;
      for (const t of z.actors.slice(1)) { t.hp = 0; t.die(); }   // (pass 426) the Harpooner alone: his dock hands down, so no thug's blow cuts a press short
      p.x = p.px = e.home.x; p.z = p.pz = e.home.z - 6; p.y = p.py = world.floorY(p.x, p.z, e.home.y);
      p.vx = p.vz = p.vy = 0; p.yaw = p.pyaw = 0; Game.updateCamera(0, true);
      const rec = window.__rec = { states: new Set(), events: new Set(), yaws: [] };
      for (const ev of ['deflectPress', 'parry']) events.on(ev, d => { if (d.player === Game.player) rec.events.add(ev); });
      // recorded after every fixed step, stamped with the game's clock (ms)
      const update = Game.update;
      Game.update = function (dt) {
        update.call(this, dt);
        const q = Game.player; if (!q) return;
        if (q.alive() && q.hp < q.maxHp) q.hp = q.maxHp;
        // (pass 430) the counters these presses land never crack the Harpooner's guard through: the third would start
        // the Finishing Blow (js/combat.js res.finisher), and a later press saw its execution instead of its own move
        for (const f of Game.enemies) f.cracks = 0;
        // (pass 449) foes pinned for the S walk: each held where it stood, its next blow held off
        if (window.__pin) for (const s of window.__pin) { const f = s.f; f.x = f.px = s.x; f.z = f.pz = s.z; f.y = s.y; f.vx = f.vz = 0; f.cooldown = Math.max(f.cooldown || 0, 1); }
        rec.states.add(q.state); rec.yaws.push([input.clock * 1000, Game.cam.yaw, Game.mouseHold]);
      };
    });
    // the Harpooner's own scene plays as the player stands near: stopped each time it starts, until 3 s pass without one
    await page.evaluate(() => new Promise(r => { let calm = 0; const t = setInterval(() => { if (storyCutscene.active) { storyCutscene.stop(); calm = 0; } else if (++calm > 30) { clearInterval(t); r(); } }, 100); }));
    await frames(20);
    check(await page.evaluate(() => Game.mode === 'play' && Game.level.id === 'corvel' && Game.zones.find(q => q.id === 'cv-beach').actors[0].alive()),
      'in play on Corvel, the beach Harpooner standing');
    const reset = () => page.evaluate(() => { window.__rec.states.clear(); window.__rec.events.clear(); window.__rec.yaws.length = 0; });
    const seen = () => page.evaluate(() => ({ states: [...window.__rec.states], events: [...window.__rec.events] }));
    const pos = () => page.evaluate(() => ({ x: Game.player.x, z: Game.player.z, yaw: Game.cam.yaw }));
    const idle = () => page.waitForFunction(() => Game.player.isFree() && Game.player.grounded, null, { timeout: 5000 }).catch(() => {});
    // A press the combat code has no answer for yet (interact out of reach) still reaches its named action.
    const buffered = action => page.evaluate(a => input.peek(a), action);
    // A pad's press arrives on the next frame's poll: true once it is buffered (a few frames at most), false after 2 s.
    const arrives = action => page.waitForFunction(a => input.peek(a), action, { timeout: 2000, polling: 'raf' }).then(() => true, () => false);
    // One action by the scheme's own input, then what the player did.
    const COUNTER_EVENTS = ['deflectPress', 'parry'];   // (pass 453) a counter that lands shows 'parry', one that only arms 'deflectPress'
    async function act(name, press, want) {
      let r, s, ok;
      for (let attempt = 0; attempt < 2 && !ok; attempt++) {   // a second go only if the Harpooner's blow cut the first short
        await idle(); await reset();
        r = await press();
        // up to 0.5 s of game time for the move to show (12 frames before: a buffered press that waited out a recovery
        // missed it on a fast PC, and on software GL 12 frames were up to 60 steps)
        await page.evaluate(want => new Promise(res => { const end = input.clock + 0.5, rec = window.__rec;
          (function f() { want.state && rec.states.has(want.state) || want.event && [].concat(want.event).some(ev => rec.events.has(ev)) || !want.state && !want.event || input.clock >= end ? res() : requestAnimationFrame(f); })(); }), want);
        s = await seen();
        ok = want.state ? s.states.includes(want.state) : want.event ? [].concat(want.event).some(ev => s.events.includes(ev)) : r === true;
        if (!ok && !s.states.some(x => x === 'hurt' || x === 'stagger')) break;
      }
      check(ok, `${name}: ${JSON.stringify(want)} (states ${s.states.join(' ')}; events ${s.events.join(' ') || '-'})`);
    }
    async function tips(scheme, want) {
      await page.evaluate(() => { hud.buildTexts(Game); hud.controlsTips.hidden = false; });
      const t = await page.evaluate(() => [...document.querySelectorAll('#controlsTipsRows div')].map(r => r.textContent).join(' | '));
      check(want.every(w => t.includes(w)), `${scheme} prompts: ${t}`);
      const device = await page.evaluate(() => input.device);
      check(device === scheme, `the device used last is ${device}`);
      if (SHOTS) { fs.mkdirSync(SHOTS, { recursive: true }); await page.screenshot({ path: path.join(SHOTS, `input-${scheme}.jpg`), quality: 80 }); }
    }
    // After the view was turned by hand (mouse or stick), run diagonally: the camera holds its yaw for the rest time
    // (CONFIG.mouse.holdTime), then the automatic follow brings it round behind the run, each frame a small step.
    // The foes stand far off meanwhile, then come back: with one in view the fight's framing turned the camera part of
    // the way back to him, so the ease measured anywhere from 0.1 to 0.5 rad from run to run (CI runs 47896679374, and
    // the laptop on 46f9a805), and this checks the rest and the follow, not the framing (tests/camera-rig.cjs has that).
    async function restsAndEasesBack(scheme, turn) {
      await page.evaluate(() => {
        window.__away = Game.enemies.filter(f => f.alive()).map(f => ({ f, x: f.x, z: f.z, y: f.y }));
        window.__pin = window.__away.map(s => ({ ...s, x: s.x + 300, z: s.z + 300 }));
      });
      await turn(); await reset();
      await page.keyboard.down('KeyW'); await page.keyboard.down('KeyD');
      await gameWait(4);
      await page.keyboard.up('KeyW'); await page.keyboard.up('KeyD');
      await page.evaluate(() => {
        for (const s of window.__away) { s.f.x = s.f.px = s.x; s.f.z = s.f.pz = s.z; s.f.y = s.y; }
        window.__pin = null; window.__away = null;
      });
      const r = await page.evaluate(() => window.__rec.yaws);
      const t0 = r[0][0], hold = r.find(y => y[2] <= 0), start = r[0][1];
      const held = r[0][2] > 1 && r.filter(y => y[2] > 0.05).every(y => Math.abs(y[1] - start) < 0.02);
      // how far the camera left the held yaw once the rest ran out (its furthest, not its last: with the foe in view the
      // freeflow camera's framing can swing it part way back toward him, as on CI run 47540002653)
      const moved = Math.max(0, ...r.map(y => Math.abs(y[1] - start)));
      // a glide, never a snap: its fastest turn over any 0.1 s of game time stays within
      // the camera's own glides together (the run's follow and the fight's framing can turn at once); a cut is a jump of
      // the whole angle in one step
      let speed = 0, jump = 0;
      for (let i = 1, k = 0; i < r.length; i++) {
        jump = Math.max(jump, Math.abs(r[i][1] - r[i - 1][1]));
        while (r[i][0] - r[k][0] > 100) k++;
        if (k > 0 && r[i][0] - r[k - 1][0] >= 100) speed = Math.max(speed, Math.abs(r[i][1] - r[k - 1][1]) / ((r[i][0] - r[k - 1][0]) / 1000));
      }
      // (pass 463) the cap covers every yaw source the free camera has: the run's follow, the fight's group framing and the
      // tight-search turn (a boom crushed by a wall, js/game-view.js tightFrame), which the old cap left out. CI's pad rest
      // peaked at 3.26 rad/s over the old 3.25 cap. Its jump check (below 0.2 rad a step) still catches any cut.
      const cap = await page.evaluate(() => 1.25 * (CONFIG.camera.follow.rate + CONFIG.camera.group.turnRate + CONFIG.camera.group.tight.search.rate));
      check(held && hold && (hold[0] - t0) / 1000 > 1 && moved > 0.2 && speed < cap && jump < 0.2,
        `${scheme} rests: held ${held} for ${hold ? ((hold[0] - t0) / 1000).toFixed(2) : '?'} s, then turned up to ${moved.toFixed(2)} rad toward the automatic camera, at most ${speed.toFixed(2)} rad/s (a snap past ${cap.toFixed(1)}; biggest step ${jump.toFixed(3)} rad)`);
      await idle();
    }

    // ---- keyboard alone ----
    console.log('-- keyboard alone');
    // S held for 1 s of game time moves the player, on clear ground. (pass 430) His blow reached the walk (CI saw 0.48 m,
    // 283cb15b); (pass 449) then a walk with no blow went 0.54 m (run 47566369059): S walks toward the camera, which the
    // fight's framing turns, so the walk could head into the Harpooner's body, a rock or the beach's brink. So the walk
    // starts where a body walks free every way for well past the test's distance, the foes stand pinned where they are
    // (none walks into its path or swings), and what stops it is S itself; then the player goes back to his place.
    // (pass 463) the same clear ground for the controller's stick walk, which the mouse section's run left wherever it ended
    const clearWalk = () => page.evaluate(() => {
      const p = Game.player, home = { x: p.x, z: p.z, y: p.y, yaw: p.yaw };
      const alive = Game.enemies.filter(f => f.alive());
      // a body walking 2 s from (x, z) every way (with the foes' own brink sense, stricter than the player's) gets far
      const free = (x, z, y) => {
        if (Math.abs(world.groundAt(x, z, y + 0.5) - y) > 0.3) return false;
        if (alive.some(f => Math.hypot(f.x - x, f.z - z) < 12)) return false;
        for (let i = 0; i < 16; i++) {
          const a = i / 16 * 2 * Math.PI, b = { x, z, y, px: x, pz: z, radius: p.radius, height: 1.8, grounded: true, vy: 0, peak: y, kx: 0, kz: 0, vx: 0, vz: 0 };
          for (let t = 0; t < 2; t += 1 / 60) { b.vx = Math.sin(a) * 4; b.vz = Math.cos(a) * 4; b.px = b.x; b.pz = b.z; integrateBody(b, 1 / 60, 8, true); }
          if (Math.hypot(b.x - x, b.z - z) < 7.5 || Math.abs(b.y - y) > 0.6) return false;
        }
        return true;
      };
      let at = null;
      for (let r = 0; r <= 40 && !at; r += 2) for (let i = 0; i < Math.max(1, r * 2) && !at; i++) {
        const a = i / Math.max(1, r * 2) * 2 * Math.PI, x = home.x + Math.sin(a) * r, z = home.z + Math.cos(a) * r, y = world.groundAt(x, z, home.y + 1);
        if (Number.isFinite(y) && Math.abs(y - home.y) < 1.5 && free(x, z, y)) at = { x, z, y };
      }
      if (!at) return { home, at };
      window.__pin = alive.map(f => ({ f, x: f.x, z: f.z, y: f.y }));
      p.x = p.px = at.x; p.z = p.pz = at.z; p.y = p.py = at.y; p.vx = p.vz = p.vy = 0;
      Game.updateCamera(0, true);
      return { home, at };
    });
    const restHome = home => page.evaluate(home => {   // the foes let go, the player back 6 m from the Harpooner, facing him
      window.__pin = null;
      const p = Game.player; p.x = p.px = home.x; p.z = p.pz = home.z; p.y = p.py = home.y; p.vx = p.vz = p.vy = 0; p.yaw = p.pyaw = home.yaw;
      Game.updateCamera(0, true);
    }, home);
    const walk = await clearWalk();
    check(!!walk.at, `clear ground for the walk near (${walk.home.x.toFixed(1)}, ${walk.home.z.toFixed(1)})${walk.at ? ` at (${walk.at.x.toFixed(1)}, ${walk.at.z.toFixed(1)})` : ': none'}`);
    let a, b, walked = 0, sw;
    await idle(); await reset(); a = await pos();
    await page.keyboard.down('KeyS'); await gameWait(1.5); await page.keyboard.up('KeyS');   // (2026-12-08) 1 s walked 0.75 m on a slow runner: the walk eases in, so give it time
    b = await pos(); walked = Math.hypot(b.x - a.x, b.z - a.z); sw = await seen();
    check(walked > 0.8, `S moves (${walked.toFixed(2)} m from (${a.x.toFixed(1)}, ${a.z.toFixed(1)}), camera yaw ${a.yaw.toFixed(2)}; states ${sw.states.join(' ')})`);
    await idle();
    await restHome(walk.home);
    const key = code => async () => { await page.keyboard.down(code); await frames(3); await page.keyboard.up(code); };
    await act('J attacks', key('KeyJ'), { state: PS_ATTACK() });
    await act('L counters', key('KeyL'), { event: COUNTER_EVENTS });
    await act('Space dodges', key('Space'), { state: 'roll' });
    await act('Q jumps', key('KeyQ'), { state: 'jump' });
    await act('E stuns', async () => { await page.keyboard.down('KeyE'); await frames(2); await page.keyboard.up('KeyE'); }, { state: PS_ATTACK() });   // (pass 420) the stun is a blow
    await act('T interacts', async () => { await page.keyboard.down('KeyT'); const r = await buffered('interact'); await page.keyboard.up('KeyT'); return r; }, {});
    // (the lock a foe's first sight still takes goes with the freeflow camera; here it is let go as Q did)
    await page.evaluate(() => { Game.setLock(null); Game.retarget = false; Game.cam.yaw = Game.player.yaw + 1.2; });
    await key('KeyI')(); await gameWait(1.5);
    b = await page.evaluate(() => Math.abs(angDiff(Game.player.yaw, Game.cam.yaw)));
    check(b < 0.15, `I brings the camera behind (${b.toFixed(2)} rad off his back)`);
    await tips('keyboard', ['Attackj', 'Counterl', 'DodgeSpace', 'Jumpq', 'Stune']);

    // ---- keyboard and mouse ----
    console.log('-- keyboard and mouse');
    const mouse = (type, button = 0, extra = {}) => page.evaluate(({ type, button, extra }) => {
      const target = type === 'mousemove' ? document : document.getElementById('view');
      target.dispatchEvent(new MouseEvent(type, { bubbles: true, cancelable: true, button, buttons: type === 'mousedown' ? 1 << button : 0, ...extra }));
    }, { type, button, extra });
    const click = button => async () => { await mouse('mousedown', button); await frames(3); await mouse('mouseup', button); };
    await click(0)();   // the first click takes the pointer lock and does nothing else
    await frames(5);
    const lock = await page.evaluate(() => ({ held: document.pointerLockElement === document.getElementById('view'),
      fake: !/\[native code\]/.test(Function.prototype.toString.call(Element.prototype.requestPointerLock)), webdriver: navigator.webdriver, mode: Game.mode }));
    check(lock.held && lock.fake && lock.webdriver && lock.mode === 'play', `the click takes the page's own pointer lock, never the real one (${JSON.stringify(lock)})`);
    await act('LMB attacks', click(0), { state: PS_ATTACK() });
    await act('RMB counters', click(2), { event: COUNTER_EVENTS });
    await act('Space dodges', key('Space'), { state: 'roll' });
    await act('Q jumps', key('KeyQ'), { state: 'jump' });
    check(await page.evaluate(() => input.device) === 'mouse', 'walking and dodging on the keys keeps the mouse\'s prompts');
    a = await pos();
    for (let i = 0; i < 10; i++) { await mouse('mousemove', 0, { movementX: 60, movementY: 0 }); await frames(1); }
    b = await pos();
    check(Math.abs(angDiff(a.yaw, b.yaw)) > 0.2 && !(await page.evaluate(() => Game.lock)), `the mouse turns the camera (${angDiffN(a.yaw, b.yaw).toFixed(2)} rad), any lock let go`);
    await tips('mouse', ['AttackLMB', 'CounterRMB', 'Stune', 'DodgeSpace']);   // (pass 453) E taught, the middle button not
    await restsAndEasesBack('mouse', async () => { for (let i = 0; i < 6; i++) { await mouse('mousemove', 0, { movementX: -60, movementY: 0 }); await frames(1); } });
    await page.evaluate(() => document.exitPointerLock());
    // leaving the lock pauses, as Escape does, once the browser reports it; then play resumes
    await page.waitForFunction(() => Game.mode === 'pause', null, { timeout: 5000 }).catch(() => {});
    if (await page.evaluate(() => Game.mode === 'pause')) await page.evaluate(() => Game.resume());
    await page.waitForFunction(() => Game.mode === 'play', null, { timeout: 5000 });
    await frames(5);

    // ---- controller ----
    console.log('-- controller');
    const btn = (b, on) => page.evaluate(({ b, on }) => { window.__pad.buttons[b] = { pressed: on, touched: on, value: on ? 1 : 0 }; window.__pad.timestamp = performance.now(); }, { b, on });
    const axes = v => page.evaluate(v => { window.__pad.axes = v; window.__pad.timestamp = performance.now(); }, v);
    const pad = name => async () => { await btn(PAD[name], true); await frames(4); await btn(PAD[name], false); };
    // (pass 463) CI saw 0.53 m: the mouse's diagonal run before this left the player wherever it ended, so the stick walk
    // starts on clear ground too (the foes pinned), and the player goes back to his place after it
    const padWalk = await clearWalk();
    check(!!padWalk.at, `clear ground for the stick walk${padWalk.at ? ` at (${padWalk.at.x.toFixed(1)}, ${padWalk.at.z.toFixed(1)})` : ': none'}`);
    a = await pos();
    await axes([0, -1, 0, 0]); await gameWait(0.5); await axes([0, 0, 0, 0]); await frames(4);
    b = await pos();
    check(Math.hypot(b.x - a.x, b.z - a.z) > 0.8, `the left stick moves (${Math.hypot(b.x - a.x, b.z - a.z).toFixed(2)} m)`);
    await idle();
    await restHome(padWalk.home);
    await act('X attacks', pad('x'), { state: PS_ATTACK() });
    // (pass 453) the counter is instant: a press on a blue sign lands it ('parry'); with no sign it only arms ('deflectPress')
    await act('Y counters', pad('y'), { event: COUNTER_EVENTS });
    await act('A dodges', pad('a'), { state: 'roll' });
    await act('B stuns', pad('b'), { state: PS_ATTACK() });
    await act('RB interacts', async () => { await btn(PAD.rb, true); const r = await arrives('interact'); await btn(PAD.rb, false); return r; }, {});
    await page.evaluate(() => { Game.cam.yaw = Game.player.yaw + 1.2; });
    await pad('r3')(); await gameWait(1.5);
    b = await page.evaluate(() => Math.abs(angDiff(Game.player.yaw, Game.cam.yaw)));
    check(b < 0.15, `R3 brings the camera behind (${b.toFixed(2)} rad off his back)`);
    a = await pos();
    await axes([0, 0, 1, 0]); await gameWait(0.4);
    b = await pos();
    check(Math.abs(angDiff(a.yaw, b.yaw)) > 0.2, `the right stick turns the camera (${angDiffN(a.yaw, b.yaw).toFixed(2)} rad)`);
    await tips('pad', ['AttackX', 'CounterY', 'DodgeA', 'StunB']);
    await restsAndEasesBack('pad', async () => { await axes([0, 0, -1, 0]); await gameWait(0.3); await axes([0, 0, 0, 0]); await frames(2); });
    check(!errors.length, `no page errors${errors.length ? ': ' + errors.join(' | ') : ''}`);
  } finally {
    await browser.close();
    app.server.close();
  }
  console.log(failures ? `${failures} check(s) failed` : 'Input schemes: keyboard alone, keyboard and mouse, controller: all passed');
  process.exit(failures ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });

function PS_ATTACK() { return 'attack'; }
function angDiff(a, b) { let d = (b - a) % (2 * Math.PI); if (d > Math.PI) d -= 2 * Math.PI; if (d < -Math.PI) d += 2 * Math.PI; return d; }
function angDiffN(a, b) { return Math.abs(angDiff(a, b)); }
