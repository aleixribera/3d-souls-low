'use strict';
// The camera walk (pass 278, Aleix's notes 14 and 15: "Camera around corners gets cut and blocks visibility", "Downward
// stairs glitch the camera"): the player walks a Story level for real (the game's own movement and camera, stepped by
// hand at 60 Hz, the left stick held toward the next point of a path the tool plans on a 0.5 m grid of the level's
// walkable floor), through every fight's ground, round its corners and doorways, and down and up every stair. Each step:
//   hidden  something drawn stands on the line from the camera to the player's chest (a wall, a corner, a stair's side)
//   cut     drawn geometry within NEAR m of the camera across the view (its near plane cuts a wall open)
//   jump    the camera's own motion changes its speed by more than JUMP m in one step (a snap, not a glide),
//           or its view turns JUMP_DEG further in one step than in the step before
//   stair   the same, counted apart while the player is on a stair (the drop the camera takes going down)
// Frames of the first step of each run of finds (the worst first) go to docs/scorecard/now/camwalk-<level>-<n>-<kind>.jpg;
// --at=<step>,<step> takes frames at those steps instead (the walk is the same every run: the path does not depend on
// the camera), so a before and an after frame of one spot can be set side by side (--tag=before names them).
// Exit 1 when a count is over its bar (BARS). Output .scratch/camera-walk-<level>.json.
// Fights (--fight=<zone>, Aleix: "The camera must keep showing the player and enemies clearly, even when tight"): every
// fight of the level is skipped but that one, the test bot plays the player's hands for --secs (default 25), and each step
// the player and every foe fighting him within CONFIG.camera.group.range must read clearly:
//   off     a foe's body more than half outside the frame; small: its drawn height under SMALL of the screen's;
//   veiled  a foe's head and chest both behind something drawn; the player: his chest (`hidden`, as on the walk)
//   turn    the foe whose turn it is (js/crowd.js turnHolder) is not clearly on screen as its blow starts (ACTIVE)
// Clips (--clip=<name> [--from=<step> --to=<step>]): the steps recorded at the game camera, 30 fps, to
// docs/scorecard/now/camera-<name>[-<tag>].mp4 (a fight records all of it). --lock: a foe walks the path 3.5 m ahead
// of the player (its own fighting held), locked on, so a corner is turned in lock-on.
// Usage: node tools/browser-lock.cjs run <pass> -- node tools/camera-walk.cjs [--level=<any Story level id>] [--phone]
//   [--no-shots] [--at=1200,3400] [--tag=before] [--cfg=camera.group.tight.fov=0] [--fight=cv-elite --secs=25] [--clip=stairs --from=900 --to=1500] [--lock]
require('../tests/low-priority.cjs');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('../tests/browser.cjs');
const { createServer } = require('../server/index.cjs');

const flags = require('./level-way.cjs').args(process.argv.slice(2), ['level', 'at', 'tag', 'fight', 'secs', 'clip', 'from', 'to', 'trace', 'cfg']);
const flag = n => (flags.find(f => f.startsWith(`--${n}=`)) || '').slice(n.length + 3);
const level = flag('level') || 'corvel', phone = flags.includes('--phone'), shots = !flags.includes('--no-shots');
const at = flag('at') ? flag('at').split(',').map(Number) : null, tag = flag('tag'), fight = flag('fight'), secs = +flag('secs') || 25;
const clip = flag('clip'), from0 = +flag('from') || 0, to0 = +flag('to') || Infinity, lockOn = flags.includes('--lock');
const root = path.join(__dirname, '..'), out = path.join(root, 'docs', 'scorecard', 'now');
const NEAR = 0.3, JUMP = 0.06, JUMP_DEG = 1.2, MAX_SHOTS = 12, SMALL = 0.07;
// The most a walk may show (steps): a wall between the camera and the player, the near plane cutting one, a snap.
const BARS = { hidden: 0, cut: 0, jump: 0, stair: 0, off: 0, small: 0, veiled: 0, turn: 0 };
// The way, in order: points the player walks to (x, z), each reached by the planned path: the level's own `walk`, else its
// start, each fight's way in and post, its helm (tools/level-way.cjs). A fight (--fight) starts at its way in: the zone's
// `approach`, else 12 m from its first foe toward the way out of the fight before, facing him.
const levelWay = require('./level-way.cjs');

function install() {
  const W = window.__cw = {};
  const visible = o => { for (let v = o; v; v = v.parent) if (!v.visible) return false; return true; };
  const matOf = o => Array.isArray(o.material) ? o.material[0] : o.material;
  const solid = o => { const m = matOf(o); return m && !(m.transparent && m.opacity < 0.5) && m.depthWrite !== false && m.colorWrite !== false; };
  W.name = o => { let n = o.name; for (let v = o.parent; !n && v; v = v.parent) n = v.name;
    if (n) return n; if (!o.geometry.boundingBox) o.geometry.computeBoundingBox(); const b = o.geometry.boundingBox.clone().applyMatrix4(o.matrixWorld), sz = b.getSize(new THREE.Vector3());
    const m = matOf(o); return `mesh[${b.min.toArray().map(v => v.toFixed(0))}+${sz.toArray().map(v => v.toFixed(0))}${m && m.color ? ' #' + m.color.getHexString() : ''}]`; };
  W.collect = () => { const l = []; stage.group.updateMatrixWorld(true);
    stage.group.traverse(o => { if (o.isMesh && !o.isSprite && visible(o) && solid(o) && o.geometry && o.geometry.attributes.position) l.push(o); });
    W.meshes = l; W.mats = [...new Set(l.flatMap(o => [].concat(o.material)))]; return l.length; };
  // The path: A* over 0.5 m cells of walkable floor (a body of the player's radius plus a hand fits, a step within reach).
  const G = 0.5;
  W.plan = (from, to) => {
    const p = Game.player, r = p.radius + 0.15, key = (i, j, y) => `${i},${j},${Math.round(y * 2)}`;
    const fits = (x, z, y) => { const q = { x, z, px: x, pz: z, y, py: y, radius: r, height: p.height, grounded: true }; clampToWorld(q); return Math.hypot(q.x - x, q.z - z) < 0.02; };
    const y0 = world.floorY(from[0], from[1], from[2] + 1);
    // the goal: the nearest cell a body fits on, within 3 m of the point asked for
    let goal = null;
    for (let rr = 0; rr <= 6 && !goal; rr++) for (let di = -rr; di <= rr && !goal; di++) for (let dj = -rr; dj <= rr && !goal; dj++) {
      if (Math.max(Math.abs(di), Math.abs(dj)) !== rr) continue;
      const i = Math.round(to[0] / G) + di, j = Math.round(to[1] / G) + dj, y = world.floorY(i * G, j * G, to[2] != null ? to[2] + 1 : Math.max(40, from[2] + 14));   // the point's floor y when the way gives one (pass 369: Mosshorn's rim at 48), else up to a stair above the last point (pass 370)
      if (y > -1e6 && y > world.killY + 0.3 && fits(i * G, j * G, y)) goal = [i, j];
    }
    if (!goal) return null;
    const start = { i: Math.round(from[0] / G), j: Math.round(from[1] / G), y: y0, g: 0, prev: null };
    const h = n => Math.hypot(n.i - goal[0], n.j - goal[1]) * G, seen = new Map([[key(start.i, start.j, y0), start]]);
    // a binary heap on g + h
    const heap = [], f = n => n.g + h(n);
    const push = n => { n.f = f(n); heap.push(n); let i = heap.length - 1; while (i) { const up = (i - 1) >> 1; if (heap[up].f <= heap[i].f) break; [heap[up], heap[i]] = [heap[i], heap[up]]; i = up; } };
    const pop = () => { const top = heap[0], last = heap.pop(); if (heap.length) { heap[0] = last; let i = 0;
      for (;;) { const a = 2 * i + 1, b = a + 1; let m = i; if (a < heap.length && heap[a].f < heap[m].f) m = a; if (b < heap.length && heap[b].f < heap[m].f) m = b; if (m === i) break; [heap[m], heap[i]] = [heap[i], heap[m]]; i = m; } } return top; };
    push(start);
    let best = null, n = 0;
    while (heap.length && n++ < 600000) {
      const c = pop();
      if (c.closed) continue; c.closed = true;
      if (c.i === goal[0] && c.j === goal[1]) { best = c; break; }
      for (let di = -1; di <= 1; di++) for (let dj = -1; dj <= 1; dj++) {
        if (!di && !dj) continue;
        const i = c.i + di, j = c.j + dj, x = i * G, z = j * G, y = world.groundAt(x, z, c.y + 0.6);
        if (!(y > -1e6) || y < world.killY + 0.3 || Math.abs(y - c.y) > 0.6) continue;
        const k = key(i, j, y), old = seen.get(k), g = c.g + Math.hypot(di, dj) * G;
        if (old && (old.closed || old.g <= g)) continue;
        if (!old && !fits(x, z, y)) { seen.set(k, { closed: true }); continue; }
        const nn = { i, j, y, g, prev: c }; seen.set(k, nn); push(nn);
      }
    }
    if (!best) return null;
    const pts = []; for (let c = best; c; c = c.prev) pts.push([c.i * G, c.j * G, c.y]);
    return pts.reverse();
  };
  const rc = new THREE.Raycaster(), v = new THREE.Vector3(), d = new THREE.Vector3(), chest = new THREE.Vector3(), fwd = new THREE.Vector3();
  // The nearest hit on a probe `far` m long, as rc.intersectObjects(W.meshes)[0] (pass 390; the walk took 12 min on
  // Corvel, most of it here): three walks every triangle of each mesh whose box the ray's line crosses, for each of a
  // step's ten probes, and the level's merged meshes hold most of its triangles. Here only meshes whose world box the
  // probe's segment crosses are tried, and a big one's triangles come from a grid of GRID m cells over the segment's box,
  // each tested two-sided (the walk draws every material DoubleSide) at its world distance within [0, far], as three
  // does. A triangle the segment cannot reach is never the nearest hit, so the answer is the same.
  // Each box and grid is retaken when its mesh's matrix changes (checked every step: W.refresh); an instanced or skinned
  // mesh, whose triangles its geometry does not place, is always handed to three.
  W.casts = 0; W.checked = 0; W.differ = [];
  const cand = [], box = new THREE.Box3(), GRID = 2, BIG = 1000, hitP = new THREE.Vector3();
  let stamp = new Uint32Array(0), mark = 0;
  // A mesh's triangles in world space (9 numbers each) and, per cell key, the triangles crossing that cell's box.
  const grid = o => {
    const g = o.geometry, pos = g.attributes.position, idx = g.index, n = idx ? idx.count : pos.count, m = o.matrixWorld;
    const r0 = Math.max(0, g.drawRange.start), r1 = Math.min(n, g.drawRange.start + g.drawRange.count);   // as three's Mesh.raycast reads them
    const ranges = Array.isArray(o.material) ? g.groups.filter(q => o.material[q.materialIndex]).map(q => [Math.max(q.start, r0), Math.min(q.start + q.count, r1)]) : [[r0, r1]];
    let count = 0; for (const [a, b] of ranges) count += Math.max(0, Math.floor((b - a) / 3));
    const T = new Float64Array(count * 9), cells = new Map(), p = new THREE.Vector3();
    let t = 0;
    for (const [a, b] of ranges) for (let k = a; k + 2 < b; k += 3, t++) {
      let x0 = Infinity, y0 = Infinity, z0 = Infinity, x1 = -Infinity, y1 = -Infinity, z1 = -Infinity;
      for (let c = 0; c < 3; c++) {
        p.fromBufferAttribute(pos, idx ? idx.getX(k + c) : k + c).applyMatrix4(m);
        T[t * 9 + c * 3] = p.x; T[t * 9 + c * 3 + 1] = p.y; T[t * 9 + c * 3 + 2] = p.z;
        x0 = Math.min(x0, p.x); y0 = Math.min(y0, p.y); z0 = Math.min(z0, p.z); x1 = Math.max(x1, p.x); y1 = Math.max(y1, p.y); z1 = Math.max(z1, p.z);
      }
      for (let i = Math.floor(x0 / GRID); i <= Math.floor(x1 / GRID); i++) for (let j = Math.floor(y0 / GRID); j <= Math.floor(y1 / GRID); j++) for (let l = Math.floor(z0 / GRID); l <= Math.floor(z1 / GRID); l++) {
        const key = (i * 4096 + j) * 4096 + l, list = cells.get(key); if (list) list.push(t); else cells.set(key, [t]);
      }
    }
    if (stamp.length < count) stamp = new Uint32Array(count);
    return { T, cells };
  };
  // The nearest two-sided hit of the segment on a gridded mesh, or null: Moller-Trumbore on each triangle once.
  const gridCast = (G, o, dir, far) => {
    const ox = o.x, oy = o.y, oz = o.z, dx = dir.x, dy = dir.y, dz = dir.z, ex = ox + dx * far, ey = oy + dy * far, ez = oz + dz * far, T = G.T;
    let best = Infinity; mark++; if (mark === 0xffffffff) { stamp.fill(0); mark = 1; }
    for (let i = Math.floor(Math.min(ox, ex) / GRID); i <= Math.floor(Math.max(ox, ex) / GRID); i++)
      for (let j = Math.floor(Math.min(oy, ey) / GRID); j <= Math.floor(Math.max(oy, ey) / GRID); j++)
        for (let l = Math.floor(Math.min(oz, ez) / GRID); l <= Math.floor(Math.max(oz, ez) / GRID); l++) {
          const list = G.cells.get((i * 4096 + j) * 4096 + l); if (!list) continue;
          for (const t of list) {
            if (stamp[t] === mark) continue; stamp[t] = mark;
            const b = t * 9, ax = T[b], ay = T[b + 1], az = T[b + 2];
            const e1x = T[b + 3] - ax, e1y = T[b + 4] - ay, e1z = T[b + 5] - az, e2x = T[b + 6] - ax, e2y = T[b + 7] - ay, e2z = T[b + 8] - az;
            const px = dy * e2z - dz * e2y, py = dz * e2x - dx * e2z, pz = dx * e2y - dy * e2x, det = e1x * px + e1y * py + e1z * pz;
            if (det === 0) continue;
            const inv = 1 / det, sx = ox - ax, sy = oy - ay, sz = oz - az, u = (sx * px + sy * py + sz * pz) * inv;
            if (u < 0 || u > 1) continue;
            const qx = sy * e1z - sz * e1y, qy = sz * e1x - sx * e1z, qz = sx * e1y - sy * e1x, w = (dx * qx + dy * qy + dz * qz) * inv;
            if (w < 0 || u + w > 1) continue;
            const d = (e2x * qx + e2y * qy + e2z * qz) * inv;
            if (d >= 0 && d <= far && d < best) best = d;
          }
        }
    return best < Infinity ? best : null;
  };
  W.refresh = () => {
    const L = W.meshes, n = L.length;
    if (!W.bx || W.bx.length !== n * 6) { W.bx = new Float64Array(n * 6); W.mx = new Float64Array(n * 12).fill(NaN); }
    for (let i = 0; i < n; i++) {
      const o = L[i], e = o.matrixWorld.elements, k = i * 12;
      let same = true; for (let j = 0; j < 12; j++) { const v = e[j < 3 ? j : j < 6 ? j + 1 : j < 9 ? j + 2 : j + 3]; if (W.mx[k + j] !== v) { same = false; W.mx[k + j] = v; } }
      if (same) continue;
      o.__cwGrid = null;
      if (o.isInstancedMesh || o.isSkinnedMesh) { W.bx.set([-Infinity, -Infinity, -Infinity, Infinity, Infinity, Infinity], i * 6); continue; }
      if ((o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count) > BIG * 3) o.__cwGrid = grid(o);
      if (!o.geometry.boundingBox) o.geometry.computeBoundingBox();
      box.copy(o.geometry.boundingBox).applyMatrix4(o.matrixWorld);
      W.bx.set([box.min.x - 1e-4, box.min.y - 1e-4, box.min.z - 1e-4, box.max.x + 1e-4, box.max.y + 1e-4, box.max.z + 1e-4], i * 6);
    }
  };
  W.cast = (o, dir, far) => {
    const L = W.meshes, B = W.bx, ox = o.x, oy = o.y, oz = o.z, ix = 1 / dir.x, iy = 1 / dir.y, iz = 1 / dir.z;
    cand.length = 0;
    for (let i = 0, b = 0; i < L.length; i++, b += 6) {
      let t0 = 0, t1 = far, a, c;
      a = (B[b] - ox) * ix; c = (B[b + 3] - ox) * ix; if (a > c) { const s = a; a = c; c = s; } if (a > t0) t0 = a; if (c < t1) t1 = c; if (t0 > t1) continue;
      a = (B[b + 1] - oy) * iy; c = (B[b + 4] - oy) * iy; if (a > c) { const s = a; a = c; c = s; } if (a > t0) t0 = a; if (c < t1) t1 = c; if (t0 > t1) continue;
      a = (B[b + 2] - oz) * iz; c = (B[b + 5] - oz) * iz; if (a > c) { const s = a; a = c; c = s; } if (a > t0) t0 = a; if (c < t1) t1 = c; if (t0 > t1) continue;
      cand.push(L[i]);
    }
    let hit;
    for (const m of cand) if (m.__cwGrid) {
      const t = gridCast(m.__cwGrid, o, dir, far);
      if (t !== null && (!hit || t < hit.distance)) hit = { distance: t, point: hitP.copy(dir).multiplyScalar(t).add(o).clone(), object: m };
    }
    const rest = cand.filter(m => !m.__cwGrid);
    if (rest.length) { rc.set(o, dir); rc.near = 0; rc.far = far; const h = rc.intersectObjects(rest, false)[0]; if (h && (!hit || h.distance < hit.distance)) hit = h; }
    // Kept honest: one probe in 50 is also cast by three on every mesh, and any difference fails the walk.
    if (++W.casts % 50 === 0) {
      rc.set(o, dir); rc.near = 0; rc.far = far; const ref = rc.intersectObjects(W.meshes, false)[0]; W.checked++;
      if (!!ref !== !!hit || (ref && Math.abs(ref.distance - hit.distance) > 1e-3)) W.differ.push(`${ref ? W.name(ref.object) + '@' + ref.distance.toFixed(3) : 'none'} vs ${hit ? W.name(hit.object) + '@' + hit.distance.toFixed(3) : 'none'}`);
    }
    return hit;
  };
  // How a body reads at the camera: `off` more than half its box outside the frame, `small` its drawn height under
  // SMALL_ of the screen's, `veiled` its head and chest both behind level geometry.
  const pt = new THREE.Vector3();
  W.reads = b => {
    const h = b.height || 1.8, r = b.bodyRadius ?? b.radius ?? 0.4, right = new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld, 0);
    let x0 = 9, x1 = -9, y0 = 9, y1 = -9;
    for (const [k, s] of [[0, -1], [0, 1], [1, -1], [1, 1]]) {
      pt.set(b.x, b.y + h * k, b.z).addScaledVector(right, r * s).project(camera);
      if (pt.z > 1) { x0 = Math.min(x0, -9); x1 = Math.max(x1, 9); continue; }   // behind the camera
      x0 = Math.min(x0, pt.x); x1 = Math.max(x1, pt.x); y0 = Math.min(y0, pt.y); y1 = Math.max(y1, pt.y);
    }
    const inX = Math.max(0, Math.min(1, x1) - Math.max(-1, x0)), inY = Math.max(0, Math.min(1, y1) - Math.max(-1, y0));
    const area = Math.max(1e-6, (x1 - x0) * (y1 - y0)), out = {};
    if (inX * inY < area * 0.5) out.off = true;
    else if ((y1 - y0) / 2 < SMALL_) out.small = true;
    let blocked = 0;
    for (const k of [0.65, 0.92]) {
      pt.set(b.x, b.y + h * k, b.z); d.copy(pt).sub(camera.position); const L = d.length(); d.normalize();
      if (W.cast(camera.position, d, Math.max(0, L - (b === Game.player ? 0.45 : r + 0.1)))) blocked++;
    }
    if (blocked === 2) out.veiled = true;
    return out;
  };
  // One step of the walk: the stick toward the path's point `look` m ahead, the game stepped, the camera probed.
  W.walk = (steps, stopOnFind, at) => {
    const p = Game.player, c = Game.cam, out = [], w = W.state;
    W.mats.forEach(m => { m.__side = m.side; m.side = THREE.DoubleSide; });
    for (let s = 0; s < steps && (w.fight ? w.step < w.end : w.k < w.path.length); s++) {
      if (!w.fight) {
        // the point ~1.6 m ahead along the path: the stick toward it
        while (w.k < w.path.length - 1 && Math.hypot(w.path[w.k][0] - p.x, w.path[w.k][1] - p.z) < 1.6) w.k++;
        const tgt = w.path[w.k], dx = tgt[0] - p.x, dz = tgt[1] - p.z, l = Math.hypot(dx, dz);
        if (w.k === w.path.length - 1 && l < 0.4) { w.k++; break; }
        w.mv = { x: dx / l, z: dz / l, has: true };
        if (w.follower) {   // the locked foe: on the path 3.5 m ahead, a metre to its side, facing the player
          const e = w.follower; let j = w.k, run = 0;
          while (j < w.path.length - 1 && run < 3.5) { run += Math.hypot(w.path[j + 1][0] - w.path[j][0], w.path[j + 1][1] - w.path[j][1]); j++; }
          const q = w.path[j], q0 = w.path[Math.max(0, j - 1)], ax = q[0] - q0[0], az = q[1] - q0[1], al = Math.hypot(ax, az) || 1;
          const tx = q[0] - az / al, tz = q[1] + ax / al, k = 0.12;
          e.savePrev(); e.x += (tx - e.x) * k; e.z += (tz - e.z) * k; e.y = world.floorY(e.x, e.z, q[2] + 1); e.yaw = Math.atan2(p.x - e.x, p.z - e.z);
          if (Game.lock !== e) Game.setLock(e);
        }
      } else if (Game.player.hp < Game.player.maxHp * 0.5) Game.player.hp = Game.player.maxHp;
      if (storyResult.open) storyResult.close();   // the level's result (every fight won): closed, the walk goes on
      if (w.fight) input.tick(CONFIG.step);
      const holder = w.fight ? crowd.turnHolder(Game.enemies) : null, was = holder ? holder.state : null;
      Game.update(CONFIG.step); w.step++;
      // a story shot (a cutscene) takes the camera: cut it short; the camera snaps back behind the player as in play
      if (storyCutscene.active) { storyCutscene.stop(); w.o = w.v = w.ang = undefined; w.cuts++; continue; }
      // (pass 397) the level's result opening this step held the world (js/story-run.js: a frozen step, the walk's own
      // fights skipped): closed, and not read as the camera stopping dead (Hook Rock's "jump" x2 at the cell door)
      if (storyResult.open) { storyResult.close(); w.o = w.v = w.ang = undefined; continue; }
      if (w.fight) { /* the bot moves him */ } else if (Math.hypot(p.x - w.lx, p.z - w.lz) > 0.5) { w.lx = p.x; w.lz = p.z; w.still = 0; }
      else if (++w.still > 120) { const q = w.path[Math.min(w.k + 2, w.path.length - 1)]; p.x = p.px = q[0]; p.z = p.pz = q[1]; p.y = p.py = q[2]; w.still = 0; w.stuck++; w.o = w.v = w.ang = undefined; console.log('stuck at', w.step, p.x.toFixed(1), p.z.toFixed(1)); }
      // the camera as drawn (alpha 1)
      camera.position.copy(c.pos); camera.lookAt(c.look); camera.updateMatrixWorld();
      const ox = c.pos.x, oy = c.pos.y, oz = c.pos.z;   // the camera's own path (a player's step up a stair's mouth is his, not the camera's)
      camera.getWorldDirection(fwd);
      const r = { s: w.step, at: [+p.x.toFixed(1), +p.y.toFixed(1), +p.z.toFixed(1)] };
      if (w.o) {
        const vx = ox - w.o[0], vy = oy - w.o[1], vz = oz - w.o[2];
        if (w.v) { const a = Math.hypot(vx - w.v[0], vy - w.v[1], vz - w.v[2]); r.jerk = +a.toFixed(3); }
        w.v = [vx, vy, vz];
        const ang = Math.acos(Math.min(1, fwd.dot(w.f))) * 180 / Math.PI;
        if (w.ang !== undefined) r.turn = +Math.abs(ang - w.ang).toFixed(2);
        w.ang = ang;
      }
      w.o = [ox, oy, oz]; w.f = (w.f || new THREE.Vector3()).copy(fwd);
      chest.set(p.x, p.y + 1.2, p.z); d.copy(chest).sub(camera.position); const L = d.length(); d.normalize();
      W.refresh();
      const hh = W.cast(camera.position, d, Math.max(0, L - 0.45));
      if (hh) r.hidden = W.name(hh.object) + '@' + hh.distance.toFixed(2) + ' hit ' + hh.point.toArray().map(v => v.toFixed(1)).join(',');   // where it hit, to find a merged mesh's part
      for (const sx of [-1, 0, 1]) for (const sy of [-1, 0, 1]) {
        v.set(sx, sy, 0.5).unproject(camera).sub(camera.position).normalize();
        const q = W.cast(camera.position, v, NEAR_);
        if (q) { r.cut = W.name(q.object) + '@' + q.distance.toFixed(2); break; }
      }
      r.onStair = !!(world.regions && world.regions.some(g => g.kind === 'ramp' && inRegion(g, p.x, p.z)));
      // what shortens the boom now: the nearest solid on the full boom behind the camera's yaw
      { const K = CONFIG.camera, dist = c.zoom * (c.fit || 1), head = (c.ref ?? p.y) + K.lookHeight, ox = -Math.sin(c.yaw) * dist, oz = -Math.cos(c.yaw) * dist, oy = dist * CONFIG.zoom.heightRatio;
        let best = 1, by = null;
        for (const q of world.solids) if (!q.low) { const f = segBox3(p.x, head, p.z, ox, oy, oz, q, q.kind === 'prop' ? K.propMargin : K.wallMargin); if (f < best) { best = f; by = q.kind + ':' + (q.id || q.src || ''); } }
        for (const q of world.slabs) { const f = segBox3(p.x, head, p.z, ox, oy, oz, q, K.wallMargin); if (f < best) { best = f; by = 'slab:' + (q.kind || '') + ':' + (q.region || ''); } }
        r.boom = +best.toFixed(2); if (by) r.by = by; r.dist = +Math.hypot(ox, oz).toFixed(2);
        // the street's width here: free space left and right of the walk at chest height (10 m each way at most)
        const mx = p.vx || Math.sin(p.yaw), mz = p.vz || Math.cos(p.yaw), ml = Math.hypot(mx, mz) || 1, lx = -mz / ml * 10, lz = mx / ml * 10;
        r.width = +((Game.boomFit(p.x, p.y + 1.2, p.z, lx, 0, lz, 0) + Game.boomFit(p.x, p.y + 1.2, p.z, -lx, 0, -lz, 0)) * 10).toFixed(1); }
      const jump = (r.jerk || 0) > JUMP_ || (r.turn || 0) > JUMP_DEG_;
      // the foes fighting him (a fight, or the locked follower): each must read
      const G = CONFIG.camera.group;
      for (const e of Game.enemies) {
        if (!(e === w.follower || (w.fight && e.fightingPlayer() && !e.figure && Math.hypot(e.x - p.x, e.z - p.z) <= G.range))) continue;
        const q = W.reads(e);
        for (const k of ['off', 'small', 'veiled']) if (q[k] && !r[k]) r[k] = e.def.id;
      }
      if (holder && holder.alive() && was !== ES.ACTIVE && holder.state === ES.ACTIVE) {   // its blow starts: on screen, clear
        const q = W.reads(holder); if (q.off || q.veiled) r.turn_ = holder.def.id + (q.off ? ' off' : ' veiled');
      }
      r.kind = r.hidden ? 'hidden' : r.cut ? 'cut' : r.turn_ ? 'turn' : r.off ? 'off' : r.veiled ? 'veiled' : r.small ? 'small' : jump ? (r.onStair ? 'stair' : 'jump') : null;
      if (W.trace && w.step >= W.trace[0] && w.step <= W.trace[1]) console.log('trace ' + JSON.stringify({ s: w.step, p: [p.x, p.y, p.z].map(v => +v.toFixed(2)), cam: c.pos.toArray().map(v => +v.toFixed(2)),
        near: world.solids.filter(q => !q.low && q.x1 > Math.min(p.x, c.pos.x) - 0.5 && q.x0 < Math.max(p.x, c.pos.x) + 0.5 && q.z1 > Math.min(p.z, c.pos.z) - 0.5 && q.z0 < Math.max(p.z, c.pos.z) + 0.5)
          .map(q => `${q.kind}:${q.prop ? q.prop.type || q.prop.kind || q.prop.id : q.id || ''} x${q.x0.toFixed(1)}..${q.x1.toFixed(1)} z${q.z0.toFixed(1)}..${q.z1.toFixed(1)} y${(q.y0 ?? 0).toFixed(1)}..${(q.y1 ?? 0).toFixed(1)}`),
        look: c.look.toArray().map(v => +v.toFixed(2)), yaw: +c.yaw.toFixed(3), boomS: +(c.boom ?? -1).toFixed(3), lift: +(c.lift ?? 0).toFixed(2), camY: +(c.camY ?? 0).toFixed(2), piv: c.pivot && c.pivot.toArray().map(v => +v.toFixed(2)), zoom: +c.zoom.toFixed(2), fit: +(c.fit || 0).toFixed(2), ref: +(c.ref || 0).toFixed(2), lock: !!Game.lock, tgt: Game.target() && Game.target().def.id, xk: finisher.active ? 1 : 0, state: p.state, mh: Game.mouseHold }));
      out.push(r);
      if ((stopOnFind && r.kind && r.kind !== w.lastKind) || (at && at.includes(w.step)) || (w.rec && w.step >= w.rec[0] && w.step <= w.rec[1] && w.step % 2 === 0)) { w.lastKind = r.kind; break; }
      w.lastKind = r.kind;
    }
    W.mats.forEach(m => { m.side = m.__side; });
    return { out, done: w.fight ? w.step >= w.end : w.k >= w.path.length };
  };
}

(async () => {
  fs.mkdirSync(out, { recursive: true }); fs.mkdirSync(path.join(root, '.scratch'), { recursive: true });
  if (!at && !clip) for (const f of fs.readdirSync(out)) if (f.startsWith(`camwalk-${fight || level}-`) && !f.includes('-before') && !f.includes('-after')) fs.rmSync(path.join(out, f));
  const app = createServer({ dev: true }); await new Promise(r => app.server.listen(0, '127.0.0.1', r));
  const url = `http://127.0.0.1:${app.server.address().port}/combat-arena-3d.html#dev`;
  const browser = await chromium.launch({ ...(process.platform === 'win32' ? { channel: 'msedge' } : {}), headless: true });
  const errors = [];
  const view = phone ? { width: 844, height: 390 } : { width: 1280, height: 720 };
  const ctx = await browser.newContext({ viewport: view, deviceScaleFactor: 1, hasTouch: phone, isMobile: phone });
  const page = await ctx.newPage();
  page.on('pageerror', e => errors.push(e.message.slice(0, 200)));
  page.on('console', m => { if (m.text().startsWith('stuck') || m.text().startsWith('trace')) console.log('  ' + m.text()); });
  await page.addInitScript(() => {
    localStorage.clear();
    localStorage.setItem('combat-arena-3d.settings', JSON.stringify({ graphics: 'normal', volume: 0, lessons: false }));
    localStorage.setItem('combatArena.showcase', JSON.stringify({ seen: '9.9.9', at: Date.now() }));
    localStorage.setItem('combatArena.sparring', JSON.stringify({ seen: true, done: true }));
  });
  await page.goto(url); await page.waitForFunction(() => window.__arenaReady, null, { timeout: 120000 });
  // (pass 429) --cfg=camera.group.tight.fov=0: a tuning try, or a before, without an edit
  if (flag('cfg')) await page.evaluate(list => { for (const kv of list.split(',')) { const [k, v] = kv.split('='), ks = k.split('.'); let o = CONFIG; for (const q of ks.slice(0, -1)) o = o[q]; o[ks[ks.length - 1]] = +v; } }, flag('cfg'));
  await page.evaluate(() => { if (typeof showcase !== 'undefined' && showcase.running) showcase.stop(); });
  await page.evaluate(id => storyRun.draft(id), level);
  await page.waitForFunction(id => Game.level && Game.level.id === id && Game.loading <= 0, level, { timeout: 90000 });
  await page.waitForTimeout(800);
  await page.addStyleTag({ content: '#storyCut,#lesson,.world-hint,#hud{display:none!important}' });
  const src = install.toString().replace(/NEAR_/g, NEAR).replace(/JUMP_DEG_/g, JUMP_DEG).replace(/JUMP_/g, JUMP).replace(/SMALL_/g, SMALL);
  await page.evaluate(`(${src})()`);
  await page.evaluate(([fight, lockOn]) => {
    if (storyCutscene.active) storyCutscene.stop(); Game.manualClock = true;
    // the run stops here: killing every foe below would otherwise start linear Story's way on (the sail or the fade) mid-walk
    if (typeof storyRun !== 'undefined') storyRun.stop();
    // every fight won but the one fought; with --lock one foe kept back to walk ahead
    const keep = lockOn ? Game.enemies.find(e => e.alive() && !e.isBoss() && e.height < 2.6) : null;
    for (const z of Game.zones) { if (z.id === fight) continue; for (const a of z.actors) if (a.alive() && a !== keep) { a.hp = 0; a.die(); } z.beaten = true; }
    for (let i = 0; i < 240; i++) Game.update(CONFIG.step);
    for (const g of world.gates) if (!fight) g.open = true;
    if (keep) { keep.step = function (dt) { this.stateTime += dt; }; keep.hp = keep.maxHp = 1e6; window.__keep = keep; }
    Game.player.hp = Game.player.maxHp = fight ? Game.player.maxHp * 4 : 1e6;
    if (fight) {
      const brain = bot.create({ ...BOT_PROFILES[0] });
      Game.moveInput = () => { const p = Game.player; if (p.ctl !== brain.hands) p.ctl = brain.hands;
        const foes = Game.enemies.filter(e => e.alive() && !e.figure && e.zone === fight);
        return brain.think(CONFIG.step, p, foes, [], projectiles.live(), null).mv; };
    } else Game.moveInput = () => (__cw.state && __cw.state.mv) || { x: 0, z: 0, has: false };
  }, [fight, lockOn]);
  const meshes = await page.evaluate(() => __cw.collect());
  if (flag('trace')) await page.evaluate(t => { __cw.trace = t; }, flag('trace').split(',').map(Number));
  let path_ = [];
  await levelWay.install(page);
  if (fight) {
    const z = (await page.evaluate(() => __levelFights())).find(q => q.id === fight);
    if (!z) throw new Error(`${level} has no fight "${fight}"`);
    const f = z.at.map(v => +v.toFixed(1));   // to a decimetre, as the old table was
    await page.evaluate(([f, end, rec]) => { const p = Game.player;
      p.x = p.px = f[0]; p.z = p.pz = f[1]; p.y = p.py = world.floorY(f[0], f[1], f[2] + 1); p.yaw = p.pyaw = f[3]; p.vx = p.vz = 0;
      Game.cam.yaw = f[3]; Game.updateCamera(0, true);
      __cw.state = { fight: true, end, rec, k: 0, step: 0, stuck: 0, cuts: 0 }; }, [f, secs * 60, clip ? [0, secs * 60] : null]);
    console.log(`${level} fight ${fight}: ${meshes} meshes, ${secs} s`);
  } else {
    // the path, leg by leg, from where the player stands
    const route = (await page.evaluate(() => __levelWay())).map(q => [q[0], q[1], q[2] ?? null]);   // (pass 369) its floor y kept, where given
    await page.evaluate(([x, z, y]) => { const p = Game.player; p.x = p.px = x; p.z = p.pz = z; p.y = p.py = world.floorY(x, z, y != null ? y + 1 : 30); p.vx = p.vz = 0; }, route[0]);
    let from = [route[0][0], route[0][1], await page.evaluate(() => Game.player.y)];
    for (let i = 1; i < route.length; i++) {
      const leg = await page.evaluate(([a, b]) => __cw.plan(a, b), [from, route[i]]);
      if (!leg) { console.log(`no path from ${from.map(v => v.toFixed(1))} to ${route[i]}`); continue; }
      path_.push(...leg.slice(path_.length ? 1 : 0)); from = leg[leg.length - 1];
    }
    const meters = path_.reduce((s, q, i) => i ? s + Math.hypot(q[0] - path_[i - 1][0], q[1] - path_[i - 1][1]) : 0, 0);
    console.log(`${level}: ${meshes} meshes; path ${path_.length} cells, ${meters.toFixed(0)} m`);
    await page.evaluate(([pts, rec]) => { const p = Game.player, q = pts[0];
      p.x = p.px = q[0]; p.z = p.pz = q[1]; p.y = p.py = q[2]; p.yaw = p.pyaw = Math.atan2(pts[3][0] - q[0], pts[3][1] - q[1]);
      Game.cam.yaw = p.yaw; Game.updateCamera(0, true);
      __cw.state = { path: pts, k: 0, step: 0, lx: p.x, lz: p.z, still: 0, stuck: 0, cuts: 0, rec, follower: window.__keep || null };
      if (window.__keep) { const e = window.__keep; e.x = e.px = q[0] + 3; e.z = e.pz = q[1]; e.y = e.py = q[2]; } }, [path_, clip ? [from0, to0] : null]);
  }
  const frames = clip ? fs.mkdtempSync(path.join(root, '.scratch', 'camclip-')) : null; let nf = 0;
  const finds = [], all = []; let shot = 0, done = false;
  while (!done) {
    const r = await page.evaluate(([at, stop]) => __cw.walk(600, stop, at), [at, !at && !clip && shots && shot < MAX_SHOTS]);
    done = r.done; all.push(...r.out);
    for (const f of r.out) if (f.kind) finds.push(f);
    const last = r.out[r.out.length - 1];
    if (!last) continue;
    if (clip) {
      if (last.s >= from0 && last.s <= to0 && last.s % 2 === 0) {
        await page.evaluate(() => Game.render(1, CONFIG.step));
        await page.screenshot({ path: path.join(frames, `f${String(nf++).padStart(5, '0')}.jpg`), type: 'jpeg', quality: 85 });
      }
      if (last.s >= to0) done = true;
      continue;
    }
    const want = at ? at.includes(last.s) : (last.kind && shots && shot < MAX_SHOTS && (finds.length < 2 || finds[finds.length - 2].s !== last.s - 1));
    if (want) {
      await page.evaluate(() => Game.render(1, CONFIG.step));
      const name = at ? `camwalk-${level}-${last.s}${tag ? '-' + tag : ''}.jpg` : `camwalk-${fight || level}-${String(++shot).padStart(2, '0')}-${last.kind}.jpg`;
      await page.screenshot({ path: path.join(out, name), type: 'jpeg', quality: 82 });
      console.log(`  frame ${name}: step ${last.s} at ${last.at} ${last.kind || ''} ${last.hidden || last.cut || last.turn_ || last.off || last.veiled || last.small || ''} jerk ${last.jerk} turn ${last.turn} boom ${last.boom} ${last.by || ''}`);
    }
  }
  if (clip) {
    const mp4 = path.join(out, `camera-${clip}${tag ? '-' + tag : ''}.mp4`);
    require('node:child_process').execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', '30', '-i', path.join(frames, 'f%05d.jpg'), '-an', '-c:v', 'libx264',
      '-pix_fmt', 'yuv420p', '-crf', '26', '-preset', 'slow', '-movflags', '+faststart', mp4]);
    fs.rmSync(frames, { recursive: true, force: true });
    console.log(`clip ${mp4}: ${nf} frames (${(nf / 30).toFixed(1)} s)`);
  }
  const { stuck, cuts } = await page.evaluate(() => __cw.state), cast = await page.evaluate(() => ({ n: __cw.casts, checked: __cw.checked, differ: __cw.differ }));
  if (cast.differ.length) errors.push(`the fast probe differed from three's on ${cast.differ.length} of ${cast.checked} checked: ${cast.differ.slice(0, 3).join('; ')}`);
  const count = k => finds.filter(f => f.kind === k).length, tot = Object.fromEntries(Object.keys(BARS).map(k => [k, count(k)]));
  const q = (k, p) => { const l = all.map(f => f[k] || 0).sort((a, b) => a - b); return l[Math.floor((l.length - 1) * p)]; };
  console.log(`walked ${all.length} steps (${(all.length / 60).toFixed(0)} s), ${all.filter(f => f.onStair).length} on stairs, stuck ${stuck}, cutscenes cut ${cuts}; ${cast.n} probes, ${cast.checked} checked against three's: ${cast.differ.length} differ`);
  console.log(`camera offset jerk m/step: p50 ${q('jerk', 0.5)} p99 ${q('jerk', 0.99)} max ${q('jerk', 1)}; view turn change deg/step: p50 ${q('turn', 0.5)} p99 ${q('turn', 0.99)} max ${q('turn', 1)}`);
  // runs of finds: where, how long, the worst
  const runs = []; for (const f of finds) { const r = runs[runs.length - 1]; if (r && r.kind === f.kind && f.s - r.last <= 3) { r.last = f.s; r.n++; } else runs.push({ kind: f.kind, s: f.s, last: f.s, n: 1, at: f.at, what: (f.hidden || f.cut || f.turn_ || f.off || f.veiled || f.small || `jerk ${f.jerk} turn ${f.turn}`) + ` boom ${f.boom} ${f.by || ''}` }); }
  for (const r of runs.sort((a, b) => b.n - a.n).slice(0, 25)) console.log(`  ${r.kind} x${r.n} from step ${r.s} at ${r.at}: ${r.what}`);
  // tight spots: runs of steps where the camera's boom fits under 60% (its best still close on the player's back)
  const tight = []; for (const f of all) { if (!(f.boom < 0.6)) continue; const t = tight[tight.length - 1];
    if (t && f.s - t.last <= 30) { t.last = f.s; t.n++; t.width = Math.min(t.width, f.width); t.boom = Math.min(t.boom, f.boom); } else tight.push({ s: f.s, last: f.s, n: 1, at: f.at, width: f.width, boom: f.boom, by: f.by }); }
  console.log(`tight spots (boom under 60% of its length; width = free space across the walk, 20 = open):`);
  for (const t of tight.filter(t => t.n >= 20)) console.log(`  steps ${t.s}-${t.last} at ${t.at}: ${(t.n / 60).toFixed(1)} s, width ${t.width} m, boom ${t.boom} (${t.by || ''})`);
  fs.writeFileSync(path.join(root, '.scratch', `camera-walk-${fight || level}${phone ? '-phone' : ''}.json`), JSON.stringify({ tot, runs, steps: all.length }, null, 1));
  await browser.close(); app.server.close();
  const over = Object.keys(BARS).filter(k => tot[k] > BARS[k]);
  console.log(`totals ${JSON.stringify(tot)}; ${errors.length ? 'page errors: ' + errors.join(' | ') : 'console clean'}`);
  console.log(over.length || errors.length ? `FAIL: over the bar: ${over.join(', ')}` : 'ok: every count at its bar');
  process.exit(over.length || errors.length ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
