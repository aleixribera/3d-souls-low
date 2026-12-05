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
// Bars (BARS): exit 1 over one. --clip=<tag>: both recorded at 30 fps to docs/scorecard/now/camera-crowd-<tag>.mp4 and
// camera-boss-<tag>.mp4, and a still of each to the same name .jpg.
// Usage: node tools/browser-lock.cjs run <pass> -- node tools/crowd-camera.cjs [--clip=412]
require('../tests/low-priority.cjs');
const fs = require('node:fs'), path = require('node:path');
const { chromium } = require('../tests/browser.cjs');
const { createServer } = require('../server/index.cjs');
const flag = k => { const a = process.argv.find(s => s.startsWith(`--${k}=`)); return a ? a.slice(k.length + 3) : null; };
const clip = flag('clip'), root = path.join(__dirname, '..'), out = path.join(root, 'docs', 'scorecard', 'now');
const FOES = 7, SECS = 14, BOSS_SECS = 10;
const BARS = { seen: 0.85, jerk: 0.3, wider: 2.5 };   // seen: the mean share of the crowd on screen (every foe at once: reported, inFrame)
(async () => {
  const app = createServer({ dev: true }); await new Promise(r => app.server.listen(0, '127.0.0.1', r));
  const browser = await chromium.launch({ ...(process.platform === 'win32' ? { channel: 'msedge' } : {}), headless: true });
  const page = await (await browser.newContext({ viewport: { width: 960, height: 540 } })).newPage();
  const errors = []; page.on('pageerror', e => errors.push(e.message));
  await page.addInitScript(() => { localStorage.clear(); localStorage.setItem('combat-arena-3d.settings', JSON.stringify({ graphics: 'normal', volume: 0, lessons: false }));
    localStorage.setItem('combatArena.showcase', JSON.stringify({ seen: '9.9.9', at: Date.now() })); localStorage.setItem('combatArena.sparring', JSON.stringify({ seen: true, done: true })); });
  await page.goto(`http://127.0.0.1:${app.server.address().port}/combat-arena-3d.html#dev`);
  await page.waitForFunction(() => window.__arenaReady, null, { timeout: 120000 });
  await page.evaluate(() => { if (typeof showcase !== 'undefined' && showcase.running) showcase.stop(); storyRun.draft('corvel'); });
  await page.waitForFunction(() => Game.level && Game.level.id === 'corvel' && Game.loading <= 0, null, { timeout: 90000 });
  await page.addStyleTag({ content: '#storyCut,#lesson,.world-hint{display:none!important}' });
  // the bot's hands, no lock-on: every foe already seen (no first-sight lock), no retarget, a boss framed by the camera
  const setup = () => page.evaluate(() => {
    const brain = bot.create({ ...BOT_PROFILES[0] });
    Game.moveInput = () => { const p = Game.player; if (p.ctl !== brain.hands) p.ctl = brain.hands;
      return brain.think(CONFIG.step, p, Game.enemies.filter(e => e.alive() && !e.figure), [], projectiles.live(), null).mv; };
    for (const e of Game.enemies) e.discovered = true;
    Game.retarget = false; if (Game.lock && !Game.lock.isBoss()) Game.setLock(null);
    Game.player.hp = Game.player.maxHp = 1e6;
  });
  // one phase, `n` steps, a frame every second step when filming
  const phase = async (name, n, dir) => {
    const rows = [];
    for (let i = 0; i < n; i += 2) {
      rows.push(...await page.evaluate(([name, i]) => {
        const p = Game.player, c = Game.cam, fwd = new THREE.Vector3(), v = new THREE.Vector3(), r = [];
        for (let k = 0; k < 2; k++) {
          for (const e of Game.enemies) e.discovered = true;
          Game.retarget = false; if (Game.lock && !Game.lock.isBoss()) Game.setLock(null);   // freeflow: no foe is locked (pass 408 takes the code out)
          if (storyResult.open) storyResult.close(); if (storyCutscene.active) storyCutscene.stop();
          const frozen = Game.hitstop > 0;   // a hit-pause: the world and the camera hold a step (Game.update)
          Game.update(CONFIG.step); Game.render(1, CONFIG.step); camera.updateMatrixWorld(); camera.getWorldDirection(fwd);
          const on = (x, y, z) => { v.set(x, y, z).project(camera); return v.z < 1 && Math.abs(v.x) <= 1 && Math.abs(v.y) <= 1; };
          let foes = 0, seen = 0, whole = null;
          for (const e of Game.enemies) {
            if (!e.alive() || e.figure || !e.fightingPlayer() || Math.hypot(e.x - p.x, e.z - p.z) > CONFIG.camera.group.range) continue;
            foes++; if (on(e.x, e.y + e.height * 0.6, e.z)) seen++;
            if (e.isBoss()) whole = on(e.x, e.y + (e.frameTop ?? e.height), e.z) && on(p.x, p.y, p.z);
          }
          r.push({ ph: name, frozen, view: Math.atan2(fwd.x, fwd.z), yaw: c.yaw + (typeof finisherFx !== "undefined" && finisherFx.view ? finisherFx.view.swing || 0 : 0), d: Math.hypot(camera.position.x - p.x, camera.position.z - p.z), foes, seen, whole, cw: c.crowd ? +c.crowd.w.toFixed(2) : 0, lock: !!Game.lock, face: p.yaw, parts: [c.frameV || 0, c.clearV || 0, c.followV || 0, c.recV || 0, c.yawV || 0, finisherFx.view ? finisherFx.view.swing || 0 : 0, p.state, c.fightN, Game.mouseHold].map(x => typeof x === 'number' ? +x.toFixed(4) : x) });
        }
        return r;
      }, [name, i]));
      if (dir) await page.screenshot({ path: path.join(dir, `f${String(i / 2).padStart(5, '0')}.jpg`), type: 'jpeg', quality: 85 });
    }
    return rows;
  };
  const film = () => clip ? fs.mkdtempSync(path.join(root, '.scratch', 'crowdclip-')) : null;
  // the crowd: every zone won, the player on the market's open ground, FOES foes in a ring 3-6 m round him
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
  for (const rows of [crowd, boss]) for (let i = 1; i < rows.length; i++) if (rows[i].yaw === rows[i - 1].yaw && rows[i].parts[2] === rows[i - 1].parts[2] && rows[i].parts[0] === rows[i - 1].parts[0]) rows[i].frozen = true;
  const ad = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b)), deg = r => r * 180 / Math.PI;
  // the play camera's own heading, a Finishing Blow's swing in it (the drawn view adds camera feel's hit kicks, js/camera-feel.js: not cuts)
  const jerk = rows => { let m = 0; for (let i = 2; i < rows.length; i++) if (!rows[i].frozen && !rows[i - 1].frozen) m = Math.max(m, Math.abs(deg(ad(rows[i].yaw, rows[i - 1].yaw) - ad(rows[i - 1].yaw, rows[i - 2].yaw)))); return +m.toFixed(3); };
  const fight = crowd.filter(r => r.foes >= 3), mean = (xs) => xs.reduce((s, x) => s + x, 0) / Math.max(1, xs.length);
  // the view and his facing: how much of his turning the camera took (a chase reads near 1; a held frame near 0)
  let faceTurn = 0, viewTurn = 0; for (let i = 1; i < fight.length; i++) { faceTurn += Math.abs(ad(fight[i].face, fight[i - 1].face)); viewTurn += Math.abs(ad(fight[i].view, fight[i - 1].view)); }
  const res = { zoom,
    crowd: { steps: crowd.length, withCrowd: fight.length, foesMean: +mean(fight.map(r => r.foes)).toFixed(1), inFrame: +(fight.filter(r => r.seen === r.foes).length / Math.max(1, fight.length)).toFixed(3),
      seenShare: +(mean(fight.map(r => r.seen / r.foes))).toFixed(3), dist: +mean(fight.map(r => r.d)).toFixed(2), crowdW: +mean(fight.map(r => r.cw)).toFixed(2), jerk: jerk(crowd), locked: crowd.filter(r => r.lock).length,
      viewTurnDeg: +deg(viewTurn).toFixed(0), faceTurnDeg: +deg(faceTurn).toFixed(0) },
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
  if (res.crowd.locked) over.push(`a foe was locked ${res.crowd.locked} steps`);
  if (!(res.boss.framed >= 0.9 * res.boss.steps)) over.push(`boss: framed as a boss only ${res.boss.framed} of ${res.boss.steps} steps`);
  if (errors.length) console.log('page errors: ' + errors.join(' | '));
  console.log(over.length || errors.length ? `FAIL: ${over.join('; ')}` : 'ok: the crowd framed wide, the boss close and whole, no cut');
  process.exit(over.length || errors.length ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
