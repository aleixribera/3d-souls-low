'use strict';
// The same fight, the same keys, on any build of the game (pass 282, Aleix's note 18: "the combat feels more janky now
// than ... back when we had stamina"). It serves the tree it is given (a checkout of an old tag, or this one), starts a
// Practice fight against one foe, plays one fixed list of key presses at real time, films it at the game camera and
// measures every drawn frame: how long each press took to show, presses that did nothing, the drawn body's jolts and
// direction flips, the facing's snaps, the hips' and the blade's pops against the body, the camera's turn and jolts,
// and the hit-pause. Writes <out>.mp4 and <out>.json.
// Usage: node tools/feel-compare.cjs <tree> <out-prefix> [foe = hollow]
//   one headless Edge, closed at the end; take the browser lock (node tools/browser-lock.cjs run <pass> -- ...).
// Old builds: `git worktree add --detach <dir> v7.108.0` (the last with stamina) and pass <dir> as the tree.
// NOFILM=1: the numbers only, no video (no recording, no encode; pass 368): for tuning, both builds the same way, as the
// recording slows the page and moves its frame times; film once at the end. NOLOCK=1 plays without the lock-on (Q is never pressed). HUMAN=1: presses at a person's pace (see HUMAN).
require('../tests/low-priority.cjs');
const fs = require('node:fs');
const path = require('node:path');
const http = require('node:http');
const { execFileSync } = require('node:child_process');
const { chromium } = require('../tests/browser.cjs');

const tree = path.resolve(process.argv[2] || '.'), out = path.resolve(process.argv[3] || '.scratch/feel'), foe = process.argv[4] || 'hollow';
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.css': 'text/css', '.png': 'image/png',
  '.jpg': 'image/jpeg', '.glb': 'model/gltf-binary', '.wasm': 'application/wasm', '.ogg': 'audio/ogg', '.mp3': 'audio/mpeg', '.svg': 'image/svg+xml', '.webp': 'image/webp' };

// The keys, in ms from the fight's first step. Every build gets the same ones. A tap is 60 ms down.
const tap = (t, key) => [[t, 'down', key], [t + 60, 'up', key]];
const SCRIPT = [
  ...(process.env.NOLOCK ? [] : tap(0, 'KeyQ')), [0, 'down', 'KeyW'],
  ...tap(900, 'KeyJ'), ...tap(1150, 'KeyJ'), ...tap(1400, 'KeyJ'), [1650, 'up', 'KeyW'],            // a string on the move
  [2250, 'down', 'KeyA'], ...tap(2300, 'ShiftLeft'), ...tap(2450, 'KeyJ'), [2750, 'up', 'KeyA'],    // dash aside, strike out of it
  ...tap(3200, 'KeyJ'), ...tap(3450, 'KeyJ'), ...tap(3700, 'KeyK'),                                // a string ended by a heavy
  [4600, 'down', 'KeyS'], ...tap(4650, 'ShiftLeft'), [4950, 'up', 'KeyS'],                          // dash back out
  [5300, 'down', 'KeyW'], [5900, 'up', 'KeyW'],
  [6000, 'down', 'KeyK'], [6700, 'up', 'KeyK'],                                                     // a held heavy
  ...tap(7600, 'KeyL'),                                                                             // a deflect
  ...tap(8000, 'KeyJ'), ...tap(8200, 'KeyJ'), ...tap(8400, 'KeyJ'), ...tap(8600, 'KeyJ'),          // mashing
  [9300, 'down', 'KeyD'], ...tap(9350, 'ShiftLeft'), ...tap(9600, 'KeyJ'), [9800, 'up', 'KeyD'],
  ...tap(10300, 'KeyJ'), ...tap(10600, 'KeyK'),
  [11400, 'down', 'KeyW'], ...tap(11400, 'KeyQ'),                                                   // let go and travel: dash, dash, dash, dash
  ...tap(11700, 'ShiftLeft'), ...tap(12100, 'ShiftLeft'), ...tap(12500, 'ShiftLeft'), ...tap(12900, 'ShiftLeft'), ...tap(13300, 'ShiftLeft'),
  [14300, 'up', 'KeyW'],
].sort((a, b) => a[0] - b[0]);
// MOVE=1 (pass 282, Aleix: "the player walk is exactly the same as when the game was just boxes"): movement only, the
// foe held still far off: a walk and a stop, a turn back, side steps, a run on dash held, dash taps to travel, a stop.
const MOVE = [
  [0, 'down', 'KeyW'], [1600, 'up', 'KeyW'],
  [2300, 'down', 'KeyS'], [3500, 'up', 'KeyS'],
  [3900, 'down', 'KeyD'], [4700, 'up', 'KeyD'], [4700, 'down', 'KeyA'], [5500, 'up', 'KeyA'],
  [6000, 'down', 'KeyW'], [6050, 'down', 'ShiftLeft'], [8400, 'up', 'ShiftLeft'], [8400, 'down', 'KeyD'], [9000, 'up', 'KeyD'], [9800, 'up', 'KeyW'],
  [10300, 'down', 'KeyS'], ...tap(10350, 'ShiftLeft'), ...tap(10750, 'ShiftLeft'), ...tap(11150, 'ShiftLeft'), ...tap(11550, 'ShiftLeft'), ...tap(11950, 'ShiftLeft'), ...tap(12350, 'ShiftLeft'), [13200, 'up', 'KeyS'],
];
// HUMAN=1 (pass 312, Aleix: "a human pressing at a normal pace never feels lag, only a mashed queue waits"): the same
// kinds of moves at the pace a person who watches each blow land presses them (the next light ~0.7 s after the last,
// a dash a beat after a blow, a deflect, a string ended by a heavy). Every press here should show within a frame or two.
const HUMAN = [
  ...tap(0, 'KeyQ'), [0, 'down', 'KeyW'],
  ...tap(900, 'KeyJ'), ...tap(1600, 'KeyJ'), [1700, 'up', 'KeyW'], ...tap(2300, 'KeyJ'),
  [3300, 'down', 'KeyA'], ...tap(3350, 'ShiftLeft'), ...tap(3650, 'KeyJ'), [3900, 'up', 'KeyA'],
  ...tap(4500, 'KeyJ'), ...tap(5200, 'KeyK'),
  [6500, 'down', 'KeyS'], ...tap(6550, 'ShiftLeft'), [6900, 'up', 'KeyS'], [7200, 'down', 'KeyW'], [7800, 'up', 'KeyW'],
  ...tap(8200, 'KeyL'),
  ...tap(9000, 'KeyJ'), ...tap(9700, 'KeyJ'), ...tap(10500, 'ShiftLeft'),
  ...tap(11300, 'KeyK'), ...tap(12600, 'KeyJ'), ...tap(13300, 'KeyJ'),
];
// RUN=1 (pass 326, Aleix: "the run mechanic is kind of broken"; "the movement feels too robotic with wasd"): two hands
// on the keys, no fight near, from where the foe stood: a run built from rest, a loop of eight key changes (W, W+D, D,
// D+S, S, S+A, A, A+W), a stop, then a run with a dash and a jump out of it, and a stop.
const RUN = [
  [0, 'down', 'KeyW'], [700, 'down', 'KeyD'], [1000, 'up', 'KeyW'], [1500, 'down', 'KeyS'], [1800, 'up', 'KeyD'],
  [2300, 'down', 'KeyA'], [2600, 'up', 'KeyS'], [3100, 'down', 'KeyW'], [3400, 'up', 'KeyA'], [3900, 'up', 'KeyW'],
  [5000, 'down', 'KeyS'], ...tap(5500, 'ShiftLeft'), ...tap(6200, 'Space'), [6900, 'up', 'KeyS'],
]
if (process.env.MOVE) SCRIPT.splice(0, SCRIPT.length, ...MOVE.sort((a, b) => a[0] - b[0]));
else if (process.env.RUN) SCRIPT.splice(0, SCRIPT.length, ...RUN.sort((a, b) => a[0] - b[0]));
else if (process.env.HUMAN) SCRIPT.splice(0, SCRIPT.length, ...HUMAN.sort((a, b) => a[0] - b[0]));
const END = process.env.RUN ? 8000 : 14800;

if (require.main === module && process.argv[2] === '--summarise') {   // re-read earlier runs: --summarise <a.json> ...
  for (const f of process.argv.slice(3)) { const { pressLog, ...S } = summarise(JSON.parse(fs.readFileSync(f, 'utf8'))); console.log(path.basename(f), JSON.stringify(S)); }
} else if (require.main === module) (async () => {
  fs.mkdirSync(path.dirname(out), { recursive: true });
  const server = http.createServer((req, res) => {
    const file = path.join(tree, decodeURIComponent(req.url.split('?')[0]));
    if (!file.startsWith(tree)) { res.writeHead(403); return res.end(); }
    fs.readFile(file, (err, data) => {
      if (err) { res.writeHead(404); return res.end(); }
      res.writeHead(200, { 'content-type': TYPES[path.extname(file)] || 'application/octet-stream' }); res.end(data);
    });
  });
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const url = `http://127.0.0.1:${server.address().port}/combat-arena-3d.html`;
  const browser = await chromium.launch({ ...(process.platform === 'win32' ? { channel: 'msedge' } : {}), headless: true });
  const dir = out + '.video';
  try {
    const film = !process.env.NOFILM;
    const context = await browser.newContext({ viewport: { width: 1280, height: 720 }, ...(film ? { recordVideo: { dir, size: { width: 1280, height: 720 } } } : {}) });
    const page = await context.newPage(), errors = [], t0 = Date.now();
    page.on('pageerror', e => errors.push(e.message.slice(0, 200)));
    if (process.env.MOVE || process.env.RUN) await page.addInitScript(() => { window.__move = true; });
    if (process.env.RUN) await page.addInitScript(() => { window.__run = true; });
    await page.addInitScript(() => {
      localStorage.setItem('combat-arena-3d.settings', JSON.stringify({ graphics: 'normal', volume: 0, lessons: false }));
      localStorage.setItem('combat-arena-3d.controlsTips', '9');
      localStorage.setItem('combatArena.sparring', JSON.stringify({ done: true }));
    });
    await page.goto(url); await page.waitForFunction(() => window.__arenaReady, null, { timeout: 120000 });
    await page.evaluate(id => Game.startFight(id), foe);
    await page.waitForFunction(() => Game.mode === 'play' && Game.player && !(Game.loading > 0), null, { timeout: 60000 });
    await page.waitForTimeout(1200);
    await page.evaluate(() => {
      const p = Game.player;   // a clip of fighting, not of a fall: no blow fells the player
      // Every build starts the same: the player 7 m from the foe, facing it (arenas and spawns moved between builds),
      // and the foe can't fall in the clip (its bar refills), so the keys meet the same fight.
      const foe = Game.enemies.find(e => e.alive());
      if (foe) {
        const yaw = Math.atan2(p.x - foe.x, p.z - foe.z);
        p.x = foe.x + Math.sin(yaw) * 7; p.z = foe.z + Math.cos(yaw) * 7; p.yaw = Math.atan2(foe.x - p.x, foe.z - p.z);
        p.vx = p.vz = 0; p.savePrev();
        foe.maxHp *= 20; foe.hp = foe.maxHp;
      }
      if (foe && window.__run) { p.x = foe.x; p.z = foe.z; p.savePrev(); }   // the arena's middle, room to run
      if (foe && window.__move) { foe.update = function () {}; foe.x += Math.sin(p.yaw + Math.PI) * 40; foe.z += Math.cos(p.yaw + Math.PI) * 40; foe.savePrev && foe.savePrev(); }
      setInterval(() => { if (p.alive()) p.hp = p.maxHp; }, 50);
      const take = p.takeHit.bind(p); p.takeHit = (s, ...rest) => take({ ...s, damage: Math.min(s.damage, p.hp - 1) }, ...rest);
      const F = window.__feel = { frames: [], keys: [] }, start = performance.now();
      F.start = start;
      addEventListener('keydown', e => { if (!e.repeat) F.keys.push([+(performance.now() - start).toFixed(1), e.code]); }, true);
      const v = new THREE.Vector3(), d = new THREE.Vector3();
      const render = Game.render.bind(Game);
      Game.render = (alpha, frameDt) => {
        render(alpha, frameDt);
        const q = Game.player, r = q.rig, f = [+(performance.now() - start).toFixed(1)];
        r.root.updateMatrixWorld(true);
        f.push(q.state, q.attack && q.state === 'attack' ? q.attack.id : '', Game.hitstop > 0 ? 1 : 0, +r.root.position.x.toFixed(3), +r.root.position.z.toFixed(3), +r.root.rotation.y.toFixed(3));
        for (const part of [r.spin, r.weapon]) { part.getWorldPosition(v); f.push(+v.x.toFixed(3), +v.y.toFixed(3), +v.z.toFixed(3)); }
        camera.getWorldDirection(d);
        f.push(+camera.position.x.toFixed(3), +camera.position.y.toFixed(3), +camera.position.z.toFixed(3), +Math.atan2(d.x, d.z).toFixed(4), +Math.asin(d.y).toFixed(4));
        const e = Game.enemies.find(x => x.alive && x.alive());
        f.push(e ? +Math.hypot(e.x - q.x, e.z - q.z).toFixed(2) : -1, typeof q.stamina === 'number' ? Math.round(q.stamina) : -1, Game.lock ? 1 : 0,
          e ? +e.x.toFixed(3) : 0, e ? +e.z.toFixed(3) : 0);
        F.frames.push(f);
      };
    });
    const begin = Date.now(), filmFrom = (begin - t0) / 1000;
    for (const [t, kind, key] of SCRIPT) {
      const wait = begin + t - Date.now(); if (wait > 0) await page.waitForTimeout(wait);
      await page.keyboard[kind](key);
    }
    await page.waitForTimeout(Math.max(0, begin + END - Date.now()));
    const F = await page.evaluate(() => { Game.render = Game.render; return window.__feel; });
    F.foe = foe; F.tree = tree; F.errors = errors;
    F.columns = ['t', 'state', 'attack', 'hitstop', 'x', 'z', 'yaw', 'hipX', 'hipY', 'hipZ', 'bladeX', 'bladeY', 'bladeZ', 'camX', 'camY', 'camZ', 'camYaw', 'camPitch', 'foeDist', 'stamina', 'locked', 'foeX', 'foeZ'];
    F.summary = summarise(F); F.film = film;
    fs.writeFileSync(out + '.json', JSON.stringify(F));
    const video = page.video(); await context.close();
    if (film) {
      const raw = await video.path();
      for (const codec of ['libx264', 'libopenh264', 'mpeg4']) {   // the Fedora laptop's ffmpeg has no libx264
        try { execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-ss', filmFrom.toFixed(2), '-i', raw, '-t', String(END / 1000), '-an', '-c:v', codec,
          '-pix_fmt', 'yuv420p', ...(codec === 'libx264' ? ['-crf', '23'] : ['-b:v', '4M']), out + '.mp4']); break; } catch (e) { if (codec === 'mpeg4') throw e; }
      }
      fs.rmSync(dir, { recursive: true, force: true });
    }
    console.log(JSON.stringify(F.summary, null, 1));
    if (errors.length) console.log('page errors:', errors.slice(0, 5));
  } finally { await browser.close(); server.close(); }
})().catch(e => { console.error(e); process.exit(1); });

// What a player feels, from the drawn frames. Each press: ms until the body showed it (a new state or a new attack),
// or `dropped`. Jolts: frames where the drawn body's speed jumps by more than 2.5 m/s in one frame outside the start
// or end of a dash; flips: its way of travel turning over 120 degrees between frames at speed. Snaps: the drawn facing
// turning over 25 degrees in one frame. Pops: the hips or the blade jumping more than 0.25 m (hips) or 0.6 m (blade)
// against the body in one frame. The camera: its turn rate, the frames it turns over 6 degrees, its jolts.
function summarise(F) {
  const C = ['t', 'state', 'attack', 'hitstop', 'x', 'z', 'yaw', 'hipX', 'hipY', 'hipZ', 'bladeX', 'bladeY', 'bladeZ', 'camX', 'camY', 'camZ', 'camYaw', 'camPitch', 'foeDist', 'stamina', 'locked', 'foeX', 'foeZ'];
  const fr = F.frames.map(a => Object.fromEntries(C.map((c, i) => [c, a[i]])));
  const ang = (a, b) => { let x = a - b; while (x > Math.PI) x -= 2 * Math.PI; while (x < -Math.PI) x += 2 * Math.PI; return x; };
  const presses = F.keys.filter(([, k]) => /Key[JKL]|Shift/.test(k)).map(([t, k]) => {
    const i0 = fr.findIndex(f => f.t >= t); if (i0 < 1) return { t, k, ms: null };
    const before = fr[i0 - 1];
    for (let i = i0; i < fr.length && fr[i].t < t + 900; i++) {
      const f = fr[i], prev = fr[i - 1];
      if (f.state !== prev.state || f.attack !== prev.attack) {
        const want = /Shift/.test(k) ? f.state === 'roll' : /KeyL/.test(k) ? f.state === 'block' || f.state === 'parry' : f.state === 'attack' || f.state === 'jumpAttack';
        if (want) return { t, k, ms: +(f.t - t).toFixed(0), to: f.attack || f.state, from: before.attack || before.state };
      }
    }
    return { t, k, ms: null, from: before.attack || before.state };
  });
  let hops = 0, close = 0, dashCuts = 0;   // dashCuts: a dash's end dropping the body's speed by over 2 m/s in a frame
    // attack frames within 2.6 m of the foe where the body moves away from it faster than 1.5 m/s
  let jolts = 0, flips = 0, snaps = 0, hipPops = 0, bladePops = 0, camBig = 0, camJolts = 0, hitstopMs = 0, frames = 0;
  const speeds = [], camTurn = [], gaps = [];
  for (let i = 2; i < fr.length; i++) {
    const a = fr[i - 2], b = fr[i - 1], c = fr[i], dt = (c.t - b.t) / 1000, dt0 = (b.t - a.t) / 1000;
    if (dt <= 0 || dt0 <= 0) continue;
    frames++; gaps.push(dt * 1000);
    if (b.hitstop) hitstopMs += dt * 1000;
    if (c.state === 'attack' && c.foeDist >= 0 && c.foeDist < 2.6) {
      close++; const ux = (c.x - c.foeX) / (c.foeDist || 1), uz = (c.z - c.foeZ) / (c.foeDist || 1);
      if (((c.x - b.x) * ux + (c.z - b.z) * uz) / dt > 1.5) hops++;
    }
    const v1x = (b.x - a.x) / dt0, v1z = (b.z - a.z) / dt0, v2x = (c.x - b.x) / dt, v2z = (c.z - b.z) / dt;
    const s1 = Math.hypot(v1x, v1z), s2 = Math.hypot(v2x, v2z); speeds.push(s2);
    const dashEdge = (a.state === 'roll') !== (c.state === 'roll');
    if (a.state === 'roll' && b.state === 'roll' && c.state !== 'roll' && s1 - s2 > 2) dashCuts++;
    if (Math.abs(s2 - s1) > 2.5 && !dashEdge) jolts++;
    if (s1 > 1.5 && s2 > 1.5 && (v1x * v2x + v1z * v2z) / (s1 * s2) < -0.5) flips++;
    if (Math.abs(ang(c.yaw, b.yaw)) > 0.44) snaps++;
    const rel = (f, k) => [f[k + 'X'] - f.x, f[k + 'Z'] - f.z, f[k + 'Y']];
    const dist = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]);
    if (dist(rel(c, 'hip'), rel(b, 'hip')) > 0.25) hipPops++;
    if (dist(rel(c, 'blade'), rel(b, 'blade')) > 0.6) bladePops++;
    const turn = Math.abs(ang(c.camYaw, b.camYaw)), turn0 = Math.abs(ang(b.camYaw, a.camYaw));
    camTurn.push(turn / dt);
    if (turn > 0.105) camBig++;
    if (Math.abs(turn / dt - turn0 / dt0) > 3) camJolts++;
  }
  const pct = (l, p) => { const s = [...l].sort((x, y) => x - y); return s.length ? +s[Math.min(s.length - 1, Math.floor(p * s.length))].toFixed(2) : 0; };
  const shown = presses.filter(p => p.ms !== null);
  return {
    frames, fps: +(frames / ((fr.at(-1).t - fr[0].t) / 1000)).toFixed(1), frameMsP95: pct(gaps, 0.95),
    presses: presses.length, dropped: presses.filter(p => p.ms === null).length,
    responseMsMedian: pct(shown.map(p => p.ms), 0.5), responseMsP90: pct(shown.map(p => p.ms), 0.9),
    hops, closeAttackFrames: close, dashCuts, jolts, flips, snaps, hipPops, bladePops, hitstopMs: Math.round(hitstopMs),
    speedP50: pct(speeds, 0.5), speedP95: pct(speeds, 0.95),
    camTurnP50: pct(camTurn, 0.5), camTurnP95: pct(camTurn, 0.95), camBig, camJolts,
    pressLog: presses,
  };
}
module.exports = { summarise };
