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
//   roam     (pass 364, with --zone) the player walks the zone's ground for real (stepped by hand, the world's own
//            collision), leg by leg over its `ground` way (a zone's, in its level's data) (round the mast, the helm, along each rail, into the corners).
// --zone=<id>[,<id>] (pass 364, Aleix's note 8: "be careful with the ship arena, there are bugs"): only those zones' fights,
//   a zone with an entrance (Brann's cv-brann) walked into so it plays first; the walk and roam go over the zone's own
//   ground (its zone's `ground`), not the level's way. Logged each step there, for the player and each foe: `fell` (under the
//   ground's floor), `off` (off its rect), `air` / `sunk` (the drawn surface under the feet more than `FOOT` m below
//   them, or over them), `post` (a body inside a mast or pillar), `rail` (a body's drawn width, its bodyRadius, over the
//   ground's edge: through the rail or gunwale), `stuck` (unmoved over `STUCK` s while pushing a move:
//   the bot's or the roam's for the player, a chase for a foe), and the camera's look (inside / close, as the walk's).
// Levels: any Story level (--level=<id>, default gull-rock; with --zone, the level that holds it). Output: docs/scorecard/now/glitch-*.jpg (glitch-<level>-zone-<zone>-* with --zone) and .scratch/glitch-sweep.json; exit 1 when a
// count is over its bar (`BARS`), so it is a rerunnable check.
// Usage: node tools/browser-lock.cjs run <pass> -- node tools/glitch-sweep.cjs [walk] [zfight] [fights] [roam] [--level=gull-rock] [--zone=cv-brann] [--no-shots]
//   [--leg-frames] (a frame at the end of every roam leg, found or not: before/after pictures of the same spots)
require('../tests/low-priority.cjs');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('../tests/browser.cjs');
const { createServer } = require('../server/index.cjs');

const args = require('./level-way.cjs').args(process.argv.slice(2), ['level', 'zone']), flags = args.filter(a => a.startsWith('--')), parts = args.filter(a => !a.startsWith('--'));
const zones = (flags.find(f => f.startsWith('--zone=')) || '').slice(7).split(',').filter(Boolean);
const want = p => (!parts.length && (p !== 'roam' || zones.length)) || parts.includes(p);
// (pass 366) the level and its zones' grounds from the data (js/levels/): --level, else the level that holds --zone
const ALL = (() => { const { createSimulation } = require('../server/headless.cjs'); return createSimulation().inspect().Game.update.constructor('return ALL_LEVELS')(); })();
const level = (flags.find(f => f.startsWith('--level=')) || '').slice(8) || (zones.length && (ALL.find(L => (L.gated || []).some(g => g.id === zones[0])) || {}).id) || 'gull-rock', shots = !flags.includes('--no-shots');
// (pass 364) A zone's own ground (its `ground` in the level's data, js/validate.js): the room it is fought in, where the
// player comes from to walk in (its entrance plays on the way), and the way over it, [x, z, edge]: `edge` a point at or
// past a rail, where being stopped short is the rail's doing (not counted as stuck); `gap` [x0, x1, z0, z1] where its
// edge is open (the gangway).
const GROUNDS = Object.fromEntries(((ALL.find(L => L.id === level) || {}).gated || []).filter(g => g.ground).map(g => [g.id, g.ground]));
const FOOT = 0.15, STUCK = 1.5;
const root = path.join(__dirname, '..'), out = path.join(root, 'docs', 'scorecard', 'now'), json = path.join(root, '.scratch', 'glitch-sweep.json');
const STEP = 0.6, NEAR = 0.35, OVERLAP = -0.35, CONTACT = 0.1, FOE_CLOSE = 0.25;   // (pass 347) two foes' bodies nearer than FOE_CLOSE m: pressed together
// The most of each a level may show: camera inside drawn geometry or with geometry cut by its near plane, samples;
// z-fighting pairs; frames of a foe's figure inside the player's.
// zfight 3: Gull Rock's three pairs inside one merged mesh each (a side skirt under the slip, the cliff path's side, two
// kerbs' ends at the beach), seen once the check looked inside a mesh (pass 268, BACKLOG); a new pair fails it.
// (pass 364) on a zone's ground (--zone): steps of a body fallen, off it, on air or sunk in it, in a post, stuck.
const BARS = { inside: 0, close: 0, zfight: 3, overlap: 0, fell: 0, off: 0, air: 0, sunk: 0, post: 0, rail: 0, stuck: 0 };
// The way and the fights come from the level's own data (tools/level-way.cjs, pass 366): a level with fights is walked
// along each fight's way in, in order (a stretch that crosses a house, a wall or a cliff is skipped sample by sample: no
// player stands there), then its helm; one without, along its `walk`. Each fight is fought from its way in (its zone's
// `approach`, else 12 m from its first foe toward the way out of the fight before, facing him) for up to 30 s; a fight
// that is the boss's entrance (a scene casts him: he holds until it plays, Brann's) is left out unless --zone names it.
const levelWay = require('./level-way.cjs');
const fightsOf = async (page, secs = 30) => (await page.evaluate(() => __levelFights()))
  .filter(f => zones.length ? zones.includes(f.id) : !f.entrance).map(f => [f.id, ...f.at, GROUNDS[f.id] ? 150 : secs]);   // (pass 364) a ground's fight (a boss's) runs long

// In the page: the probes.
function install({ FOOT, STUCK }) {
  const S = window.__sweep = {};
  const visible = o => { for (let v = o; v; v = v.parent) if (!v.visible) return false; return true; };
  const matOf = o => Array.isArray(o.material) ? o.material[0] : o.material;
  const solid = o => { const m = matOf(o); return m && !(m.transparent && m.opacity < 0.5) && m.depthWrite !== false && m.colorWrite !== false; };
  // (pass 507) a piece's attribution: its own name, else its geometry's type; then its named ancestors down from the level's
  // group (`Frostgate>sea>...`), its material colour and its vertex count, so a z-fight names the two pieces that collided
  S.name = o => { const m = matOf(o), c = m && m.color ? m.color.getHexString() : '-', chain = [];
    for (let v = o.parent; v && v !== stage.group; v = v.parent) if (v.name) chain.unshift(v.name);
    const own = o.name || o.geometry.type, verts = o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count;
    return `${chain.length ? chain.join('>') + '>' : ''}${own}#${c}/${verts}v`; };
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
  // (pass 364) A zone's ground: its room's rect, floor and posts (pillars), and each body on it checked step by step.
  const down = new THREE.Vector3(0, -1, 0), top = new THREE.Vector3();
  S.ground = (room, gap) => { const R = Game.level.rooms.find(r => r.id === room), b = R.rect ? R.rect.slice() : [Infinity, -Infinity, Infinity, -Infinity];
    if (R.outline) for (const [x, z] of R.outline) { b[0] = Math.min(b[0], x); b[1] = Math.max(b[1], x); b[2] = Math.min(b[2], z); b[3] = Math.max(b[3], z); }
    const poly = R.outline || [[b[0], b[2]], [b[1], b[2]], [b[1], b[3]], [b[0], b[3]]];
    S.G = { room, rect: b, poly, gap: gap || [0, 0, 0, 0], y: R.y || 0, posts: (R.pillars || []).map(([x, z]) => [x, z]) }; S.track = new Map(); return S.G; };
  // how far (x, z) lies inside the ground's outline from its nearest edge (below 0: outside)
  const edgeDist = (P, x, z) => { let d = Infinity, inside = false;
    for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const [ax, az] = P[j], [bx, bz] = P[i], ux = bx - ax, uz = bz - az, l2 = ux * ux + uz * uz || 1;
      const k = Math.max(0, Math.min(1, ((x - ax) * ux + (z - az) * uz) / l2)); d = Math.min(d, Math.hypot(x - ax - ux * k, z - az - uz * k));
      if ((az > z) !== (bz > z) && x < ax + (z - az) * ux / uz) inside = !inside; }
    return inside ? d : -d; };
  // The drawn surface under a body's feet: how far below them (above them when negative), from a ray down from its knees.
  S.under = e => { top.set(e.x, e.y + 0.6, e.z); rc.set(top, down); rc.near = 0; rc.far = 3;
    const h = rc.intersectObjects(S.meshes, false)[0]; return h ? { d: +(h.distance - 0.6).toFixed(3), what: S.name(h.object) } : { d: 9, what: 'nothing' }; };
  // One body's step on the ground: what is wrong with it, if anything ([] when nothing). `push`: it means to move.
  S.check = (e, key, push, t) => {
    const G = S.G, out = [], r = e.bodyRadius ?? e.radius ?? 0.4, [x0, x1, z0, z1] = G.rect;
    const on = e.x > x0 - 0.5 && e.x < x1 + 0.5 && e.z > z0 - 0.5 && e.z < z1 + 0.5, [g0, g1, g2, g3] = G.gap, atGap = e.x > g0 && e.x < g1 && e.z > g2 && e.z < g3;
    if (on && e.y < G.y - 0.5) out.push('fell');
    if (!on && e.y > G.y - 0.5 && e.y < G.y + 0.5 && !atGap) out.push('off');   // the gangway's way off is no fault
    const br = e.bodyRadius ?? r, ed = edgeDist(G.poly, e.x, e.z);
    if (Math.abs(e.y - G.y) < 0.5 && !atGap && ed > -1 && ed < br - 0.15) out.push('rail:' + (ed - br).toFixed(2));
    if (on && e.grounded !== false && Math.abs(e.y - G.y) < 0.3) { const u = S.under(e);
      if (u.d > FOOT) out.push('air:' + u.d + ' ' + u.what); else if (u.d < -FOOT) out.push('sunk:' + u.d + ' ' + u.what); }
    for (const [px, pz] of G.posts) { const d = Math.hypot(e.x - px, e.z - pz) - r - 0.3; if (d < -0.05) out.push('post:' + d.toFixed(2)); }
    let tr = S.track.get(key); if (!tr) S.track.set(key, tr = { x: e.x, z: e.z, t, last: 0 });
    if (!push || Math.hypot(e.x - tr.x, e.z - tr.z) > 0.1) { tr.x = e.x; tr.z = e.z; tr.t = t; }
    else if (t - tr.t > STUCK) out.push('stuck:' + (t - tr.t).toFixed(1));
    return out;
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
        // (pass 404) one material with no texture and no vertex colours: its shading is a function of the world position and
        // normal alone (js/visuals.js weather() reads vWPos), so both draw the same pixel and nothing flickers (rail tops
        // under their caps, the caps' own corner wedges round a curved shelf: Mosshorn's three)
        const tm = matOf(t.o); if (tm === matOf(s.o) && !Array.isArray(t.o.material) && !t.o.instanceColor && !s.o.instanceColor && !tm.vertexColors
          && !['map', 'normalMap', 'emissiveMap', 'alphaMap', 'aoMap', 'bumpMap'].some(k => tm[k])) continue;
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
      // (pass 393) how far its drawn figure stands past the body the simulation keeps (bodyRadius and bodyAhead), by kind and state
      const past = hisFront - (e.bodyRadius ?? e.radius) - (e.bodyAhead ? e.bodyAhead() : 0) * Math.max(0, -(Math.sin(e.yaw) * ux + Math.cos(e.yaw) * uz)), rk = e.def.id + ' ' + e.state, R = S.reach || (S.reach = {});
      if (!(R[rk] >= past)) R[rk] = +past.toFixed(2);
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
      // (pass 393) each one's figure past the body kept toward the other (bodyRadius, and bodyAhead as far as it faces it)
      const R = S.reach || (S.reach = {}), kept = (e, sx, sz) => (e.bodyRadius ?? e.radius) + (e.bodyAhead ? e.bodyAhead() : 0) * Math.max(0, Math.sin(e.yaw) * sx + Math.cos(e.yaw) * sz);
      for (const [e, f, sx, sz] of [[a, fa, ux, uz], [b, fb, -ux, -uz]]) if (f > -8) { const k = e.def.id + ' ' + e.state + ' (at a foe)', v = f - kept(e, sx, sz); if (!(R[k] >= v)) R[k] = +v.toFixed(2); }
    }
    return best;
  };
}

(async () => {
  fs.mkdirSync(out, { recursive: true }); fs.mkdirSync(path.dirname(json), { recursive: true });
  // (pass 364) a --zone run's frames are its own (glitch-<level>-zone-<zone>-*): it and the level's run never clear each other's
  const tag = zones.length ? `${level}-zone-${zones.join('-')}` : level;
  for (const f of fs.readdirSync(out)) if (f.startsWith(`glitch-${tag}-`) && (zones.length || !f.startsWith(`glitch-${level}-zone-`))) fs.rmSync(path.join(out, f));
  const app = createServer({ dev: true }); await new Promise(r => app.server.listen(0, '127.0.0.1', r));
  const url = `http://127.0.0.1:${app.server.address().port}/combat-arena-3d.html#dev`;
  const browser = await chromium.launch({ ...(process.platform === 'win32' ? { channel: 'msedge' } : {}), headless: true });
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
    await page.evaluate(install, { FOOT, STUCK });
    await levelWay.install(page);
    await page.evaluate(() => { if (storyCutscene.active) storyCutscene.stop(); Game.manualClock = true; });
    return { ctx, page };
  }
  // (pass 364) A zone's entrance, walked into as a player does: from its way in toward the room, a step at a time, until
  // the cutscene it starts has played (or 20 s). True when it played.
  const entrance = (page, id, G) => page.evaluate(([id, from]) => {
    const p = Game.player, real = Game.moveInput; p.x = p.px = from[0]; p.z = p.pz = from[1]; p.y = p.py = world.floorY(from[0], from[1], 6);
    p.vx = p.vz = 0; p.yaw = p.pyaw = -Math.PI / 2; Game.cam.yaw = p.yaw; Game.updateCamera(0, true);
    Game.moveInput = () => storyCutscene.active ? { x: 0, z: 0, has: false } : { x: -1, z: 0, has: true };
    let seen = false;
    for (let i = 0; i < 60 * 30 && !(seen && !storyCutscene.active); i++) { input.tick(CONFIG.step); Game.update(CONFIG.step); if (storyCutscene.id === id && storyCutscene.active) seen = true; }
    Game.moveInput = real; Game.render(1, CONFIG.step); return seen;
  }, [id, G.from]);
  const frame = async (page, name) => { if (!shots) return; await page.screenshot({ path: path.join(out, `glitch-${tag}-${name}.jpg`), type: 'jpeg', quality: 82 }); };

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
      const ground = zones.map(z => GROUNDS[z]).find(Boolean), groundY = ground ? await page.evaluate(r => Game.level.rooms.find(q => q.id === r).y || 0, ground.room) : 0;
      const fs_ = ground ? [] : await fightsOf(page);
      const way = ground ? ground.way.map(([x, z]) => [x, z, groundY]) : fs_.length ? fs_.map(([, x, z, y]) => [x, z, y]) : await page.evaluate(() => __levelWay().map(([x, z, y]) => [x, z, y ?? world.floorY(x, z, 40)])), helm = await page.evaluate(() => Game.level.story && Game.level.story.helm ? Game.level.story.helm.at : null);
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

  // (pass 364) The roam: each --zone's ground walked for real, leg by leg, by the world's own collision.
  if (want('roam')) for (const id of zones.filter(z => GROUNDS[z])) {
    const G = GROUNDS[id], { ctx, page } = await open({ width: 1280, height: 720 }, false);
    await entrance(page, id, G);
    // the ground walked alone: its foes stood aside, still and off it (killed, the story would end and the helm open its chart)
    await page.evaluate(([id, g]) => { const z = Game.zones.find(q => q.id === id);
      z.actors.forEach((a, i) => { a.offstage = true; a.x = a.px = 120 + 2 * i; a.z = a.pz = -36; a.y = a.py = world.floorY(a.x, a.z, 4); a.vx = a.vz = 0; });
      __sweep.collect(); __sweep.ground(g.room, g.gap); window.__roam = { mv: { x: 0, z: 0, has: false } };
      Game.moveInput = () => window.__roam.mv; }, [id, G]);
    const ro = { legs: 0, steps: 0, fell: 0, off: 0, air: 0, sunk: 0, post: 0, rail: 0, stuck: 0, inside: 0, close: 0, short: [], finds: [] };
    for (const [x, z, edge] of G.way) {
      ro.legs++;
      const r = await page.evaluate(([x, z, edge, near]) => { const p = Game.player, bad = [], cams = []; let i = 0; window.__roam.lx = window.__roam.lz = null;
        for (; i < 60 * 10; i++) {
          const dx = x - p.x, dz = z - p.z, d = Math.hypot(dx, dz);
          if (d < 0.35) break;
          window.__roam.mv = { x: dx / d, z: dz / d, has: true };
          input.tick(CONFIG.step); Game.update(CONFIG.step);
          if (storyCutscene.active || storyChart.open || storyResult.open) return { held: true, at: [p.x, p.y, p.z] };   // the world held: say so, never hide it
          const t = (window.__swT = (window.__swT || 0) + CONFIG.step);
          const f = __sweep.check(p, 'player', !edge && (p.state === PS.WALK || p.state === PS.IDLE), t);
          if (f.length) bad.push({ at: [+p.x.toFixed(2), +p.y.toFixed(2), +p.z.toFixed(2)], f });
          if (i % 15 === 0) { Game.render(1, CONFIG.step); const c = __sweep.probe(near); if (c.inside || c.close) cams.push(c); }
          if (i % 60 === 0) { if (edge && i && Math.hypot(p.x - (window.__roam.lx ?? 1e9), p.z - (window.__roam.lz ?? 1e9)) < 0.05) break; window.__roam.lx = p.x; window.__roam.lz = p.z; }   // at a rail: a second without moving on is enough
        }
        window.__roam.mv = { x: 0, z: 0, has: false };
        return { steps: i, bad, cams, left: +Math.hypot(x - p.x, z - p.z).toFixed(2), at: [+p.x.toFixed(2), +p.y.toFixed(2), +p.z.toFixed(2)] };
      }, [x, z, !!edge, NEAR]);
      if (r.held) throw new Error(`roam: the world held (a cutscene, the result or the chart) on the way to (${x}, ${z}) at ${r.at}`);
      ro.steps += r.steps;
      for (const b of r.bad) for (const f of b.f) { const k = f.split(':')[0]; ro[k]++; if (ro.finds.filter(q => q.k === k && q.to[0] === x && q.to[1] === z).length < 2) ro.finds.push({ k, to: [x, z], at: b.at, f }); }   // two of each kind a leg
      for (const c of r.cams) { ro[c.inside ? 'inside' : 'close']++; if (ro.finds.filter(q => q.k === 'cam' && q.to[0] === x && q.to[1] === z).length < 2) ro.finds.push({ k: 'cam', to: [x, z], ...c }); }
      if (!edge && r.left > 0.35) ro.short.push({ to: [x, z], at: r.at, left: r.left });
      if ((r.bad.length || r.cams.length || flags.includes('--leg-frames')) && shots) { await page.evaluate(() => Game.render(1, CONFIG.step)); await frame(page, `roam-${id.slice(3)}-${String(ro.legs).padStart(2, '0')}`); }
      console.log(`  roam leg ${ro.legs} to (${x}, ${z})${edge ? ' at a rail' : ''}: ${r.steps} steps, ended at ${r.at} (${r.left} m short); ${r.bad.length} bad steps, ${r.cams.length} bad looks`);
    }
    result.roam = ro;
    console.log(`roam ${id}: ${ro.legs} legs, ${ro.steps} steps; fell ${ro.fell}, off ${ro.off}, air ${ro.air}, sunk ${ro.sunk}, post ${ro.post}, rail ${ro.rail}, stuck ${ro.stuck}; camera inside ${ro.inside}, close ${ro.close}; ${ro.short.length} inner legs not reached`);
    for (const f of [...ro.finds, ...ro.short]) console.log('  ' + JSON.stringify(f));
    await ctx.close();
  }

  if (want('fights')) {
    const { ctx, page } = await open({ width: 1280, height: 720 }, false);
    await page.evaluate(() => {
      const brain = bot.create({ ...BOT_PROFILES[0] });
      window.__sw = { brain };
      Game.moveInput = () => { const p = Game.player; if (p.ctl !== brain.hands) p.ctl = brain.hands;
        const foes = Game.enemies.filter(e => e.alive() && !e.figure && e.zone === window.__swZone);
        const mv = brain.think(CONFIG.step, p, foes, [], projectiles.live(), null).mv; window.__sw.mv = mv; return mv; };
    });
    result.fights = [];
    for (const [id, x, z, y, yaw, secs] of await fightsOf(page)) {
      const G = GROUNDS[id];
      await page.evaluate(([id, x, z, y, yaw]) => { window.__swZone = id; const p = Game.player;
        p.hp = p.maxHp; p.x = p.px = x; p.z = p.pz = z; p.y = p.py = world.floorY(x, z, y + 1); p.yaw = p.pyaw = yaw; p.vx = p.vz = 0;
        Game.cam.yaw = yaw; Game.updateCamera(0, true); }, [id, x, z, y, yaw]);
      if (G) {   // (pass 364) walked into from its way in, so its entrance plays first; then the fight from where it leaves him
        const seen = await entrance(page, id, G);
        console.log(`fight ${id}: walked in from ${G.from}; its entrance ${seen ? 'played' : 'did not play'}`);
        await page.evaluate(g => { __sweep.collect(); __sweep.ground(g.room, g.gap); }, G);
      }
      const gr = { steps: 0, fell: 0, off: 0, air: 0, sunk: 0, post: 0, rail: 0, stuck: 0, inside: 0, close: 0, finds: [] };   // (pass 364) on the zone's ground
      let worst = null, press = null, frames = 0, over = 0, contact = 0; const by = {};
      const foes = { frames: 0, close: 0, inside: 0, min: null, minFig: null, sum: 0 };   // (pass 347) foe against foe
      for (let t = 0; t < secs * 60; t += 10) {
        const r = await page.evaluate(([id, ground, near]) => { const out = [], fo = [], bad = [];
          for (let i = 0; i < 10; i++) { input.tick(CONFIG.step); Game.update(CONFIG.step); Game.player.hp = Math.max(Game.player.hp, Game.player.maxHp * 0.5);
            Game.render(1, CONFIG.step); out.push(__sweep.gap()); fo.push(__sweep.foes(id));
            if (ground) { const t = (window.__swT = (window.__swT || 0) + CONFIG.step), p = Game.player, mv = window.__sw.mv;
              const l = [['player', p, !!(mv && mv.has) && (p.state === PS.WALK || p.state === PS.IDLE)]];   // pushing a move while free to (no blow, roll or stagger)
              for (const e of Game.enemies) if (e.alive() && !e.figure && e.zone === id) l.push([e.def.id, e, e.state === 'chase']);
              for (const [who, e, push] of l) { const f = __sweep.check(e, who, push, t); if (f.length) bad.push({ who, at: [+e.x.toFixed(2), +e.y.toFixed(2), +e.z.toFixed(2)], st: e.state || '', f }); } } }
          const cam = ground ? __sweep.probe(near) : null;
          const z = Game.zones.find(q => q.id === id); return { gaps: out, fo, bad, cam, won: z.gate.open || z.actors.every(a => !a.alive()) }; }, [id, !!G, NEAR]);
        if (G) { gr.steps += 10;
          for (const b of r.bad) for (const f of b.f) { const k = f.split(':')[0]; gr[k]++; if (gr.finds.filter(q => q.k === k).length < 6) gr.finds.push({ k, t: +(t / 60).toFixed(1), who: b.who, at: b.at, st: b.st, f }); }
          if (r.bad.length && !gr.shot) { gr.shot = 1; await frame(page, `fight-${id.slice(3)}-ground`); }
          if (r.cam.inside) gr.inside++; else if (r.cam.close) gr.close++;
          if ((r.cam.inside || r.cam.close) && gr.finds.filter(q => q.k === 'cam').length < 6) { gr.finds.push({ k: 'cam', t: +(t / 60).toFixed(1), ...r.cam }); if (!gr.camShot) { gr.camShot = 1; await frame(page, `fight-${id.slice(3)}-camera`); } } }
        for (const f of r.fo) { if (!f) continue; foes.frames++; foes.sum += f.d;
          if (f.edge < FOE_CLOSE) foes.close++; if (f.fig !== null && f.fig < OVERLAP) foes.inside++;
          if (!foes.min || f.edge < foes.min.edge) foes.min = f; if (f.fig !== null && (!foes.minFig || f.fig < foes.minFig.fig)) foes.minFig = f; }
        let newWorst = false;
        for (const g of r.gaps) { if (!g) continue; frames++; if (g.sim < 0.02) contact++;
          if (g.gap < OVERLAP && g.sim < CONTACT) { over++; const k = g.foe + ' ' + g.state; by[k] = (by[k] || 0) + 1; }
          if (!worst || g.gap < worst.gap) worst = g;
          if (g.sim < CONTACT && (!press || g.gap < press.gap)) { press = g; newWorst = true; } }
        // the deepest the two pressed together so far (within the last 10 steps): the frame to look at
        if (newWorst) await frame(page, `fight-${id.replace(/^[^-]+-/, '')}`);
        if (r.won) break;
      }
      const foeLine = foes.frames ? { frames: foes.frames, mean: +(foes.sum / foes.frames).toFixed(2), close: foes.close, inside: foes.inside, min: foes.min, minFig: foes.minFig } : null;
      const line = { id, frames, contact, overlap: over, worst, press, by, foes: foeLine, ...(G ? { ground: gr } : {}) };
      result.fights.push(line);
      if (G) { const won = await page.evaluate(id => Game.zones.find(q => q.id === id).actors.every(a => !a.alive()), id);
        console.log(`fight ${id} on its ground: ${gr.steps} steps (${won ? 'won' : 'not won'}); fell ${gr.fell}, off ${gr.off}, air ${gr.air}, sunk ${gr.sunk}, post ${gr.post}, rail ${gr.rail}, stuck ${gr.stuck}; camera inside ${gr.inside}, close ${gr.close} (of ${gr.steps / 10} looks)`);
        for (const f of gr.finds) console.log('  ' + JSON.stringify(f)); }
      console.log(`fight ${id}: ${frames} frames near a foe, ${contact} in contact, ${over} pressed into each other (in contact, the figures' gap under ${OVERLAP} m); worst ${JSON.stringify(worst)}`);
      if (over) console.log(`  by foe and state (foe/player): ${Object.entries(by).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} x${v}`).join(', ')}`);
      if (foeLine) console.log(`  foes: ${foeLine.frames} frames with two awake, closest pair mean ${foeLine.mean} m; ${foeLine.close} with bodies under ${FOE_CLOSE} m apart, ${foeLine.inside} with figures inside each other; nearest ${JSON.stringify(foeLine.min)}; deepest figures ${JSON.stringify(foeLine.minFig)}`);
    }
    // (pass 393) each kind's figure past its kept body, worst by state (m; above 0.35 with the player's own lean it shows as pressed in)
    result.reach = await page.evaluate(() => __sweep.reach || {});
    console.log('figure past body (m), by foe and state: ' + Object.entries(result.reach).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${v}`).join(', '));
    await ctx.close();
  }
  await browser.close(); app.server.close();
  fs.writeFileSync(json, JSON.stringify(result, null, 1));
  const tot = { inside: (result.desktop?.inside || 0) + (result.phone?.inside || 0), close: (result.desktop?.close || 0) + (result.phone?.close || 0),
    zfight: result.zfight ? result.zfight.pairs.length : 0, overlap: (result.fights || []).reduce((s, f) => s + f.overlap, 0),
    foeInside: (result.fights || []).reduce((s, f) => s + (f.foes ? f.foes.inside : 0), 0) };
  // (pass 364) a zone's ground, its fights' steps and the roam's together; the camera's looks there join inside / close
  for (const k of ['fell', 'off', 'air', 'sunk', 'post', 'rail', 'stuck', 'inside', 'close'])
    tot[k] = (tot[k] || 0) + (result.fights || []).reduce((s, f) => s + (f.ground ? f.ground[k] : 0), 0) + (result.roam ? result.roam[k] : 0);
  const over = Object.keys(BARS).filter(k => tot[k] > BARS[k]);
  console.log(`totals ${JSON.stringify(tot)}; ${errors.length ? 'page errors: ' + errors.join(' | ') : 'console clean'}`);
  console.log(over.length || errors.length ? `FAIL: over the bar: ${over.join(', ')}` : 'ok: every count at its bar');
  process.exit(over.length || errors.length ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
