'use strict';
// The freeflow camera's fight check (pass 412, docs/combat-freeflow.md "Camera": "Wide in a crowd, framing the fight;
// close behind the player against one foe or a boss. Always glides, never cuts. In a fight it frames the crowd and never
// chases the player's facing."). On Corvel's market (open ground, every zone won) the test bot plays the player's hands
// (js/bot.js), with no lock-on (freeflow has none: a foe is never locked, a boss is framed by the camera itself):
//   crowd   FOES Hollow Soldiers ring him and fight for SECS s
//   boss    the Bell Warden (pass 381's tall boss) fights him in Practice for BOSS_SECS s, framed as a boss is
// Each step (Game.update, Game.render: the drawn camera, its feel springs counted) it measures:
//   seen     the mean share of the foes fighting him within CONFIG.camera.group.range with their chest on screen
//            (inFrame: the share of steps every one of them is; reported, it swings with the bot's path)
//   wide     the camera's mean distance from the player (crowd against boss: wide, then close)
//   jerk     the most the play camera's turn speed changes in one step (deg/step; a cut reads as a spike; a hit-pause's
//            held steps left out)
//   whole    (boss) the share of steps his top (frameTop) and the player's feet are both on screen: reported only, the
//            framing's own check is tools/boss-framing.cjs (his top under the boss bar at three ranges, alone and online)
//   blind    (pass 421) the blows that opened (wind-up to active) with their striker off screen; windOff the mean s of
//            its wind-up it spent off screen
// Then (pass 421) Corvel's own crowd, THUGS Dock Thugs all round him with the bot fighting them, and the circlers: he
// stands still against one foe or three while one more walks round him from his side to behind him and swings there
// (Hollow Soldiers, Dock Thugs whose Tackle runs in from a few metres, quick Rogues); a circler's blind blow fails (the
// fights' are reported: the bot's path decides them, one in 43 once, the boom crushed by a wall), and offSteps
// counts the steps any foe is off screen once the camera has settled. Every phase starts from one seeded random
// (--seed=<n>), so a before and an after play the same fight until the camera's own turn changes the bot's path.
// Bars (BARS): exit 1 over one. --clip=<tag>: both recorded at 30 fps to docs/scorecard/now/camera-crowd-<tag>.mp4 and
// camera-boss-<tag>.mp4, and a still of each to the same name .jpg; each circler's frame as its blow opens to
// .scratch/camera-circle-<kind>-<l|r><ring>-f<foes>-<tag>.jpg.
// Usage: node tools/browser-lock.cjs run <pass> -- node tools/crowd-camera.cjs [--clip=412] [--view=844x390] [--seed=777]
//   (THUG_SECS=<s> for a longer Dock Thugs' fight; CC_DUMP=<file> writes every step)
require('../tests/low-priority.cjs');
const fs = require('node:fs'), path = require('node:path');
const { chromium } = require('../tests/browser.cjs');
const { createServer } = require('../server/index.cjs');
const flag = k => { const a = process.argv.find(s => s.startsWith(`--${k}=`)); return a ? a.slice(k.length + 3) : null; };
const clip = flag('clip'), root = path.join(__dirname, '..'), out = path.join(root, 'docs', 'scorecard', 'now');
const SEED = +(flag('seed') || 777), FOES = 7, SECS = 14, BOSS_SECS = 10, CIRCLE_SECS = 6, THUGS = 6, THUG_SECS = +process.env.THUG_SECS || 30;
// [way round, ring m, where it stops (rad off his facing), foes he faces (1: a duel, the camera close; 3: a crowd, wide)]
// and the circler's kind and blow (a Dock Thug's Tackle: red, a run at him from a few metres, so it can open from beside the camera)
const CIRCLES = [[1, 2.2, 2.4, 3, 'hollow', 'swing'], [-1, 3.5, 2.6, 3, 'hollow', 'swing'], [1, 2.2, 2.4, 1, 'hollow', 'swing'], [-1, 3.5, 2.9, 1, 'hollow', 'swing'],
  [1, 5, 2.5, 1, 'cvThug', 'thugTackle'], [-1, 5.5, 2.8, 1, 'cvThug', 'thugTackle'], [1, 6, 2.7, 3, 'cvThug', 'thugTackle'], [-1, 6.5, 3.0, 3, 'cvThug', 'thugTackle'],
  [1, 2.2, 3.0, 1, 'rogue', 'stab'], [-1, 2.5, 2.8, 3, 'rogue', 'stab'], [1, 3.5, 2.9, 1, 'rogue', 'doubleSlash']];
const WAIT = 1, SETTLE = 20;   // s the circler stands at his side first, while the camera settles on the fight (its steps off screen then are not counted); steps run before a phase's first
const BARS = { seen: 0.85, jerk: 0.3, wider: 2.5 };   // seen: the mean share of the crowd on screen (every foe at once: reported, inFrame)
(async () => {
  const app = createServer({ dev: true }); await new Promise(r => app.server.listen(0, '127.0.0.1', r));
  const browser = await chromium.launch({ ...(process.platform === 'win32' ? { channel: 'msedge' } : {}), headless: true });
  const [vw, vh] = (flag('view') || '960x540').split('x').map(Number);   // --view=844x390: a phone held sideways
  const page = await (await browser.newContext({ viewport: { width: vw, height: vh } })).newPage();
  const errors = []; page.on('pageerror', e => errors.push(e.message));
  await page.addInitScript(() => { localStorage.clear(); localStorage.setItem('combat-arena-3d.settings', JSON.stringify({ graphics: 'normal', volume: 0, lessons: false }));
    localStorage.setItem('combatArena.showcase', JSON.stringify({ seen: '9.9.9', at: Date.now() })); localStorage.setItem('combatArena.sparring', JSON.stringify({ seen: true, done: true })); });
  await page.goto(`http://127.0.0.1:${app.server.address().port}/combat-arena-3d.html#dev`);
  await page.waitForFunction(() => window.__arenaReady, null, { timeout: 120000 });
  await page.evaluate(() => { if (typeof showcase !== 'undefined' && showcase.running) showcase.stop(); storyRun.draft('corvel'); });
  await page.waitForFunction(() => Game.level && Game.level.id === 'corvel' && Game.loading <= 0, null, { timeout: 90000 });
  await page.addStyleTag({ content: '#storyCut,#lesson,.world-hint{display:none!important}' });
  // the bot's hands, no lock-on: every foe already seen (no first-sight lock), no retarget, a boss framed by the camera
  // (pass 421) a seeded random from each phase's start, so a before and an after play the same fight (the bot's and the foes' rolls)
  const reseed = () => page.evaluate(seed => { Math.random = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; }; }, SEED);
  const setup = () => page.evaluate(() => {
    const brain = bot.create({ ...BOT_PROFILES[0] }); if (!window.__ctl0) window.__ctl0 = Game.player.ctl;
    Game.moveInput = () => { const p = Game.player; if (p.ctl !== brain.hands) p.ctl = brain.hands;
      return brain.think(CONFIG.step, p, Game.enemies.filter(e => e.alive() && !e.figure), [], projectiles.live(), null).mv; };
    for (const e of Game.enemies) e.discovered = true;
    Game.retarget = false; if (Game.lock && !Game.lock.isBoss()) Game.setLock(null);
    Game.player.hp = Game.player.maxHp = 1e6;
  });
  // one phase, `n` steps, a frame every second step when filming
  const phase = async (name, n, dir, blowShot) => {
    const rows = [];
    const per = dir || blowShot ? 2 : 12;   // steps per call (a frame every second step when filming)
    let shot = false;
    for (let i = 0; i < n; i += per) {
      rows.push(...await page.evaluate(([name, i, per]) => {
        const p = Game.player, c = Game.cam, fwd = new THREE.Vector3(), v = new THREE.Vector3(), r = [];
        for (let k = 0; k < per; k++) {
          for (const e of Game.enemies) e.discovered = true;
          Game.retarget = false; if (Game.lock && !Game.lock.isBoss()) Game.setLock(null);   // freeflow: no foe is locked (pass 408 takes the code out)
          if (storyResult.open) storyResult.close(); if (storyCutscene.active) storyCutscene.stop();
          const frozen = Game.hitstop > 0;   // a hit-pause: the world and the camera hold a step (Game.update)
          Game.update(CONFIG.step); Game.render(1, CONFIG.step); camera.updateMatrixWorld(); camera.getWorldDirection(fwd);
          const on = (x, y, z) => { v.set(x, y, z).project(camera); return v.z < 1 && Math.abs(v.x) <= 1 && Math.abs(v.y) <= 1; };
          let foes = 0, seen = 0, whole = null;
          const was = window.__ccState || (window.__ccState = new Map()), blows = [], miss = [];
          for (const e of Game.enemies) {
            const st = e.state, prev = was.get(e); was.set(e, st);
            if (!e.alive() || e.figure || !e.fightingPlayer() || Math.hypot(e.x - p.x, e.z - p.z) > CONFIG.camera.group.range) continue;
            const vis = on(e.x, e.y + e.height * 0.6, e.z);
            foes++; if (vis) seen++;
            // a blow: its strike opens (wind-up to active); was its striker on screen as it landed, and through its wind-up?
            if (st === ES.WINDUP) e.__ccWind = (e.__ccWind || 0) + (vis ? 0 : 1);
            if (st === ES.ACTIVE && prev === ES.WINDUP) { blows.push({ seen: vis, windOff: e.__ccWind || 0 }); e.__ccWind = 0; }
            if (st !== ES.WINDUP && st !== ES.ACTIVE) e.__ccWind = 0;
            if (!vis) { const dx = e.x - camera.position.x, dz = e.z - camera.position.z; miss.push([+(Math.atan2(dx * fwd.z - dz * fwd.x, dx * fwd.x + dz * fwd.z) * 57.3).toFixed(0), +Math.hypot(e.x - p.x, e.z - p.z).toFixed(1), +Math.hypot(dx, dz).toFixed(1)]); }
            if (e.isBoss()) whole = on(e.x, e.y + (e.frameTop ?? e.height), e.z) && on(p.x, p.y, p.z);
          }
          r.push({ ph: name, blows, miss, frozen, view: Math.atan2(fwd.x, fwd.z), yaw: c.yaw + (typeof finisherFx !== "undefined" && finisherFx.view ? finisherFx.view.swing || 0 : 0), d: Math.hypot(camera.position.x - p.x, camera.position.z - p.z), foes, seen, whole, cw: c.crowd ? +c.crowd.w.toFixed(2) : 0, lock: !!Game.lock, face: p.yaw, parts: [c.frameV || 0, c.clearV || 0, c.followV || 0, c.recV || 0, c.yawV || 0, finisherFx.view ? finisherFx.view.swing || 0 : 0, p.state, c.fightN, Game.mouseHold].map(x => typeof x === 'number' ? +x.toFixed(4) : x) });
        }
        return r;
      }, [name, i, per]));
      if (dir) await page.screenshot({ path: path.join(dir, `f${String(i / 2).padStart(5, '0')}.jpg`), type: 'jpeg', quality: 85 });
      if (blowShot && !shot && rows.slice(-per).some(r => r.blows.length)) { shot = true; await page.screenshot({ path: blowShot, type: 'jpeg', quality: 85 }); }   // (pass 421) the moment the circler's blow opens
    }
    return rows;
  };
  const film = () => clip ? fs.mkdtempSync(path.join(root, '.scratch', 'crowdclip-')) : null;
  // the crowd: every zone won, the player on the market's open ground, FOES foes in a ring 3-6 m round him
  await reseed();
  await page.evaluate(FOES => {
    if (storyCutscene.active) storyCutscene.stop(); Game.manualClock = true;
    for (const z of Game.zones) { for (const a of z.actors) if (a.alive()) { a.hp = 0; a.die(); } z.beaten = true; }
    for (let i = 0; i < 60; i++) Game.update(CONFIG.step);
    for (const g of world.gates) g.open = true;
    for (const e of Game.enemies) if (e.alive()) { e.x = e.px = 400; e.z = e.pz = 400; e.step = function (dt) { this.stateTime += dt; }; }
    const p = Game.player, x0 = 58, z0 = 22; p.x = p.px = x0; p.z = p.pz = z0; p.y = p.py = world.floorY(x0, z0, 8); p.vx = p.vz = 0; p.yaw = p.pyaw = Math.PI / 2;
    Game.setLock(null); Game.cam.yaw = Math.PI / 2; Game.updateCamera(0, true);
    for (let k = 0; k < FOES; k++) {
      const a = Math.PI / 2 + (k / FOES - 0.5) * 2.6, r = 3.5 + (k % 3);
      const x = x0 + Math.sin(a) * r, z = z0 + Math.cos(a) * r;
      const e = new Enemy(ENEMY_BY_ID.hollow, { ...Game.spawnSpec({ spawn: { x, y: world.floorY(x, z, 8), z, yaw: Math.atan2(x0 - x, z0 - z) } }, 'gated') });
      e.hp = e.maxHp = e.maxHp * 6; e.notice = 1; Game.enemies.push(e);
    }
  }, FOES);
  await setup();
  const crowdDir = film(), crowd = await phase('crowd', SECS * 60, crowdDir);
  // (pass 421) Corvel's own crowd: THUGS Dock Thugs all round him (their Tackle opens from a few metres, red), the bot
  // fighting them THUG_SECS s: every blow counted, seen or blind
  await reseed();
  await page.evaluate(THUGS => {
    for (const e of Game.enemies) if (e.alive()) { e.hp = 0; e.die(); }
    window.__ccState = new Map();
    const p = Game.player, x0 = 58, z0 = 22; p.x = p.px = x0; p.z = p.pz = z0; p.y = p.py = world.floorY(x0, z0, 8); p.vx = p.vz = 0; p.yaw = p.pyaw = Math.PI / 2;
    Game.cam.yaw = Math.PI / 2; Game.updateCamera(0, true);
    for (let k = 0; k < THUGS; k++) {
      const a = Math.PI / 2 + k / THUGS * 2 * Math.PI, r = 3.5 + (k % 3) * 1.2, x = x0 + Math.sin(a) * r, z = z0 + Math.cos(a) * r;
      const e = new Enemy(ENEMY_BY_ID.cvThug, { ...Game.spawnSpec({ spawn: { x, y: world.floorY(x, z, 8), z, yaw: Math.atan2(x0 - x, z0 - z) } }, 'gated') });
      e.hp = e.maxHp = e.maxHp * 6; e.notice = 1; Game.enemies.push(e);
    }
  }, THUGS);
  await setup();
  const thugs = await phase('thugs', THUG_SECS * 60, null);
  // the circler (pass 421: "a foe circling round behind the camera drops out of frame, so the player gets hit by a foe he
  // can't see"): the player stands still facing one foe or a crowd of three; one more walks round him at its own speed from his
  // side to behind him, on a ring of R m, and swings once it gets there. Each way round, at each ring, CIRCLE_SECS s.
  // Its swing counts blind if it opens with the circler off screen.
  const circles = [];
  for (const [dir, R, end, front, kind, blow] of CIRCLES) {
    await reseed();
    await page.evaluate(([dir, R, end, front, kind, blow, WAIT, SETTLE]) => {
      for (const e of Game.enemies) if (e.alive()) { e.hp = 0; e.die(); }
      window.__ccState = new Map();
      const p = Game.player, x0 = 58, z0 = 22; p.x = p.px = x0; p.z = p.pz = z0; p.y = p.py = world.floorY(x0, z0, 8); p.vx = p.vz = 0; p.yaw = p.pyaw = Math.PI / 2;
      Game.moveInput = () => ({ x: 0, z: 0 }); if (window.__ctl0) p.ctl = window.__ctl0;   // his own idle hands
      Game.cam.yaw = Math.PI / 2; Game.cam.frameV = Game.cam.followV = 0; Game.updateCamera(0, true);
      const spawn = (a, r, k = 'hollow') => { const x = x0 + Math.sin(a) * r, z = z0 + Math.cos(a) * r;
        const e = new Enemy(ENEMY_BY_ID[k], { ...Game.spawnSpec({ spawn: { x, y: world.floorY(x, z, 8), z, yaw: Math.atan2(x0 - x, z0 - z) } }, 'gated') });
        e.hp = e.maxHp = e.maxHp * 6; e.notice = 1; e.discovered = true; e.setState(ES.CHASE); Game.enemies.push(e); return e; };
      const face = e => { e.yaw = e.pyaw = Math.atan2(x0 - e.x, z0 - e.z); };
      for (const a of front === 1 ? [0] : [-0.45, 0, 0.45]) { const e = spawn(Math.PI / 2 + a, 4.5); e.step = function (dt) { this.stateTime += dt; this.savePrev(); face(this); }; }
      // the circler: from his side (dir +1: the yaw-growing side) round to `end` rad off his facing, at its own walking speed
      const c = spawn(Math.PI / 2 + dir * Math.PI / 2, R, kind); let th = Math.PI / 2 + dir * Math.PI / 2; const stop = Math.PI / 2 + dir * end;
      let wait = WAIT;
      c.step = function (dt) {
        this.stateTime += dt; this.savePrev();
        if ((wait -= dt) > 0) { face(this); return; }
        th += dir * Math.min(Math.abs(stop - th), this.def.speed / R * dt);
        const x = x0 + Math.sin(th) * R, z = z0 + Math.cos(th) * R; this.vx = (x - this.x) / dt; this.vz = (z - this.z) / dt; this.x = x; this.z = z; this.y = world.floorY(this.x, this.z, 8); face(this);
        if (Math.abs(stop - th) < 1e-6) { delete this.step; this.vx = this.vz = 0; this.beginAttack(this.attackById(blow)); }
      };
      for (let i = 0; i < SETTLE; i++) Game.update(CONFIG.step);
    }, [dir, R, end, front, kind, blow, WAIT, SETTLE]);
    const rows = await phase(`circle ${dir > 0 ? '+' : '-'} r${R} ${Math.round(end * 57.3)} f${front} ${kind}`, CIRCLE_SECS * 60, null,
      clip ? path.join(root, '.scratch', `camera-circle-${kind}-${dir > 0 ? 'r' : 'l'}${R}-f${front}-${clip}.jpg`) : null);
    circles.push({ dir, R, end, front, kind, rows });
  }
  // the boss: Practice against the Bell Warden (a tall boss, pass 381)
  await page.evaluate(() => { for (const e of Game.enemies) if (e.alive()) { e.hp = 0; e.die(); } Game.manualClock = false; Game.startFight('bellWarden'); });
  await page.waitForFunction(() => Game.loading <= 0 && Game.kind === 'arena' && Game.enemies.some(e => e.isBoss()), null, { timeout: 60000 })
    .catch(async e => { console.log('boss fight not up:', await page.evaluate(() => JSON.stringify({ mode: Game.mode, kind: Game.kind, loading: Game.loading, foes: Game.enemies.map(x => x.def.id) }))); throw e; });
  await page.evaluate(() => { if (storyCutscene.active) storyCutscene.stop(); Game.mode = 'play'; });
  await page.evaluate(() => { Game.manualClock = true; for (let i = 0; i < 90; i++) Game.update(CONFIG.step); });
  await setup();
  const bossDir = film(), boss = await phase('boss', BOSS_SECS * 60, bossDir);
  const zoom = await page.evaluate(() => CONFIG.zoom.default);
  await browser.close(); app.server.close();
  // a step the game held whole (a hit-pause, or an update that returned early: its heading and turn speed both unchanged)
  for (const rows of [crowd, thugs, boss, ...circles.map(c => c.rows)]) for (let i = 1; i < rows.length; i++) if (rows[i].yaw === rows[i - 1].yaw && rows[i].parts[2] === rows[i - 1].parts[2] && rows[i].parts[0] === rows[i - 1].parts[0]) rows[i].frozen = true;
  const ad = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b)), deg = r => r * 180 / Math.PI;
  // the play camera's own heading, a Finishing Blow's swing in it (the drawn view adds camera feel's hit kicks, js/camera-feel.js: not cuts)
  const jerk = rows => { let m = 0; for (let i = 2; i < rows.length; i++) if (!rows[i].frozen && !rows[i - 1].frozen) m = Math.max(m, Math.abs(deg(ad(rows[i].yaw, rows[i - 1].yaw) - ad(rows[i - 1].yaw, rows[i - 2].yaw)))); return +m.toFixed(3); };
  const fight = crowd.filter(r => r.foes >= 3), mean = (xs) => xs.reduce((s, x) => s + x, 0) / Math.max(1, xs.length);
  // the view and his facing: how much of his turning the camera took (a chase reads near 1; a held frame near 0)
  let faceTurn = 0, viewTurn = 0; for (let i = 1; i < fight.length; i++) { faceTurn += Math.abs(ad(fight[i].face, fight[i - 1].face)); viewTurn += Math.abs(ad(fight[i].view, fight[i - 1].view)); }
  const circled = circles.map(({ dir, R, end, front, kind, rows }) => { const b = rows.flatMap(r => r.blows);
    return { way: dir, ring: R, at: Math.round(deg(end)), front, kind, blows: b.length, blind: b.filter(x => !x.seen).length, windOff: +(mean(b.map(x => x.windOff)) / 60).toFixed(2),
      offSteps: rows.slice(WAIT * 60 - SETTLE).filter(r => r.seen < r.foes).length, jerk: jerk(rows), turn: Math.round(deg(Math.abs(ad(rows[rows.length - 1].yaw, rows[0].yaw)))) }; });
  // the blows that opened while their striker was off screen (he gets hit by a foe he can't see), and the wind-up steps it spent off screen
  const blowsOf = rows => { const b = rows.flatMap(r => r.blows || []); return { blows: b.length, blind: b.filter(x => !x.seen).length, windOff: +(mean(b.map(x => x.windOff)) / 60).toFixed(2) }; };
  if (process.env.CC_DUMP) fs.writeFileSync(process.env.CC_DUMP, JSON.stringify({ crowd, thugs, boss, circles }));
  const res = { zoom,
    crowd: { steps: crowd.length, withCrowd: fight.length, foesMean: +mean(fight.map(r => r.foes)).toFixed(1), inFrame: +(fight.filter(r => r.seen === r.foes).length / Math.max(1, fight.length)).toFixed(3),
      seenShare: +(mean(fight.map(r => r.seen / r.foes))).toFixed(3), dist: +mean(fight.map(r => r.d)).toFixed(2), crowdW: +mean(fight.map(r => r.cw)).toFixed(2), jerk: jerk(crowd), locked: crowd.filter(r => r.lock).length,
      viewTurnDeg: +deg(viewTurn).toFixed(0), faceTurnDeg: +deg(faceTurn).toFixed(0), ...blowsOf(crowd) },
    thugs: { steps: thugs.length, seenShare: +(mean(thugs.filter(r => r.foes).map(r => r.seen / r.foes))).toFixed(3), dist: +mean(thugs.map(r => r.d)).toFixed(2), jerk: jerk(thugs), ...blowsOf(thugs) },
    circle: circled,
    boss: { steps: boss.length, framed: boss.filter(r => r.lock).length, whole: +(boss.filter(r => r.whole).length / Math.max(1, boss.filter(r => r.whole !== null).length)).toFixed(3), dist: +mean(boss.map(r => r.d)).toFixed(2), jerk: jerk(boss) },
  };
  if (clip) for (const [name, d] of [['crowd', crowdDir], ['boss', bossDir]]) {
    const mp4 = path.join(out, `camera-${name}-${clip}.mp4`), frames = fs.readdirSync(d).sort();
    const enc = c => require('node:child_process').execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', '30', '-i', path.join(d, 'f%05d.jpg'), '-an', ...c, '-pix_fmt', 'yuv420p', '-movflags', '+faststart', mp4]);
    try { enc(['-c:v', 'libx264', '-crf', '26']); } catch { try { enc(['-c:v', 'libopenh264', '-b:v', '3M']); } catch { enc(['-c:v', 'mpeg4', '-q:v', '3']); } }
    fs.copyFileSync(path.join(d, frames[Math.floor(frames.length * 0.55)]), path.join(out, `camera-${name}-${clip}.jpg`));
    fs.rmSync(d, { recursive: true, force: true }); console.log(`clip ${mp4}: ${frames.length} frames`);
  }
  if (process.argv.includes('--trace')) for (const rows of [crowd, boss]) {   // the steps where the turn speed jumped most, and what turned it
    const j = []; for (let i = 2; i < rows.length; i++) if (!rows[i].frozen && !rows[i - 1].frozen) j.push([Math.abs(deg(ad(rows[i].yaw, rows[i - 1].yaw) - ad(rows[i - 1].yaw, rows[i - 2].yaw))), i]);
    for (const [v, i] of j.sort((a, b) => b[0] - a[0]).slice(0, 2)) for (let k = Math.max(0, i - 4); k <= Math.min(rows.length - 1, i + 1); k++) console.log(rows[k].ph, k, k === i ? v.toFixed(2) : '', deg(rows[k].yaw).toFixed(2), JSON.stringify(rows[k].parts));
  }
  console.log(JSON.stringify(res, null, 1));
  const over = [];
  if (!(res.crowd.seenShare >= BARS.seen)) over.push(`crowd: only ${res.crowd.seenShare} of the foes in the frame`);
  if (!(res.crowd.dist >= res.zoom + BARS.wider)) over.push(`crowd not wide (${res.crowd.dist} m against the close camera's ${res.zoom} m)`);
  if (!(res.crowd.jerk <= BARS.jerk) || !(res.boss.jerk <= BARS.jerk)) over.push(`a cut: the view's turn speed jumped ${res.crowd.jerk} / ${res.boss.jerk} deg in a step`);
  for (const c of res.circle) if (c.blind || !c.blows) over.push(`circler ${c.way > 0 ? '+' : '-'} ring ${c.ring} m at ${c.at} deg: ${c.blows ? `its blow opened off screen` : 'never swung'}`);
  if (res.circle.some(c => !(c.jerk <= BARS.jerk))) over.push(`a cut on a circler: ${res.circle.map(c => c.jerk).join(' / ')} deg in a step`);
  if (!(res.thugs.jerk <= BARS.jerk)) over.push(`a cut in the Dock Thugs' fight: ${res.thugs.jerk} deg in a step`);
  if (res.crowd.locked) over.push(`a foe was locked ${res.crowd.locked} steps`);
  if (!(res.boss.framed >= 0.9 * res.boss.steps)) over.push(`boss: framed as a boss only ${res.boss.framed} of ${res.boss.steps} steps`);
  if (errors.length) console.log('page errors: ' + errors.join(' | '));
  console.log(over.length || errors.length ? `FAIL: ${over.join('; ')}` : 'ok: the crowd framed wide, the boss close and whole, no cut');
  process.exit(over.length || errors.length ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
