'use strict';
// Corvel, burning (PLAN S4, js/levels/corvel.js) played start to finish in the real page, headless Edge on Normal:
//   desktop (1280x720, keyboard): the Story menu by Enter, the opening watched, a barrel kicked by walking into it (W),
//     then every fight in the level's order fought for real by the test bot driving the player's hands (deaths allowed:
//     a death returns to the checkpoint and the bot fights on; a fight not won in its time is settled by script and
//     said so), down the harbour stair (W) to the wharf and his entrance, the Captain, Gemini's scene, the result closed
//     by Enter, up the gangway (W) onto your ship, along her deck (W) onto her helm, the chart (Down twice to Hushfall, Enter), the sail out, Hushfall.
//     Recorded: docs/scorecard/now/corvel-run.mp4 (the whole run), corvel-clip.mp4 (15 s of his fight from its first moment),
//     corvel-cutting-clip.mp4 and corvel-entrance-clip.mp4 (12 s each: the ambush, his entrance); a frame per
//     fight (corvel-<zone>.jpg), the opening, the result, the ship, the chart and the sail; the frame rate in each fight.
//   phone (844x390, an iPhone held sideways, touch): Begin tapped, the opening skipped by tap, the stick walking into a
//     barrel, the attack button striking a Torchboy, the result's button tapped, the stick onto the helm, Hushfall and Set sail
//     tapped on the chart, the sail out. Frames
//     corvel-phone-*.jpg.
// The bot stands in for the person between the menus (kept to the zone it fights: placed at each fight's way in).
// Exit 1 on a failed step or a page error.
// Usage: node tools/browser-lock.cjs run <pass> -- node tools/corvel-play.cjs [desktop|phone]
//   --fight=<zone>[,<zone>]: only those fights are fought by the bot, the rest settled at once (a run in minutes, not ~15;
//   corvel-clip.mp4 is his fight only when cv-captain is fought). Fight everything once, before an S4 check is met.
//   SKILLED=1 (pass 242): the bot is the skilled player (tools/skilled-bot.cjs, as story-curve's and rush-curve's).
//   --trace: every 3 s of a fought fight, where the player and each living foe are and what state they are in.
require('../tests/low-priority.cjs');
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const { chromium } = require('../tests/browser.cjs');
const { createServer } = require('../server/index.cjs');

const out = path.join(__dirname, '..', 'docs', 'scorecard', 'now');
const args = process.argv.slice(2), parts = args.filter(a => !a.startsWith('--')), want = p => !parts.length || parts.includes(p);
const trace = args.includes('--trace');   // log the fighting zone's foes and the player every 3 s
const only = (args.find(a => a.startsWith('--fight=')) || '').slice(8).split(',').filter(Boolean), fought = id => !only.length || only.includes(id);
// The wharf, the ships and the gangway are laid out square and turned onto the harbour stair's foot (js/levels/corvel.js
// `WF`; since pass 264 at the east arm's tip, the stair running south): WF takes a point of the square layout (stair foot
// at x 206) to where it is now, WFy a facing; OLD_Z (a page expression) is the player's z in that layout, which the
// gangway's end (z 66) is measured in. Pass 264 redrew the town whole: every point below is on its new ground.
const FOOT0 = [206, 62], FOOT = [143.805, 17.743], WA = -1.65;
const ROAD_A = [139, 78.5, -1.62], ROAD_B = [137.844, 55.028, -1.2], STAIR = [143.787, 39.743, -1.57];   // start x, z and angle
const on = ([x, z, a], d) => [x + Math.cos(a) * d, z + Math.sin(a) * d], yawOf = a => Math.PI / 2 - a;
const WF = (x, z) => { const dx = x - FOOT0[0], dz = z - FOOT0[1]; return [FOOT[0] + dx * Math.cos(WA) - dz * Math.sin(WA), FOOT[1] + dx * Math.sin(WA) + dz * Math.cos(WA)]; };
const WFy = yaw => yaw - WA;
const OLD_Z = `(${FOOT0[1]} - (Game.player.x - ${FOOT[0]}) * ${Math.sin(WA)} + (Game.player.z - ${FOOT[1]}) * ${Math.cos(WA)})`;
// Each fight: its zone, where the player walks in (x, z, floor y, facing), the most seconds the bot gets.
const FIGHTS = [
  ['cv-quay', 45.6, -39, 0, 0.5, 60], ['cv-market', 57, 2, 0, 1.1, 75], ['cv-rope', 80, 37, 4, -Math.PI / 2, 90],
  ['cv-ambush', 36, 46.4, 4, 0, 90], ['cv-well', 40.8, 75.6, 8, 0, 75], ['cv-church', 74.5, 93, 12, 0.6, 100],   // up the stair that turns
  ['cv-loot', 121.5, 91, 12, Math.PI / 2, 75, [131, 88]],   // into the yard from the street: it wakes as you walk in
  ['cv-cutting', ...on(ROAD_A, 17), 12, yawOf(ROAD_A[2]), 75],   // (pass 252) walked (W) down the cliff road into the cutting: its cue, then the ambush
  ['cv-captain', ...WF(213, 62), 3, WFy(Math.PI / 2), 300, WF(216, 56)],   // walked down the harbour stair by W first (his entrance), then the bot
];

(async () => {
  fs.mkdirSync(out, { recursive: true });
  const app = createServer({ dev: true }); await new Promise(r => app.server.listen(0, '127.0.0.1', r));
  const url = `http://127.0.0.1:${app.server.address().port}/combat-arena-3d.html#dev`;
  const browser = await chromium.launch({ channel: 'msedge', headless: true });
  const failed = [];
  const step = (cond, what) => { if (!cond) failed.push(what); console.log(`  ${cond ? 'ok' : 'FAIL'}: ${what}`); };
  async function open(view, phone, video) {
    const ctx = await browser.newContext({ viewport: view, deviceScaleFactor: phone ? 2 : 1, hasTouch: phone, isMobile: phone,
      ...(video ? { recordVideo: { dir: video, size: view } } : {}) });
    const page = await ctx.newPage(), errors = [];
    page.on('pageerror', e => errors.push(e.message.slice(0, 200)));
    page.on('console', m => { if (m.type() === 'error' && !/ERR_FAILED|favicon/.test(m.text())) errors.push('console: ' + m.text().slice(0, 200)); });
    await page.addInitScript(phone => {
      localStorage.setItem('combat-arena-3d.settings', JSON.stringify({ graphics: 'normal', volume: 0, lessons: false }));
      localStorage.setItem('combatArena.sparring', JSON.stringify({ done: true }));
      localStorage.setItem('combatArena.showcase', JSON.stringify({ seen: '9.9.9', at: Date.now() }));
      localStorage.removeItem('combatArena.storyRun');
      if (phone) localStorage.setItem('combatArena.storyRun.seen', JSON.stringify(['cv-opening']));
    }, phone);
    await page.goto(url); await page.waitForFunction(() => window.__arenaReady, null, { timeout: 120000 });
    await page.evaluate(() => { if (typeof showcase !== 'undefined' && showcase.running) showcase.stop(); Game.showMenu('tests'); });
    const cdp = phone ? await ctx.newCDPSession(page) : null;
    const tap = async sel => {
      const loc = page.locator(sel).first(); await loc.waitFor({ state: 'visible', timeout: 30000 });
      const r = await loc.boundingBox(), x = r.x + r.width / 2, y = r.y + r.height / 2;
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y, id: 9 }] }); await page.waitForTimeout(60);
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await page.waitForTimeout(150);
    };
    // Forward (the camera's way) for `ms`: W, or the stick pushed up.
    // Holds W (or the stick) for `ms`, or with `until` (a page function) until it holds, `ms` at most: a walk timed by
    // the clock alone stopped at z 65.9 of the gangway's 66 when the frame rate dipped (pass 233's run, pass 237).
    const hold = async (ms, until) => {
      if (!until) return page.waitForTimeout(ms);
      for (const end = Date.now() + ms; Date.now() < end && !(await page.evaluate(until));) await page.waitForTimeout(100);
    };
    const walk = async (ms, until) => {
      if (!phone) { await page.keyboard.down('KeyW'); await hold(ms, until); await page.keyboard.up('KeyW'); return; }
      const pt = (x, y, type = 'touchMove') => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: [{ x, y, id: 1 }] });
      await pt(160, 300, 'touchStart'); await pt(160, 270); await pt(160, 240);
      await hold(ms, until);
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    };
    const shot = async name => { await page.waitForTimeout(250); await page.screenshot({ path: path.join(out, `corvel-${name}.jpg`), type: 'jpeg', quality: 78 }); };
    return { page, ctx, errors, tap, walk, shot };
  }
  const put = (page, x, z, y, yaw) => page.evaluate(([x, z, y, yaw]) => {
    const p = Game.player; p.x = p.px = x; p.z = p.pz = z; p.y = p.py = world.floorY(x, z, y); p.yaw = p.pyaw = yaw;
    p.vx = p.vz = p.vy = 0; p.grounded = true; p.peak = p.y; Game.cam.yaw = yaw; Game.updateCamera(0, true);
  }, [x, z, y, yaw]);
  const settle = (page, id) => page.evaluate(id => { const z = Game.zones.find(q => q.id === id); for (const a of z.actors) if (a.alive()) { a.hp = 0; a.die(); } }, id);
  const startOpening = async (page, enter, tap) => {
    // From the title, as a player (pass 262: the title's Story is the pirate story): Story, then Begin.
    await page.evaluate(() => Game.showMenu('main'));
    if (tap) await tap('#menu button:has-text("Story")');
    else { for (let i = 0; i < 6 && await page.evaluate(() => Game.menuItems[Game.selected].name) !== 'Story'; i++) await page.keyboard.press('ArrowDown'); await page.keyboard.press('Enter'); }
    await page.waitForFunction(() => Game.screen === 'storyRun', null, { timeout: 15000 });
    if (tap) await tap('#menu button:has-text("Begin")'); else await page.keyboard.press('Enter');
    // Begin opens Gull Rock, level 0 (pass 233); its skip lands in Corvel the way a player's does
    await page.waitForFunction(() => storyRun.active() && Game.level.id === 'gull-rock' && Game.loading <= 0, null, { timeout: 90000 });
    await page.evaluate(() => { storyCutscene.stop(); storyRun.skip(); });
    await page.waitForFunction(() => storyRun.active() && Game.level.id === 'corvel' && Game.loading <= 0 && storyCutscene.active, null, { timeout: 90000 });
  };

  async function desktop() {
    console.log('Corvel, desktop (keyboard and the bot)');
    const vdir = path.join(out, '.video-corvel');
    const tc = Date.now();   // the video starts with the page, before it loads
    const { page, ctx, errors, walk, shot } = await open({ width: 1280, height: 720 }, false, vdir);
    const t0 = Date.now(), marks = {};
    await startOpening(page, true);
    step(true, 'Enter on Begin starts Corvel, the opening playing');
    await page.waitForFunction(() => document.querySelector('#storyCut .line').textContent, null, { timeout: 20000 });
    await page.waitForTimeout(900); await shot('opening');
    await page.waitForFunction(() => !storyCutscene.active, null, { timeout: 20000 });
    step(true, 'the opening plays to its end, control back');
    // A barrel kicked by walking into it.
    // (pass 252) walked until it goes, 3 s at most: a fixed 0.7 s fell short once at 1x as the frame rate dipped
    const isKicked = () => { const b = world.kit.props.find(q => q.def.id === 'quay-1'); return b.z > -35.5 || b.gone > 0; };
    // (pass 264) on the line from the cart's Torchboy back through the barrel: the quay wakes as you stand on it, and a
    // walk bends toward the nearest foe, so one aimed past him (or begun far off, the stick slower) slid by the barrel
    await put(page, 45.47, -38.19, 0, 0.42);
    await walk(3000, isKicked);
    const kicked = await page.evaluate(isKicked);
    const kb = await page.evaluate(() => { const b = world.kit.props.find(q => q.def.id === 'quay-1'), p = Game.player; return `barrel ${b.x.toFixed(1)}, ${b.z.toFixed(1)}; player ${p.x.toFixed(1)}, ${p.z.toFixed(1)}`; });
    step(kicked, `walking (W) into a barrel kicks it up the quay (${kb})`);
    // The fights, fought by the bot driving the player's hands.
    if (process.env.SKILLED) await page.evaluate(F => {   // the skilled player's fit, applied in the page as skilled-bot.cjs does in the simulation
      for (const m of Object.values(BOT_MOODS)) { Object.assign(m, F.mood); m.slip *= F.slip; }
      for (const p of BOT_PROFILES) Object.assign(p, F.profile);
      Object.assign(CONFIG.bot, F.bot); CONFIG.bot.tempo = { ...CONFIG.bot.tempo, ...F.tempo };
    }, require('./skilled-bot.cjs').FIT);
    await page.evaluate(() => {
      const brain = bot.create(BOT_PROFILES[0]);
      window.__corvel = { deaths: 0, frames: [], brain, move: Game.moveInput };
      events.on('playerDeath', () => window.__corvel.deaths++);
      const hook = () => { const p = Game.player; p.ctl = brain.hands; };
      events.on('respawn', () => { if (window.__corvelZone) hook(); window.__corvel.respawned = true; }); hook();
      Game.moveInput = () => { const p = Game.player; if (p.ctl !== brain.hands) p.ctl = brain.hands; return brain.think(CONFIG.step, p, Game.enemies.filter(e => e.alive() && !e.figure && e.zone === window.__corvelZone), [], projectiles.live(), null).mv; };
      let last = performance.now();
      (function tick(now) { const c = window.__corvel; if (c.measure) c.frames.push(now - last); last = now; requestAnimationFrame(tick); })(last);
    });
    const report = [];
    for (const [id, x, z, y, yaw, limit, then] of FIGHTS) {
      await page.evaluate(id => { window.__corvelZone = id; window.__corvel.frames = []; window.__corvel.measure = true; }, id);
      if (id === 'cv-captain') {   // the keys again: down the harbour stair onto the wharf, his entrance on the way
        await page.evaluate(() => { Game.moveInput = window.__corvel.move; Game.player.ctl = input; });
        // a death in the fight before (pass 244's run) respawns the player at its checkpoint after the put: wait it out
        await page.waitForFunction(() => Game.player.alive() && !storyCutscene.active, null, { timeout: 30000 }); await page.waitForTimeout(1500);
        await put(page, ...on(STAIR, -1), 12, yawOf(STAIR[2])); await page.waitForTimeout(400); await shot('stair');
        marks.entrance = (Date.now() - t0) / 1000;
        // (pass 252) Walked until his entrance starts, then waited out by the game's own clock: pass 250's run timed out here
        // once on a fixed 7 s walk and a 10 s wait, the scene's seconds running slow while the frame rate dipped.
        await walk(20000, () => storyCutscene.id === 'cv-captain');
        const seen = await page.evaluate(() => storyCutscene.id === 'cv-captain' || storyCutscene.seen('cv-captain'));
        await page.waitForFunction(() => !storyCutscene.active, null, { timeout: 60000 });
        await page.evaluate(yaw => { Game.cam.yaw = yaw; Game.updateCamera(0, true); }, yawOf(STAIR[2]));   // the cutscene leaves the camera where it was: face on down
        await walk(1500);
        const down = await page.evaluate(() => ({ z: Game.player.z, y: Game.player.y }));
        step(down.z < FOOT[1] + 1 && Math.abs(down.y - 3) < 0.6 && seen, `walking (W) down the harbour stair onto the wharf, his entrance on the way (z ${down.z.toFixed(1)}, y ${down.y.toFixed(1)}, entrance ${seen})`);
        await page.evaluate(() => { const c = window.__corvel; Game.moveInput = () => { const p = Game.player; if (p.ctl !== c.brain.hands) p.ctl = c.brain.hands; return c.brain.think(CONFIG.step, p, Game.enemies.filter(e => e.alive() && !e.figure && e.zone === window.__corvelZone), [], projectiles.live(), null).mv; }; Game.player.ctl = c.brain.hands; });
        marks.captain = (Date.now() - t0) / 1000;
      } else await put(page, x, z, y, yaw);
      if (id === 'cv-cutting') {   // the keys: down the road into the bend, its cue on the way, until the rearguard springs
        marks.cutting = (Date.now() - t0) / 1000;
        await page.evaluate(() => { Game.moveInput = window.__corvel.move; Game.player.ctl = input; });
        await walk(15000, () => storyCutscene.id === 'cv-cutting' || storyCutscene.seen('cv-cutting'));
        await page.waitForFunction(() => !storyCutscene.active, null, { timeout: 60000 });
        await page.evaluate(yaw => { Game.cam.yaw = yaw; Game.updateCamera(0, true); }, yawOf(ROAD_B[2]));
        await walk(8000, () => Game.zones.find(q => q.id === 'cv-cutting').actors.every(a => a.state !== ES.LURK));
        const sprang = await page.evaluate(() => Game.zones.find(q => q.id === 'cv-cutting').actors.every(a => a.state !== ES.LURK));
        step(sprang, 'walking (W) into the cutting: its cue, and his rearguard springs off the rocks');
        await page.evaluate(() => { const c = window.__corvel; Game.moveInput = () => { const p = Game.player; if (p.ctl !== c.brain.hands) p.ctl = c.brain.hands; return c.brain.think(CONFIG.step, p, Game.enemies.filter(e => e.alive() && !e.figure && e.zone === window.__corvelZone), [], projectiles.live(), null).mv; }; Game.player.ctl = c.brain.hands; });
      }
      const t = Date.now(); let won = false, shotTaken = false, ticks = 0;
      while (fought(id) && (Date.now() - t) / 1000 < limit) {
        await page.waitForTimeout(500);
        const s = await page.evaluate(id => {
          const zn = Game.zones.find(q => q.id === id), p = Game.player;
          // a death returns to the last checkpoint: walk back in
          return { open: zn.gate.open, fighting: zn.actors.some(a => a.alive() && !a.in('unaware')), alive: p.alive(), far: zn.checkpoint ? Math.hypot(p.x - zn.checkpoint.x, p.z - zn.checkpoint.z) : 0, cut: storyCutscene.active, spawn: Game.spawn };
        }, id);
        if (s.open) { won = true; break; }
        if (trace && ++ticks % 6 === 0) console.log('    ' + await page.evaluate(id => {   // --trace: who is where, every 3 s
          const zn = Game.zones.find(q => q.id === id), p = Game.player, f = v => v.toFixed(1);
          return `player (${f(p.x)}, ${f(p.z)}) hp ${p.hp | 0} ${p.state || ''} | ` + zn.actors.filter(a => a.alive()).map(a => `${a.def.id} (${f(a.x)}, ${f(a.z)}) ${a.state}`).join(', ');
        }, id));
        if (then && !s.fighting && !s.cut && Date.now() - t > 3000) await put(page, then[0], then[1], y, yaw);   // past the entrance: into the fight
        if (!shotTaken && s.fighting && !s.cut && (Date.now() - t) > 4000) { await shot(id.slice(3)); shotTaken = true; }
        const back = await page.evaluate(() => Game.player.alive() && !storyCutscene.active && window.__corvel.respawned);
        if (back) { await page.evaluate(() => { window.__corvel.respawned = false; }); await put(page, x, z, y, yaw); }
      }
      if (!won) { await settle(page, id); await page.waitForFunction(id => Game.zones.find(q => q.id === id).gate.open, id, { timeout: 10000 }); }
      const ft = await page.evaluate(() => { const f = window.__corvel.frames.slice(5).sort((a, b) => a - b); window.__corvel.measure = false; return f.length ? { fps: 1000 / f[Math.floor(f.length / 2)], low: 1000 / f[Math.floor(f.length * 0.95)] } : null; });
      const line = `${id}: ${won ? 'won by the bot' : 'SETTLED by script'} in ${((Date.now() - t) / 1000).toFixed(0)} s` + (ft ? `, ${ft.fps.toFixed(0)} fps median, ${ft.low.toFixed(0)} at the 95th percentile` : '');
      report.push(line); console.log('  ' + line);
    }
    marks.captainEnd = (Date.now() - t0) / 1000;
    await page.evaluate(() => { window.__corvelZone = null; Game.moveInput = window.__corvel.move; Game.player.ctl = input; });   // the keys again
    await page.waitForFunction(() => storyCutscene.active && storyCutscene.id === 'cv-gemini', null, { timeout: 15000 }).catch(() => {});
    step(await page.evaluate(() => storyCutscene.id === 'cv-gemini' && Game.enemies.some(e => e.figure)), 'when the Captain falls, Gemini\'s scene plays, she in the gate');
    await page.waitForTimeout(1500); await shot('gemini');
    await page.waitForFunction(() => storyResult.open, null, { timeout: 20000 });
    const res = await page.evaluate(() => ({ ...storyRun.run.result }));
    step(/[SABCD]/.test(res.rank), `the result: rank ${res.rank}, ${res.time.toFixed(0)} s, ${Math.round(res.damage)} damage`);
    await shot('result');
    await page.keyboard.press('Enter');
    step(await page.evaluate(() => !storyResult.open && storyRun.run.resultSeen), 'Enter closes it; the way to the ship is open');
    await put(page, ...WF(222, 58), 3, WFy(0)); await page.waitForTimeout(400); await shot('ship');
    await walk(8000, `${OLD_Z} > 67 && Game.player.grounded`);   // onto her deck, past the gangway's end (z 66)
    const up = await page.evaluate(`({ z: ${OLD_Z}, y: Game.player.y })`);
    step(up.z > 66 && Math.abs(up.y - 3) < 0.6, `walking (W) up the gangway onto your ship (z ${up.z.toFixed(1)}, y ${up.y.toFixed(1)})`);
    await put(page, ...WF(219, 69), 3, WFy(-Math.PI / 2));
    await walk(6000, () => storyChart.open);
    await page.waitForFunction(() => storyChart.open, null, { timeout: 5000 }).catch(() => {});
    step(await page.evaluate(() => storyChart.open), 'walking (W) along the deck onto the helm opens the chart');
    await page.waitForTimeout(300); await shot('chart');
    await page.keyboard.press('ArrowDown'); await page.keyboard.press('ArrowDown');
    step(await page.evaluate(() => storyChart.chosen && storyChart.chosen.island === 'Hushfall'), 'Down twice chooses Hushfall');
    await page.keyboard.press('Enter');
    step(await page.evaluate(() => storyCutscene.id === 'cv-sail'), 'Enter sets sail');
    await page.waitForTimeout(2600); await shot('sail');
    await page.waitForFunction(() => Game.level.id === 'story-bell' && Game.loading <= 0, null, { timeout: 30000 }).catch(() => {});
    step(await page.evaluate(() => Game.level.id === 'story-bell' && storyRun.active()), 'she sails out, and Hushfall (the Bell Warden\'s) loads');
    const deaths = await page.evaluate(() => window.__corvel.deaths);
    console.log(`  deaths on the way: ${deaths}`);
    step(!errors.length, `console clean${errors.length ? ': ' + errors.join(' | ') : ''}`);
    const wall = (Date.now() - tc) / 1000, video = page.video(); await ctx.close();
    const raw = await video.path(), run = path.join(out, 'corvel-run.mp4'), clip = path.join(out, 'corvel-clip.mp4');
    execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', raw, '-vf', 'setpts=PTS/4,scale=960:-2', '-an', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '30', '-preset', 'slow', '-movflags', '+faststart', run]);
    // (pass 252) A mark is seconds after the page loaded; the video starts before the load and records fewer seconds than the
    // wall clock ran when the frame rate dips, so each mark is moved onto the video's own clock (the ambush clip showed the
    // fight before it).
    const span = Number(execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', raw], { encoding: 'utf8' }).trim()) || wall;
    const onVideo = mark => Math.max(0, (mark + (t0 - tc) / 1000) * span / wall);
    execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-ss', String(onVideo(marks.captain + 0.5).toFixed(1)), '-i', raw, '-t', '15', '-an', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '28', '-preset', 'slow', '-movflags', '+faststart', clip]);
    // (pass 252) and the way down: the cutting's ambush from its cue, his entrance from the stair head (12 s each)
    for (const [name, at] of [['cutting', marks.cutting], ['entrance', marks.entrance]]) if (at !== undefined)
      execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-ss', String(onVideo(at).toFixed(1)), '-i', raw, '-t', '12', '-an', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '28', '-preset', 'slow', '-movflags', '+faststart', path.join(out, `corvel-${name}-clip.mp4`)]);
    fs.rmSync(vdir, { recursive: true, force: true });
    console.log(`  the run at 4x: ${run}; his fight: ${clip}`);
    fs.writeFileSync(path.join(out, 'corvel-play.txt'), report.join('\n') + `\ndeaths ${deaths}\nresult ${res.rank} ${res.time.toFixed(0)} s ${Math.round(res.damage)} damage\n`);
  }

  async function phone() {
    console.log('Corvel, phone (touch)');
    const { page, ctx, errors, tap, walk, shot } = await open({ width: 844, height: 390 }, true);
    await startOpening(page, false, tap);
    step(await page.evaluate(() => storyCutscene.skippable), 'Begin tapped; the opening (seen before) may be skipped');
    await tap('#storyCut .skip');
    step(await page.evaluate(() => !storyCutscene.active), 'a tap on Skip ends it');
    // (pass 266's foes, twice as hard, killed the player mid-kick and he woke at the start): these steps test the touch
    // controls, not the fight, so he is kept at full health through them; the bot's fights on the desktop test the fight
    await page.evaluate(() => { const u = Game.update; Game.update = function (dt) { if (window.__keepAlive) this.player.hp = this.player.maxHp; return u.call(this, dt); }; window.__keepAlive = true; });
    const isKicked = () => { const b = world.kit.props.find(q => q.def.id === 'quay-1'); return b.z > -35.5 || b.gone > 0; };
    // (pass 264) on the line from the cart's Torchboy back through the barrel: the quay wakes as you stand on it, and a
    // walk bends toward the nearest foe, so one aimed past him (or begun far off, the stick slower) slid by the barrel
    await put(page, 45.47, -38.19, 0, 0.42);
    await walk(3000, isKicked);
    const kp = await page.evaluate(() => { const b = world.kit.props.find(q => q.def.id === 'quay-1'), p = Game.player; return `barrel ${b.x.toFixed(1)}, ${b.z.toFixed(1)}; player ${p.x.toFixed(1)}, ${p.z.toFixed(1)}, yaw ${p.yaw.toFixed(2)}`; });
    step(await page.evaluate(isKicked), `the stick walks the player into a barrel: kicked (${kp})`);
    await page.waitForTimeout(600);   // (pass 264) the kick done, the player free to strike, facing him
    await page.evaluate(() => { const e = Game.zones[0].actors[0], p = Game.player; e.x = e.px = p.x + 1.6; e.z = e.pz = p.z; e.yaw = -Math.PI / 2; p.yaw = p.pyaw = Math.PI / 2; });
    const hp0 = await page.evaluate(() => Game.zones[0].actors[0].hp);
    for (let i = 0; i < 3; i++) { await tap('#touchPad [data-touch="light"]'); await page.waitForTimeout(350); }
    const hp1 = await page.evaluate(() => Game.zones[0].actors[0].hp);
    if (hp1 >= hp0) console.log('  (debug) ' + await page.evaluate(() => { const e = Game.zones[0].actors[0], p = Game.player; return `e ${e.x.toFixed(1)},${e.z.toFixed(1)} ${e.state} alive ${e.alive()}; p ${p.x.toFixed(1)},${p.z.toFixed(1)} yaw ${p.yaw.toFixed(2)} ${p.state} hp ${p.hp}`; }));
    step(hp1 < hp0, `the attack button strikes a Torchboy (${hp0} -> ${hp1})`);
    await shot('phone-fight');
    await page.evaluate(() => { window.__keepAlive = false; });
    for (const [id, x, z, y, yaw] of FIGHTS) {   // each fight's way in, standing on its floor (two zones only are checkpoints since pass 264)
      await put(page, x, z, y, yaw); await settle(page, id); await page.waitForTimeout(150);
    }
    await page.waitForFunction(() => storyCutscene.active || storyResult.open, null, { timeout: 15000 });
    if (await page.evaluate(() => storyCutscene.active)) { await shot('phone-gemini'); await page.waitForFunction(() => !storyCutscene.active, null, { timeout: 15000 }); }
    await page.waitForFunction(() => storyResult.open, null, { timeout: 15000 });
    await shot('phone-result');
    await tap('#storyResult .ui-primary');
    step(await page.evaluate(() => !storyResult.open && storyRun.run.resultSeen), 'a tap closes the result');
    await put(page, ...WF(219, 69), 3, WFy(-Math.PI / 2)); await page.waitForTimeout(300);
    await walk(6000, () => storyChart.open);
    await page.waitForFunction(() => storyChart.open, null, { timeout: 5000 }).catch(() => {});
    step(await page.evaluate(() => storyChart.open), 'the stick walks the player onto the helm: the chart');
    await shot('phone-chart');
    await tap('#storyChart .isles .ui-row:nth-child(3)');
    await tap('#storyChart .sail');
    step(await page.evaluate(() => storyCutscene.id === 'cv-sail'), 'Hushfall and Set sail tapped: she sails');
    await page.waitForFunction(() => Game.level.id === 'story-bell' && Game.loading <= 0, null, { timeout: 30000 }).catch(() => {});
    step(await page.evaluate(() => Game.level.id === 'story-bell'), 'and Hushfall loads');
    step(!errors.length, `console clean${errors.length ? ': ' + errors.join(' | ') : ''}`);
    await ctx.close();
  }
  try {
    if (want('desktop')) await desktop();
    if (want('phone')) await phone();
  } catch (e) { failed.push(e.message.split('\n')[0]); console.log('  FAIL: ' + e.message.split('\n')[0]); }
  finally { await browser.close(); app.server.close(); app.close?.(); }
  console.log(failed.length ? `${failed.length} failed` : 'all ok');
  process.exit(failed.length ? 1 : 0);
})();
