'use strict';
// Scene glides on Corvel (pass 343, docs/camera.md): each scene of level 1 started the way play starts it (the player
// walks into its trigger with the play camera behind him; the closing scene as Brann falls), stepped at 60 Hz, and each
// step of its glide in (from the play camera to the first shot) and its glide back (from the last shot to the play
// camera) probed against what is drawn:
//   cut      drawn geometry within NEAR m of the camera across the view (the near plane cuts a wall or a body open)
//   through  the camera's move this step passes through a drawn surface (it flew through a wall)
//   inside   the camera stands inside a collision box (walls, hulls, roofs, closed gates)
//   jerk     the largest change in the camera's speed in one step, m/step (a glide must stay smooth)
// Frames: docs/scorecard/now/glide-<scene>-<at>[-<tag>].jpg at 0.25 s in (the fresh play's `-start` frame) and at the
// glide back's middle. Exit 1 when a glide has a cut, through or inside step.
// --yaw=<deg>: the play camera turned that far off the walk as he walks in (a sideways walk never swings it, pass 325),
// as when a fight left it there.
// --at=<step,...>: a frame at those steps of the scene too (60 a second from its start), as glide-<scene>-s<step>.jpg: a
// figure's own shots (pass 355: Gemini on the pier, --only=cv-gemini --at=260,420).
// Usage: node tools/browser-lock.cjs run <pass> -- node tools/scene-glide.cjs [--tag=before] [--no-shots] [--only=cv-brann] [--yaw=90] [--at=260]
require('../tests/low-priority.cjs');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('../tests/browser.cjs');
const { createServer } = require('../server/index.cjs');

const flags = process.argv.slice(2), flag = n => (flags.find(f => f.startsWith(`--${n}=`)) || '').slice(n.length + 3);
const yawOff = (+flag('yaw') || 0) * Math.PI / 180, tag = flag('tag') + (flag('yaw') ? `-yaw${flag('yaw')}` : ''), shots = !flags.includes('--no-shots'), only = flag('only');
const out = process.env.OUT ? path.resolve(process.env.OUT) : path.join(__dirname, '..', 'docs', 'scorecard', 'now');
const NEAR = 0.3, AT = flag('at').split(',').filter(Boolean).map(Number);
// where each scene is walked into from: [x, z, y hint, toward x, toward z] (the fights' ways in, tools/camera-walk.cjs)
const FROM = {
  'cv-intro-beach': [-1, -87.4, 0], 'cv-intro-quay': [32, -39, 0], 'cv-intro-elite': [160.1, 95.3, 12], 'cv-intro-fort': [193.2, -6.1, 16],
  'cv-intro-market': [48.3, 15.7, 0], 'cv-intro-cliff': [187.9, 53.9, 14], 'cv-intro-dock': [133.5, -39.1, 3],
  'cv-brann': [108, -44, 3, 92.5, -44],
};

function install(NEAR) {
  const S = window.__sg = {};
  const visible = o => { for (let v = o; v; v = v.parent) if (!v.visible) return false; return true; };
  const matOf = o => Array.isArray(o.material) ? o.material[0] : o.material;
  const solid = o => { const m = matOf(o); return m && !(m.transparent && m.opacity < 0.5) && m.depthWrite !== false && m.colorWrite !== false; };
  S.collect = () => { const l = []; stage.group.updateMatrixWorld(true);
    stage.group.traverse(o => { if (o.isMesh && !o.isSprite && visible(o) && solid(o) && o.geometry && o.geometry.attributes.position) l.push(o); });
    for (const e of Game.enemies) if (e.mesh) e.mesh.traverse(o => { if (o.isMesh && visible(o) && solid(o) && o.geometry && o.geometry.attributes.position) l.push(o); });
    S.meshes = l; S.mats = [...new Set(l.flatMap(o => [].concat(o.material)))]; return l.length; };
  S.name = o => { let n = o.name; for (let v = o.parent; !n && v; v = v.parent) n = v.name; return n || 'mesh'; };
  const rc = new THREE.Raycaster(), v = new THREE.Vector3(), d = new THREE.Vector3();
  S.probe = (prev) => {
    const c = Game.cam, r = {};
    camera.position.copy(c.pos); camera.lookAt(c.look); camera.updateMatrixWorld();
    rc.near = 0; rc.far = NEAR;
    for (const sx of [-1, 0, 1]) for (const sy of [-1, 0, 1]) {
      v.set(sx, sy, 0.5).unproject(camera).sub(camera.position).normalize(); rc.set(camera.position, v);
      const q = rc.intersectObjects(S.meshes, false)[0];
      if (q) { r.cut = S.name(q.object) + '@' + q.distance.toFixed(2); break; }
    }
    if (prev) {
      d.copy(c.pos).sub(prev); const L = d.length();
      if (L > 1e-4) { rc.set(prev, d.normalize()); rc.far = L; const q = rc.intersectObjects(S.meshes, false)[0]; if (q) r.through = S.name(q.object); }
    }
    for (const s of world.solids) if (!s.low && segBox3(c.pos.x, c.pos.y, c.pos.z, 0, 0, 0, s, 0) === 0) { r.inside = s.kind + ':' + (s.id || ''); break; }
    for (const s of world.slabs) if (!r.inside && segBox3(c.pos.x, c.pos.y, c.pos.z, 0, 0, 0, s, 0) === 0) r.inside = 'slab:' + (s.kind || '');
    return r;
  };
  // Steps the game until the scene is over, probing its glides. `at`: steps (from the scene's start) to stop for a frame.
  S.run = (stopAt) => {
    const st = S.st, c = Game.cam, sim = __arena.tests.sim;
    S.mats.forEach(m => { m.__side = m.side; m.side = THREE.DoubleSide; });
    let stop = false;
    while (!stop && (storyCutscene.active || st.n === 0) && st.n < 3600) {
      st.prev.copy(c.pos); sim.step(1);
      if (!storyCutscene.active) break;
      st.n++;
      const def = storyCutscene.def, lead = Math.min(CONFIG.storyRun.glide, def.shots[0].time * 0.8);
      const phase = storyCutscene.gliding ? 'back' : storyCutscene.shot === 0 && storyCutscene.shotTime < lead ? 'in' : null;
      const vx = c.pos.x - st.prev.x, vy = c.pos.y - st.prev.y, vz = c.pos.z - st.prev.z;
      if (phase) {
        const r = S.probe(st.prev);
        if (st.v && st.phase === phase) st.jerk = Math.max(st.jerk, Math.hypot(vx - st.v[0], vy - st.v[1], vz - st.v[2]));
        for (const k of ['cut', 'through', 'inside']) if (r[k]) { st[k]++; if (!st.first[k]) st.first[k] = `${phase} step ${st.n} ${r[k]} cam ${c.pos.toArray().map(x => x.toFixed(1))}`; }
        st.steps[phase]++;
      }
      st.v = [vx, vy, vz]; st.phase = phase;
      if (stopAt.includes(st.n) || (phase === 'back' && !st.midBack && storyCutscene.gliding && st.steps.back === Math.round(CONFIG.storyRun.glide * 30))) { st.midBack = st.midBack || phase === 'back'; stop = true; }
    }
    S.mats.forEach(m => { m.side = m.__side; });
    return { active: storyCutscene.active, n: st.n, phase: st.phase };
  };
}

(async () => {
  fs.mkdirSync(out, { recursive: true });
  const app = createServer({ dev: true }); await new Promise(r => app.server.listen(0, '127.0.0.1', r));
  const url = `http://127.0.0.1:${app.server.address().port}/combat-arena-3d.html#dev`;
  const browser = await chromium.launch({ ...(process.platform === 'win32' ? { channel: 'msedge' } : {}), headless: true });
  const errors = [], results = [];
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  page.on('pageerror', e => errors.push(e.message.slice(0, 200)));
  await page.addInitScript(() => {
    localStorage.clear();
    localStorage.setItem('combat-arena-3d.settings', JSON.stringify({ v: 3, graphics: 'normal', volume: 0, lessons: false, fpsCounter: false }));
    localStorage.setItem('combatArena.showcase', JSON.stringify({ seen: '9.9.9', at: Date.now() }));
    localStorage.setItem('combatArena.sparring', JSON.stringify({ seen: true, done: true }));
  });
  try {
    await page.goto(url); await page.waitForFunction(() => window.__arenaReady, null, { timeout: 120000 });
    await page.evaluate(() => { if (typeof showcase !== 'undefined' && showcase.running) showcase.stop(); storyRun.draft('corvel'); });
    await page.waitForFunction(() => Game.level && Game.level.id === 'corvel' && Game.loading <= 0, null, { timeout: 90000 });
    await page.waitForTimeout(800);
    await page.addStyleTag({ content: '#lesson,.world-hint,#hud,#fpsCounter{display:none!important}' });
    await page.evaluate(`(${install.toString()})(${NEAR})`);
    const scenes = await page.evaluate(() => {
      if (storyCutscene.active) storyCutscene.stop(); Game.manualClock = true; Game.worldWaiting = false;
      Game.player.hp = Game.player.maxHp = 1e6;
      return Game.level.story.cutscenes.map(c => c.id);
    });
    const order = [...scenes.filter(id => id.startsWith('cv-intro-')), 'cv-brann', 'cv-gemini'].filter(id => scenes.includes(id) && (!only || only.split(',').includes(id)));
    console.log(`corvel: ${await page.evaluate(() => __sg.collect())} meshes; scenes ${order.join(', ')}`);
    for (const id of order) {
      // every fight won but this scene's own; the player walked in (or, for the closing scene, Brann falls)
      const set = await page.evaluate(([id, from, yawOff]) => {
        const zone = id === 'cv-brann' || id === 'cv-gemini' ? 'cv-brann' : 'cv-' + id.slice('cv-intro-'.length);
        for (const z of Game.zones) { if (z.id === zone || (z.id === 'cv-brann' && id !== 'cv-gemini')) continue; for (const a of z.actors) if (a.alive()) { a.hp = 0; a.die(); } }
        const p = Game.player, sim = __arena.tests.sim;
        if (id === 'cv-gemini') {   // on his deck, 6 m from him toward the gangway, the play camera behind; then he falls
          const e = Game.enemies.find(o => o.def.id === 'pillagerCaptain');
          const yaw = Math.atan2(97 - 87, -44 + 55); p.x = p.px = 87 + Math.sin(yaw) * 6; p.z = p.pz = -55 + Math.cos(yaw) * 6; p.y = p.py = world.floorY(p.x, p.z, 7);
          p.yaw = p.pyaw = Math.atan2(87 - p.x, -55 - p.z); p.vx = p.vz = 0; Game.cam.yaw = p.yaw + yawOff; Game.updateCamera(0, true);
          Game.moveInput = () => ({ x: 0, z: 0, has: false });
          if (e) { e.step = function (dt) { this.stateTime += dt; }; e.x = e.px = 87; e.z = e.pz = -55; Game.setLock(e); for (let i = 0; i < 120; i++) sim.step(1); e.hp = 0; e.die(); }
          for (let i = 0; i < 600 && !storyCutscene.active; i++) sim.step(1);
          return { zone, ok: storyCutscene.id === 'cv-gemini' };
        }
        const z = Game.zones.find(q => q.id === zone), e0 = z && z.actors[0], tx = from[3] ?? (e0 ? e0.x : from[0]), tz = from[4] ?? (e0 ? e0.z : from[1]);
        p.x = p.px = from[0]; p.z = p.pz = from[1]; p.y = p.py = world.floorY(from[0], from[1], from[2] + 1); p.vx = p.vz = 0;
        p.yaw = p.pyaw = Math.atan2(tx - p.x, tz - p.z); Game.cam.yaw = p.yaw + yawOff; Game.setLock(null); Game.updateCamera(0, true);
        Game.moveInput = () => { const dx = tx - Game.player.x, dz = tz - Game.player.z, l = Math.hypot(dx, dz) || 1; return { x: dx / l, z: dz / l, has: true }; };
        for (let i = 0; i < 900 && !storyCutscene.active; i++) sim.step(1);
        return { zone, ok: storyCutscene.id === id, at: [p.x, p.y, p.z].map(v => +v.toFixed(1)), mode: Game.mode, st: p.state, alive: p.alive(), played: storyCutscene.id, mi: Game.moveInput().x };
      }, [id, FROM[id] || [0, 0, 0], yawOff]);
      if (!set.ok) { console.log(`  ${id}: did not start (${JSON.stringify(set)})`); results.push({ id, missing: true }); continue; }
      await page.evaluate(() => { __sg.collect(); __sg.st = { n: 0, prev: Game.cam.pos.clone(), cut: 0, through: 0, inside: 0, jerk: 0, steps: { in: 0, back: 0 }, first: {} }; });
      let r;
      do {
        r = await page.evaluate(at => __sg.run([15, ...at]), AT);
        if (r.active && shots) {
          await page.evaluate(() => Game.render(1, CONFIG.step));
          const at = r.n === 15 ? 'start' : AT.includes(r.n) ? 's' + r.n : 'back';
          await page.screenshot({ path: path.join(out, `glide-${id}-${at}${tag ? '-' + tag : ''}.jpg`), type: 'jpeg', quality: 82 });
        }
      } while (r.active);
      await page.evaluate(() => { Game.moveInput = () => ({ x: 0, z: 0, has: false }); });
      const st = await page.evaluate(() => { const s = __sg.st; return { cut: s.cut, through: s.through, inside: s.inside, jerk: +s.jerk.toFixed(3), steps: s.steps, first: s.first }; });
      results.push({ id, ...st });
      console.log(`  ${id}: glide in ${st.steps.in} steps, back ${st.steps.back}; cut ${st.cut}, through ${st.through}, inside ${st.inside}, jerk max ${st.jerk} m/step`);
      for (const [k, s] of Object.entries(st.first)) console.log(`    first ${k}: ${s}`);
      await page.evaluate(zone => { for (const z of Game.zones) if (z.id === zone) for (const a of z.actors) if (a.alive()) { a.hp = 0; a.die(); } }, set.zone);
    }
  } finally { await browser.close(); app.server.close(); }
  if (errors.length) console.log('page errors:\n  ' + errors.join('\n  '));
  const bad = results.filter(r => r.missing || r.cut || r.through || r.inside);
  console.log(`${results.length} scenes; ${bad.length} with a glide inside something`);
  fs.mkdirSync(path.join(__dirname, '..', '.scratch'), { recursive: true });
  fs.writeFileSync(path.join(__dirname, '..', '.scratch', `scene-glide${tag ? '-' + tag : ''}.json`), JSON.stringify(results, null, 1));
  process.exit(bad.length || errors.length ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
