'use strict';
// The glitch sweep (pass 268, Aleix after playing Corvel: "visual glitches, etc"): a level walked and fought at the game
// camera, stepped by hand (Game.manualClock) and measured, so a glitch is a number and a frame, not a guess from a video.
//   walk     the way across a level, a sample every `STEP` m, the player walking it (the camera's own follow, 0.25 s a
//            sample) at desktop and phone size. At each sample, against the level's drawn geometry (stage.group):
//              inside  the first thing on the line from the camera to the player's chest is a back face: the camera
//                      sits inside a mesh (or behind a one-sided sheet)
//              close   drawn geometry within `NEAR` m of the camera across the view (the near plane cuts it open,
//                      or one wall of it fills the screen)
//              blocked something drawn stands on the line from the camera to the player's chest
//            A frame of the first sample of each run of finds: glitch-<level>-<size>-<n>.jpg.
//   zfight   every pair of the level's drawn triangles on one plane (within 3 mm), facing
//            the same way and overlapping: z-fighting (flicker) wherever both draw. Pairs sharing under 1 m2 in all (a
//            house's trim, a roof's edge) are listed apart and not counted.
//   fights   each fight of the level, the test bot playing the player's hands, stepped by hand: the two drawn figures
//            along the line between the player and each foe near him (rush-clip's PROBE `gap`, pass 219): in contact (bodies
//            within `CONTACT` m) and the figures under `OVERLAP` m apart: pressed into each other. A frame of the deepest
//            contact of each fight (glitch-<level>-fight-<zone>.jpg), over the bar or not. And (pass 347) foe against foe: the
//            closest two awake foes each step, their bodies' space (under `FOE_CLOSE` m: pressed together) and their drawn
//            figures' gap (under `OVERLAP` m: inside each other); counted under `foes`, `foeInside` in the totals.
// Levels: gull-rock (default), corvel. Output: docs/scorecard/now/glitch-*.jpg and .scratch/glitch-sweep.json; exit 1 when a
// count is over its bar (`BARS`), so it is a rerunnable check.
// Usage: node tools/browser-lock.cjs run <pass> -- node tools/glitch-sweep.cjs [walk] [zfight] [fights] [--level=gull-rock] [--no-shots]
require('../tests/low-priority.cjs');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('../tests/browser.cjs');
const { createServer } = require('../server/index.cjs');

const args = process.argv.slice(2), flags = args.filter(a => a.startsWith('--')), parts = args.filter(a => !a.startsWith('--'));
const want = p => !parts.length || parts.includes(p);
const level = (flags.find(f => f.startsWith('--level=')) || '--level=gull-rock').slice(8), shots = !flags.includes('--no-shots');
const root = path.join(__dirname, '..'), out = path.join(root, 'docs', 'scorecard', 'now'), json = path.join(root, '.scratch', 'glitch-sweep.json');
const STEP = 0.6, NEAR = 0.35, OVERLAP = -0.35, CONTACT = 0.1, FOE_CLOSE = 0.25;   // (pass 347) two foes' bodies nearer than FOE_CLOSE m: pressed together
// The most of each a level may show: camera inside drawn geometry or with geometry cut by its near plane, samples;
// z-fighting pairs; frames of a foe's figure inside the player's.
// zfight 3: Gull Rock's three pairs inside one merged mesh each (a side skirt under the slip, the cliff path's side, two
// kerbs' ends at the beach), seen once the check looked inside a mesh (pass 268, BACKLOG); a new pair fails it.
const BARS = { inside: 0, close: 0, zfight: 3, overlap: 0 };
// The way across each level, as a player walks it: [x, z, floor y] (gull-rock since pass 313: round the yard, then the jetty).
const WAYS = {
  'gull-rock': [[2.5, 0.5, 0], [6, -2, 0], [13, -2, 0], [6, 5, 0], [14, 0, 0], [22, -2.8, 0]],
  // a level with fights (corvel): each fight's way in, in order (`FIGHTS`); a stretch that crosses a house, a wall or a
  // cliff is skipped sample by sample (no player stands there)
};
// Each fight: its zone, where the player walks in [x, z, y, facing], the most seconds of play. A level not listed reads
// them from itself in the page (as tools/corvel-play.cjs fightsOf: 12 m from the first foe toward the way out of the
// fight before, facing him), so they follow the level; Brann's (cv-brann) is left out: he waits off stage for his entrance.
const FIGHTS = { 'gull-rock': [] };   // (pass 313) the yard has no fights
const fightsOf = (page, secs = 30) => FIGHTS[level] || page.evaluate(secs => {
  const L = Game.level, G = L.gated;
  return G.map((g, i) => {
    const a = Game.zones.find(z => z.id === g.id).actors[0].home, e = i ? G[i - 1].way : L.start;
    const dx = e.x - a.x, dz = e.z - a.z, d = Math.hypot(dx, dz) || 1, k = Math.min(d, 12) / d, x = a.x + dx * k, z = a.z + dz * k;
    return [g.id, x, z, a.y, Math.atan2(a.x - x, a.z - z), secs];
  }).filter(f => f[0] !== 'cv-brann');
}, secs);

// In the page: the probes.
function install() {
  const S = window.__sweep = {};
  const visible = o => { for (let v = o; v; v = v.parent) if (!v.visible) return false; return true; };
  const matOf = o => Array.isArray(o.material) ? o.material[0] : o.material;
  const solid = o => { const m = matOf(o); return m && !(m.transparent && m.opacity < 0.5) && m.depthWrite !== false && m.colorWrite !== false; };
  S.name = o => { const m = matOf(o), c = m && m.color ? m.color.getHexString() : '-';
    let n = o.name; for (let v = o.parent; !n && v; v = v.parent) n = v.name; return `${n || o.geometry.type}#${c}`; };
  S.collect = () => { const l = []; stage.group.updateMatrixWorld(true);
    stage.group.traverse(o => { if (o.isMesh && !o.isSprite && visible(o) && solid(o) && o.geometry && o.geometry.attributes.position) l.push(o); });
    S.meshes = l; return l.length; };
  const rc = new THREE.Raycaster(), v = new THREE.Vector3(), d = new THREE.Vector3(), n = new THREE.Vector3(), head = new THREE.Vector3();
  // The camera's look at the player: what is first on the line, and what is near the camera across the view.
  S.probe = near => {
    const p = Game.player, from = camera.position, r = { cam: from.toArray().map(x => +x.toFixed(2)) };
    head.set(p.x, p.y + 1.2, p.z); d.copy(head).sub(from); const L = d.length(); d.normalize();
    // both sides of every face, so a ray from inside a one-sided box meets its back face
    const mats = [...new Set(S.meshes.flatMap(o => [].concat(o.material)))], sides = mats.map(m => { const s = m.side; m.side = THREE.DoubleSide; return s; });
    rc.set(from, d); rc.near = 0; rc.far = L - 0.45;
    const h = rc.intersectObjects(S.meshes, false)[0];
    if (h) { n.copy(h.face.normal).transformDirection(h.object.matrixWorld);
      if (n.dot(d) > 0) r.inside = S.name(h.object); else r.blocked = S.name(h.object) + '@' + h.distance.toFixed(2); }
    rc.far = near;
    for (const sx of [-1, -0.5, 0, 0.5, 1]) for (const sy of [-1, -0.3, 0.4, 1]) {
      v.set(sx, sy, 0.5).unproject(camera).sub(from).normalize(); rc.set(from, v);
      const c = rc.intersectObjects(S.meshes, false)[0];
      if (c) { r.close = S.name(c.object) + '@' + c.distance.toFixed(2); break; }
    }
    mats.forEach((m, i) => { m.side = sides[i]; });
    r.at = [+p.x.toFixed(1), +p.z.toFixed(1)];
    return r;
  };
  // The area two triangles in a plane share (Sutherland-Hodgman, the first clipped by the second's edges).
  const clipArea = (P, Q) => {
    const ccw = T => (T[1][0] - T[0][0]) * (T[2][1] - T[0][1]) - (T[1][1] - T[0][1]) * (T[2][0] - T[0][0]) > 0 ? T : [T[0], T[2], T[1]];
    let out = ccw(P); const C = ccw(Q);
    for (let i = 0; i < 3 && out.length; i++) {
      const a = C[i], b = C[(i + 1) % 3], side = p => (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]), inp = out; out = [];
      for (let j = 0; j < inp.length; j++) {
        const p = inp[j], q = inp[(j + 1) % inp.length], sp = side(p), sq = side(q);
        if (sp >= 0) out.push(p);
        if ((sp >= 0) !== (sq >= 0)) { const k = sp / (sp - sq); out.push([p[0] + (q[0] - p[0]) * k, p[1] + (q[1] - p[1]) * k]); }
      }
    }
    let A = 0; for (let j = 0; j < out.length; j++) { const p = out[j], q = out[(j + 1) % out.length]; A += p[0] * q[1] - q[0] * p[1]; }
    return Math.abs(A) / 2;
  };
  // Triangles of the level's pieces on one plane, facing one way, overlapping: z-fighting.
  S.zfight = () => {
    const seaY = Game.level.harbour && Game.level.harbour.sea ? Game.level.harbour.sea.y : -Infinity;
    const tris = [], a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), e1 = new THREE.Vector3(), e2 = new THREE.Vector3(), m = new THREE.Matrix4(), w = new THREE.Matrix4();
    S.meshes.forEach((o, oi) => {
      const mat = matOf(o); if (mat.polygonOffset) return;
      const pos = o.geometry.attributes.position, idx = o.geometry.index, count = idx ? idx.count : pos.count, inst = o.isInstancedMesh ? o.count : 1;
      for (let k = 0; k < inst; k++) {
        w.copy(o.matrixWorld); if (o.isInstancedMesh) { o.getMatrixAt(k, m); w.multiply(m); }
        for (let i = 0; i + 2 < count; i += 3) {
          const ia = idx ? idx.getX(i) : i, ib = idx ? idx.getX(i + 1) : i + 1, ic = idx ? idx.getX(i + 2) : i + 2;
          a.fromBufferAttribute(pos, ia).applyMatrix4(w); b.fromBufferAttribute(pos, ib).applyMatrix4(w); c.fromBufferAttribute(pos, ic).applyMatrix4(w);
          e1.subVectors(b, a); e2.subVectors(c, a); const nn = new THREE.Vector3().crossVectors(e1, e2), area = nn.length() / 2; if (area < 0.004) continue;
          nn.normalize(); if (nn.y < -0.5) continue;   // an underside: no camera looks up at it
          if (Math.max(a.y, b.y, c.y) < seaY) continue;   // under the sea: never seen
          tris.push({ i: tris.length, o, n: nn, dd: nn.dot(a), pts: [a.clone(), b.clone(), c.clone()], area });
        }
      }
    });
    const buckets = new Map(), key = t => [Math.round(t.n.x * 20), Math.round(t.n.y * 20), Math.round(t.n.z * 20), Math.round(t.dd * 50)].join(',');
    for (const t of tris) { const k = key(t); if (!buckets.has(k)) buckets.set(k, []); buckets.get(k).push(t); }
    const found = new Map();
    // in-plane overlap: the two triangles' boxes in the plane's two axes, shrunk a hair (touching edges are no fight)
    const box = (t, u, v2) => { let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; for (const p of t.pts) { const x = p.dot(u), y = p.dot(v2); x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); } return [x0, x1, y0, y1]; };
    for (const [k, list] of buckets) {
      const [nx, ny, nz, dq] = k.split(',').map(Number), near = [];
      for (let q = -1; q <= 1; q++) { const l2 = buckets.get([nx, ny, nz, dq + q].join(',')); if (l2) near.push(...l2); }
      for (const t of list) for (const s of near) {
        if (s.i <= t.i) continue;   // each pair once; a merged mesh's own pieces too (a deck's planks over its board)
        if (t.n.dot(s.n) < 0.999 || Math.abs(t.dd - s.dd) > 0.003) continue;
        const u = Math.abs(t.n.y) < 0.9 ? new THREE.Vector3(0, 1, 0).cross(t.n).normalize() : new THREE.Vector3(1, 0, 0).cross(t.n).normalize(), v2 = new THREE.Vector3().crossVectors(t.n, u);
        const A = box(t, u, v2), B = box(s, u, v2), ox = Math.min(A[1], B[1]) - Math.max(A[0], B[0]), oy = Math.min(A[3], B[3]) - Math.max(A[2], B[2]);
        if (ox < 0.05 || oy < 0.05) continue;
        const area = clipArea(t.pts.map(p => [p.dot(u), p.dot(v2)]), s.pts.map(p => [p.dot(u), p.dot(v2)]));
        if (area < 0.01) continue;
        const id = S.name(t.o) + ' / ' + S.name(s.o); const f = found.get(id) || { pair: id, n: 0, at: t.pts[0].toArray().map(x => +x.toFixed(2)), area: 0,
          tris: [t, s].map(q => q.pts.map(p => p.toArray().map(x => +x.toFixed(2)))) };
        f.n++; f.area += area; found.set(id, f);
      }
    }
    return { tris: tris.length, pairs: [...found.values()].filter(f => f.area >= 1).sort((p, q) => q.area - p.area).map(f => ({ ...f, area: +f.area.toFixed(2) })),
      small: [...found.values()].filter(f => f.area < 1).map(f => `${f.pair} ${f.area.toFixed(2)} m2 at ${f.at}`) };
  };
  // The two drawn figures along the line between the player and a foe: the foe's nearest vertex toward the player within
  // the player's width and height, and the player's farthest toward him; `gap` the space left (below 0: one inside the other).
  const w = new THREE.Vector3();
  const verts = (rig, cap) => { const l = [], weapon = new Set(rig.weaponMeshes || []);
    rig.root.traverse(o => { if (!o.isMesh || !o.geometry?.attributes?.position || o.userData.xray || weapon.has(o) || o.material?.isMeshBasicMaterial) return;
      const cnt = o.geometry.attributes.position.count, st = Math.max(1, Math.floor(cnt / cap)), list = []; for (let i = 0; i < cnt; i += st) list.push(i); l.push({ o, list }); });
    return l; };
  const place = (m, i, o) => { if (m.o.isSkinnedMesh) m.o.getVertexPosition(i, o); else o.fromBufferAttribute(m.o.geometry.attributes.position, i); return o.applyMatrix4(m.o.matrixWorld); };
  S.gap = () => {
    const p = Game.player; if (!p || !p.rig || !p.alive() || p.phasing || p.state === PS.EXECUTE) return null;   // a Finishing Blow steps through, as it means to
    const mine = p.rig.__sv || (p.rig.__sv = verts(p.rig, 150));
    let worst = null;
    for (const e of Game.enemies) {
      if (!e.alive() || !e.rig || e.figure) continue;
      const dx = e.x - p.x, dz = e.z - p.z, dd = Math.hypot(dx, dz); if (dd > 2.2) continue;
      const ux = dx / (dd || 1), uz = dz / (dd || 1), his = e.rig.__sv || (e.rig.__sv = verts(e.rig, 150));
      let hisFront = -9, myFront = -9;
      for (const m of his) { if (!m.o.visible) continue; for (const i of m.list) { place(m, i, w); const rx = w.x - p.x, rz = w.z - p.z;
        if (Math.abs(rx * uz - rz * ux) < 0.3 && w.y > p.y + 0.2 && w.y < p.y + 1.5) hisFront = Math.max(hisFront, dd - (rx * ux + rz * uz)); } }
      for (const m of mine) { if (!m.o.visible) continue; for (const i of m.list) { place(m, i, w); const rx = w.x - p.x, rz = w.z - p.z;
        if (Math.abs(rx * uz - rz * ux) < 0.3 && w.y > p.y + 0.2 && w.y < p.y + 1.5) myFront = Math.max(myFront, rx * ux + rz * uz); } }
      if (hisFront < -8 || myFront < -8) continue;
      const g = dd - hisFront - myFront;
      if (!worst || g < worst.gap) worst = { gap: +g.toFixed(3), foe: e.def.id, sim: +(dd - (p.bodyRadius ?? p.radius) - (e.bodyRadius ?? e.radius)).toFixed(3), dd: +dd.toFixed(2), state: e.state + '/' + (p.state || '') };
    }
    return worst;
  };
  // (pass 347) Foes against each other in a fight of several: the two closest foes of the zone, awake and standing: their
  // bodies' centres `d` m apart, the space between their bodies `edge` m (below 0: inside each other), and their drawn
  // figures' gap along the line between them `fig` (as `gap` above, at their chest height; below 0: one inside the other).
  S.foes = zone => {
    const L = Game.enemies.filter(e => e.alive() && !e.figure && e.rig && e.zone === zone && !e.asleep && e.in('fighting'));
    let best = null;
    for (let i = 0; i < L.length; i++) for (let j = i + 1; j < L.length; j++) {
      const a = L[i], b = L[j], d = Math.hypot(a.x - b.x, a.z - b.z), edge = d - (a.bodyRadius ?? a.radius) - (b.bodyRadius ?? b.radius);
      if (Math.abs(a.y - b.y) > 1.5 || (best && edge >= best.edge)) continue;
      best = { d: +d.toFixed(3), edge: +edge.toFixed(3), fig: null, pair: a.def.id + '+' + b.def.id, state: a.state + '/' + b.state, a, b };
    }
    if (!best) return null;
    const { a, b } = best; delete best.a; delete best.b;
    if (best.d < 2.6) {
      const ux = (b.x - a.x) / (best.d || 1), uz = (b.z - a.z) / (best.d || 1);
      const front = (e, sx, sz) => { const l = e.rig.__sv || (e.rig.__sv = verts(e.rig, 150)); let f = -9;
        for (const m of l) { if (!m.o.visible) continue; for (const i of m.list) { place(m, i, w); const rx = w.x - e.x, rz = w.z - e.z;
          if (Math.abs(rx * sz - rz * sx) < 0.3 && w.y > e.y + 0.4 && w.y < e.y + 1.6) f = Math.max(f, rx * sx + rz * sz); } }
        return f; };
      const fa = front(a, ux, uz), fb = front(b, -ux, -uz);
      if (fa > -8 && fb > -8) best.fig = +(best.d - fa - fb).toFixed(3);
    }
    return best;
  };
}

(async () => {
  fs.mkdirSync(out, { recursive: true }); fs.mkdirSync(path.dirname(json), { recursive: true });
  for (const f of fs.readdirSync(out)) if (f.startsWith(`glitch-${level}-`)) fs.rmSync(path.join(out, f));
  const app = createServer({ dev: true }); await new Promise(r => app.server.listen(0, '127.0.0.1', r));
  const url = `http://127.0.0.1:${app.server.address().port}/combat-arena-3d.html#dev`;
  const browser = await chromium.launch({ channel: 'msedge', headless: true });
  const result = { level }, errors = [];
  async function open(view, phone) {
    const ctx = await browser.newContext({ viewport: view, deviceScaleFactor: 1, hasTouch: phone, isMobile: phone });
    const page = await ctx.newPage();
    page.on('pageerror', e => errors.push(e.message.slice(0, 200)));
    await page.addInitScript(() => {
      localStorage.clear();
      localStorage.setItem('combat-arena-3d.settings', JSON.stringify({ graphics: 'normal', volume: 0, lessons: false }));
      localStorage.setItem('combatArena.showcase', JSON.stringify({ seen: '9.9.9', at: Date.now() }));
      localStorage.setItem('combatArena.sparring', JSON.stringify({ seen: true, done: true }));
    });
    await page.goto(url); await page.waitForFunction(() => window.__arenaReady, null, { timeout: 120000 });
    await page.evaluate(() => { if (typeof showcase !== 'undefined' && showcase.running) showcase.stop(); });
    await page.evaluate(id => storyRun.draft(id), level);
    await page.waitForFunction(id => Game.level && Game.level.id === id && Game.loading <= 0, level, { timeout: 90000 });
    await page.waitForTimeout(800);
    await page.addStyleTag({ content: '#storyCut,#lesson,.world-hint{display:none!important}' });
    await page.evaluate(install);
    await page.evaluate(() => { if (storyCutscene.active) storyCutscene.stop(); Game.manualClock = true; });
    return { ctx, page };
  }
  const frame = async (page, name) => { if (!shots) return; await page.screenshot({ path: path.join(out, `glitch-${level}-${name}.jpg`), type: 'jpeg', quality: 82 }); };

  if (want('walk') || want('zfight')) {
    for (const [size, view, phone] of [['desktop', { width: 1280, height: 720 }, false], ['phone', { width: 844, height: 390 }, true]]) {
      if (!want('walk') && size === 'phone') continue;
      const { ctx, page } = await open(view, phone);
      // Every fight won (its gate open, its foes down): the way is walked as a player who has fought it finds it.
      await page.evaluate(() => { for (const z of Game.zones) { for (const a of z.actors) if (a.alive()) { a.hp = 0; a.die(); } z.beaten = true; } });
      for (let i = 0; i < 240; i++) await page.evaluate(() => { Game.update(CONFIG.step); });
      const meshes = await page.evaluate(() => __sweep.collect());
      if (want('zfight') && size === 'desktop') {
        const z = await page.evaluate(() => __sweep.zfight());
        result.zfight = z; console.log(`zfight: ${z.tris} triangles, ${z.pairs.length} coplanar overlapping pairs of 1 m2 or more (${z.small.length} smaller)`);
        for (const q of z.pairs.slice(0, 12)) console.log(`  ${q.pair}: ${q.n} tris, ${q.area} m2 at ${q.at}`);
      }
      if (!want('walk')) { await ctx.close(); continue; }
      const way = WAYS[level] || (await fightsOf(page)).map(([, x, z, y]) => [x, z, y]), helm = await page.evaluate(() => Game.level.story && Game.level.story.helm ? Game.level.story.helm.at : null);
      // the helm on its deck: the floor's top there (a ship's deck over the sea)
      const pts = helm ? [...way, [helm[0], helm[1], await page.evaluate(([x, z]) => world.floorY(x, z, 30), helm)]] : way, samples = [];
      // first the level's own start, as its first frame shows it (the camera sat in the cove's well roof, pass 268)
      const st = await page.evaluate(() => Game.level.start || null);
      if (st) samples.push([st.x, st.z, st.y || 0, st.yaw || 0]);
      for (let i = 0; i + 1 < pts.length; i++) {
        const [x0, z0, y0] = pts[i], [x1, z1, y1] = pts[i + 1], L = Math.hypot(x1 - x0, z1 - z0), n = Math.max(1, Math.round(L / STEP));
        for (let k = 0; k < n; k++) samples.push([x0 + (x1 - x0) * k / n, z0 + (z1 - z0) * k / n, y0 + (y1 - y0) * k / n, Math.atan2(x1 - x0, z1 - z0)]);
      }
      const finds = []; let run = null, shot = 0;
      for (let s = 0; s < samples.length; s++) {
        const [x, z, y, yaw] = samples[s];
        const r = await page.evaluate(([x, z, y, yaw, first, near]) => {
          const p = Game.player, sp = CONFIG.player ? (CONFIG.player.speed || 5) : 5;
          p.x = p.px = x; p.z = p.pz = z; p.y = p.py = world.floorY(x, z, y + 1.2);
          // a body standing here is pushed out of a wall or a prop (the world's own collision): no player stands there
          const q = { x, z, px: x, pz: z, y: p.y, py: p.y, radius: p.radius, height: p.height, grounded: true }; clampToWorld(q);
          const inSolid = Math.hypot(q.x - x, q.z - z) > 0.05; p.yaw = p.pyaw = yaw; p.grounded = true; p.peak = p.y;
          p.vx = Math.sin(yaw) * sp; p.vz = Math.cos(yaw) * sp; p.vy = 0;
          if (first) { Game.cam.yaw = yaw; Game.updateCamera(0, true); }
          for (let i = 0; i < 15; i++) { Game.cam.prevPos.copy(Game.cam.pos); Game.cam.prevLook.copy(Game.cam.look); Game.updateCamera(CONFIG.step, false); }
          Game.render(1, CONFIG.step);
          return { ...__sweep.probe(near), inSolid };
        }, [x, z, y, yaw, s === 0, NEAR]);
        if (r.inSolid) continue;   // the straight line between two way points cuts through a prop or a wall: no player stands there
        const bad = r.inside ? 'inside' : r.close ? 'close' : null;
        if (bad) { finds.push({ s, kind: bad, ...r });
          if (!run || run.kind !== bad || s - run.last > 2) { run = { kind: bad, last: s }; shot++; await frame(page, `${size}-${String(shot).padStart(2, '0')}-${bad}`); r.shot = shot; finds[finds.length - 1].shot = shot; }
          run.last = s; }
        else if (r.blocked) finds.push({ s, kind: 'blocked', ...r });
      }
      const count = k => finds.filter(f => f.kind === k).length;
      result[size] = { samples: samples.length, meshes, inside: count('inside'), close: count('close'), blocked: count('blocked'), finds };
      console.log(`walk ${size}: ${samples.length} samples over ${meshes} meshes; inside ${count('inside')}, close ${count('close')}, blocked ${count('blocked')}`);
      for (const f of finds.filter(f => f.kind !== 'blocked')) console.log(`  #${f.s} ${f.kind} at ${f.at}: ${f.inside || f.close}${f.shot ? ` (frame ${f.shot})` : ''}`);
      const blockers = {}; for (const f of finds.filter(f => f.kind === 'blocked')) { const k = f.blocked.split('@')[0]; blockers[k] = (blockers[k] || 0) + 1; }
      if (Object.keys(blockers).length) console.log(`  blocked by: ${Object.entries(blockers).map(([k, v]) => `${k} x${v}`).join(', ')}`);
      await ctx.close();
    }
  }

  if (want('fights')) {
    const { ctx, page } = await open({ width: 1280, height: 720 }, false);
    await page.evaluate(() => {
      const brain = bot.create({ ...BOT_PROFILES[0] });
      window.__sw = { brain };
      Game.moveInput = () => { const p = Game.player; if (p.ctl !== brain.hands) p.ctl = brain.hands;
        const foes = Game.enemies.filter(e => e.alive() && !e.figure && e.zone === window.__swZone);
        return brain.think(CONFIG.step, p, foes, [], projectiles.live(), null).mv; };
    });
    result.fights = [];
    for (const [id, x, z, y, yaw, secs] of await fightsOf(page)) {
      await page.evaluate(([id, x, z, y, yaw]) => { window.__swZone = id; const p = Game.player;
        p.hp = p.maxHp; p.x = p.px = x; p.z = p.pz = z; p.y = p.py = world.floorY(x, z, y + 1); p.yaw = p.pyaw = yaw; p.vx = p.vz = 0;
        Game.cam.yaw = yaw; Game.updateCamera(0, true); }, [id, x, z, y, yaw]);
      let worst = null, press = null, frames = 0, over = 0, contact = 0; const by = {};
      const foes = { frames: 0, close: 0, inside: 0, min: null, minFig: null, sum: 0 };   // (pass 347) foe against foe
      for (let t = 0; t < secs * 60; t += 10) {
        const r = await page.evaluate(id => { const out = [], fo = [];
          for (let i = 0; i < 10; i++) { input.tick(CONFIG.step); Game.update(CONFIG.step); Game.player.hp = Math.max(Game.player.hp, Game.player.maxHp * 0.5);
            Game.render(1, CONFIG.step); out.push(__sweep.gap()); fo.push(__sweep.foes(id)); }
          const z = Game.zones.find(q => q.id === id); return { gaps: out, fo, won: z.gate.open || z.actors.every(a => !a.alive()) }; }, id);
        for (const f of r.fo) { if (!f) continue; foes.frames++; foes.sum += f.d;
          if (f.edge < FOE_CLOSE) foes.close++; if (f.fig !== null && f.fig < OVERLAP) foes.inside++;
          if (!foes.min || f.edge < foes.min.edge) foes.min = f; if (f.fig !== null && (!foes.minFig || f.fig < foes.minFig.fig)) foes.minFig = f; }
        let newWorst = false;
        for (const g of r.gaps) { if (!g) continue; frames++; if (g.sim < 0.02) contact++;
          if (g.gap < OVERLAP && g.sim < CONTACT) { over++; const k = g.foe + ' ' + g.state; by[k] = (by[k] || 0) + 1; }
          if (!worst || g.gap < worst.gap) worst = g;
          if (g.sim < CONTACT && (!press || g.gap < press.gap)) { press = g; newWorst = true; } }
        // the deepest the two pressed together so far (within the last 10 steps): the frame to look at
        if (newWorst) await frame(page, `fight-${id.slice(3)}`);
        if (r.won) break;
      }
      const foeLine = foes.frames ? { frames: foes.frames, mean: +(foes.sum / foes.frames).toFixed(2), close: foes.close, inside: foes.inside, min: foes.min, minFig: foes.minFig } : null;
      const line = { id, frames, contact, overlap: over, worst, press, by, foes: foeLine };
      result.fights.push(line);
      console.log(`fight ${id}: ${frames} frames near a foe, ${contact} in contact, ${over} pressed into each other (in contact, the figures' gap under ${OVERLAP} m); worst ${JSON.stringify(worst)}`);
      if (over) console.log(`  by foe and state (foe/player): ${Object.entries(by).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} x${v}`).join(', ')}`);
      if (foeLine) console.log(`  foes: ${foeLine.frames} frames with two awake, closest pair mean ${foeLine.mean} m; ${foeLine.close} with bodies under ${FOE_CLOSE} m apart, ${foeLine.inside} with figures inside each other; nearest ${JSON.stringify(foeLine.min)}; deepest figures ${JSON.stringify(foeLine.minFig)}`);
    }
    await ctx.close();
  }
  await browser.close(); app.server.close();
  fs.writeFileSync(json, JSON.stringify(result, null, 1));
  const tot = { inside: (result.desktop?.inside || 0) + (result.phone?.inside || 0), close: (result.desktop?.close || 0) + (result.phone?.close || 0),
    zfight: result.zfight ? result.zfight.pairs.length : 0, overlap: (result.fights || []).reduce((s, f) => s + f.overlap, 0),
    foeInside: (result.fights || []).reduce((s, f) => s + (f.foes ? f.foes.inside : 0), 0) };
  const over = Object.keys(BARS).filter(k => tot[k] > BARS[k]);
  console.log(`totals ${JSON.stringify(tot)}; ${errors.length ? 'page errors: ' + errors.join(' | ') : 'console clean'}`);
  console.log(over.length || errors.length ? `FAIL: over the bar: ${over.join(', ')}` : 'ok: every count at its bar');
  process.exit(over.length || errors.length ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
