// Moved from js/arena-kit-view.js by tools/migrate/to-modules.mjs.
import * as THREE from 'three';
import { clamp } from './helpers.js';
import { CONFIG } from './config.js';
import { world } from './world.js';
import { arenaKit } from './arena-kit.js';
import { camera, scene } from './scene.js';
import { VIS, reducedMotion } from './visuals.js';
import { propModel } from './props-world.js';
import { audio } from './audio.js';
import { Game } from './game.js';
import { late } from './late.js';
// ============================================================================
// The arena kit, drawn (PLAN S3; the rules: js/arena-kit.js). Drawing only: it reads world.kit and never changes it.
// ============================================================================
// Shifts: a floor about to burn chars over its `warn` s, its embers' glow pulsing in (under 3 Hz, steady under
// reducedMotion) and the first flames catching here and there, then burns for good: blackened ground with glowing
// cracks under a field of licking flames (pass 237: a reader saw the old flat yellow and orange quads as placeholders,
// not fire). Its edge is ragged, never the rule's rectangle drawn as a box; flames between the camera and a boss thin
// as the Captain's fires do (CONFIG.arenaKit.view.burn, VIS.groundFire.veil). Walls closing in rise out of the floor at the arena's
// edge through their warning, then slide in with world.minX / maxX / halfZ; each slab has an ink shell (cel outline).
// Built once per world (a new fight or level), nothing allocated per frame. The warning and the change each play a
// sound once (the trap's: the same language as a trap's warning and spring).
// Pass 211: props are barrels (the 'barrel' prop's look by id since pass 222, js/props-world.js), pads cyan discs in an ink ring, spike plates dark red
// that pulse warning yellow before their spikes rise, belts dark strips with yellow stripes running with the flow, ropes
// a pale line between two posts with a cyan disc at the end you step on. Each at its floor's `y` (pass 217, a level of rooms).
const arenaKitView = (() => {
  const V = () => CONFIG.arenaKit.view;
  let built = null, parts = [], views = [];   // the world drawn, its meshes, and each shift's
  const flat = new THREE.PlaneGeometry(1, 1); flat.rotateX(-Math.PI / 2);
  const cube = new THREE.BoxGeometry(1, 1, 1); cube.translate(0, 0.5, 0);
  const disc = new THREE.CircleGeometry(1, 28); disc.rotateX(-Math.PI / 2);
  const cone = new THREE.ConeGeometry(1, 1, 6); cone.translate(0, 0.5, 0);
  let extras = null;   // pass 211's mechanics, drawn
  const mat = (color, extra) => new THREE.MeshBasicMaterial({ color, fog: true, ...extra });
  let mats = null;
  function materials() {
    if (mats) return mats;
    const c = V();
    mats = { ink: mat(c.ink, { polygonOffset: true, polygonOffsetFactor: -2 }),
             warn: mat(c.warn, { transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3 }),
             fire: mat(c.fire, { polygonOffset: true, polygonOffsetFactor: -3 }),
             wall: new THREE.MeshLambertMaterial({ color: c.wall }), shell: mat(c.ink, { side: THREE.BackSide }),
             prop: new THREE.MeshLambertMaterial({ color: c.prop }), band: mat(c.band), pad: mat(c.pad, { polygonOffset: true, polygonOffsetFactor: -3 }),
             plate: mat(c.plate, { polygonOffset: true, polygonOffsetFactor: -3 }), spike: new THREE.MeshLambertMaterial({ color: c.spike }),
             belt: mat(c.belt, { polygonOffset: true, polygonOffsetFactor: -3 }), stripe: mat(c.stripe, { polygonOffset: true, polygonOffsetFactor: -4 }),
             rope: mat(c.rope), post: new THREE.MeshLambertMaterial({ color: c.post }) };
    return mats;
  }
  function clear() {
    for (const m of parts) scene.remove(m);
    if (flames) flames.dispose();
    for (const g of geos) g.dispose(); geos.length = 0;
    for (const m of floorMats) m.dispose(); floorMats.length = 0;
    parts = []; views = []; built = null; extras = null; flames = null;
  }
  const add = (geo, material, order = 1) => { const m = new THREE.Mesh(geo, material); m.renderOrder = order; m.visible = false; m.frustumCulled = false; scene.add(m); parts.push(m); return m; };
  // One world's meshes: per shift, each floor's ink frame and fill; for a shift that closes the walls, four slabs.
  function build(w) {
    clear(); built = w;
    const M = materials();
    buildExtras(w, M);
    views = w.kit.shifts.map((s, i) => ({
      floors: w.kit.hazards[i].map((h, j) => burnFloor(h, i * 7 + j, M)),
      walls: s.bounds ? [0, 1, 2, 3].map(() => ({ slab: add(cube, M.wall), shell: add(cube, M.shell) })) : null,
      heard: 0,   // 1: the warning sounded, 2: the change too
      // where its sounds play: its first burning floor's middle (a level of rooms is far from the origin), else the arena's
      at: w.kit.hazards[i].length ? w.kit.hazards[i].map(h => [(h.rect[0] + h.rect[1]) / 2, (h.rect[2] + h.rect[3]) / 2])[0] : [0, 0],
    }));
    // every burning floor's flames in one InstancedMesh, built with the world (nothing allocated per frame)
    const n = views.reduce((a, v) => a + v.floors.reduce((b, f) => b + f.flames.length, 0), 0);
    if (n) {
      flames = new THREE.InstancedMesh(tongueGeo, burnMats().flame, n);
      flames.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      flames.setColorAt(0, new THREE.Color()); flames.instanceColor.setUsage(THREE.DynamicDrawUsage);
      flames.frustumCulled = false; flames.renderOrder = 3; flames.count = 0; scene.add(flames); parts.push(flames);
    }
  }
  // A burning floor: the char (a ragged soot field a little past the rule's edge), the glow of its cracks (additive),
  // and its flames' places, scattered by a seeded jitter so no two floors look alike and none stands in rows.
  let burnTex = null, flames = null; const geos = [], floorMats = [];
  const rng = seed => () => { seed = (seed * 16807 + 11) % 2147483647; return seed / 2147483647; };
  function canvasTex(size, draw) { const c = document.createElement('canvas'); c.width = c.height = size; draw(c.getContext('2d'), size); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; }
  function textures() {
    if (burnTex) return burnTex;
    const r = rng(237), S = 256;
    burnTex = {
      char: canvasTex(S, (g, n) => {   // soot blots, dense in the middle and broken up toward a ragged edge
        for (let i = 0; i < 420; i++) {
          const a = r() * 6.283, d = Math.sqrt(r()) * 0.47, x = n / 2 + Math.cos(a) * d * n, y = n / 2 + Math.sin(a) * d * n;
          const rad = n * (0.04 + 0.08 * r()) * (1.2 - d), al = 0.35 + 0.5 * (1 - d * 2) * r();
          const grd = g.createRadialGradient(x, y, 0, x, y, rad);
          grd.addColorStop(0, `rgba(255,255,255,${Math.max(0.05, al)})`); grd.addColorStop(1, 'rgba(255,255,255,0)');
          g.fillStyle = grd; g.fillRect(x - rad, y - rad, rad * 2, rad * 2);
        }
      }),
      cracks: canvasTex(S, (g, n) => {   // glowing seams: jagged lines that wander and fork, softened by a blur, over a faint heat
        g.fillStyle = 'rgba(255,255,255,0.07)'; g.fillRect(0, 0, n, n);
        g.lineCap = 'round'; g.strokeStyle = '#fff'; g.shadowColor = '#fff'; g.shadowBlur = 6;
        for (let i = 0; i < 20; i++) {
          let x = n * r(), y = n * r(), a = r() * 6.283;
          g.lineWidth = 1 + 2.5 * r(); g.beginPath(); g.moveTo(x, y);
          for (let k = 0, m = 4 + (r() * 6 | 0); k < m; k++) { a += (r() - 0.5) * 1.6; x += Math.cos(a) * n * 0.05; y += Math.sin(a) * n * 0.05; g.lineTo(x, y); }
          g.stroke();
        }
      }),
      tongue: canvasTex(64, (g) => {   // a flame: a tongue with a sharp tip, white at its root, fading up (as js/ground-fire.js)
        g.canvas.height = 128;
        const grd = g.createRadialGradient(32, 108, 1, 32, 96, 40);
        grd.addColorStop(0, 'rgba(255,255,255,1)'); grd.addColorStop(0.45, 'rgba(255,255,255,0.65)'); grd.addColorStop(1, 'rgba(255,255,255,0.25)');
        g.fillStyle = grd; g.beginPath(); g.moveTo(34, 0); g.bezierCurveTo(40, 40, 60, 80, 47, 112); g.quadraticCurveTo(32, 128, 17, 112);
        g.bezierCurveTo(5, 84, 26, 50, 34, 0); g.fill();
        g.globalCompositeOperation = 'destination-in';
        const up = g.createLinearGradient(0, 0, 0, 128); up.addColorStop(0, 'rgba(255,255,255,0)'); up.addColorStop(0.5, 'rgba(255,255,255,0.85)'); up.addColorStop(1, 'rgba(255,255,255,1)');
        g.fillStyle = up; g.fillRect(0, 0, 64, 128);
      }),
    };
    burnTex.cracks.wrapS = burnTex.cracks.wrapT = THREE.RepeatWrapping; burnTex.cracks.channel = 1;   // tiled by the metre (uv1)
    // the char's blots on black: the cracks' alpha (uv, the whole floor), so the glow ends where the soot does, ragged
    burnTex.mask = canvasTex(S, (g, n) => { g.fillStyle = '#000'; g.fillRect(0, 0, n, n); g.drawImage(burnTex.char.image, 0, 0); });
    burnTex.mask.colorSpace = THREE.NoColorSpace;   // a mask: read as drawn, not decoded as a colour
    return burnTex;
  }
  let bmats = null;
  function burnMats() {
    if (bmats) return bmats;
    const T = textures(), B = V().burn;
    bmats = { char: mat(B.char, { map: T.char, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }),
              cracks: mat(B.ember, { map: T.cracks, alphaMap: T.mask, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, polygonOffset: true, polygonOffsetFactor: -3 }),
              flame: new THREE.MeshBasicMaterial({ color: 0xffffff, map: T.tongue, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false }) };
    return bmats;
  }
  const tongueGeo = new THREE.PlaneGeometry(1, 1); tongueGeo.translate(0, 0.5, 0);   // stands on its root
  function burnFloor(h, seed, M) {
    const B = V().burn, [x0, x1, z0, z1] = h.rect, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, sx = x1 - x0, sz = z1 - z0, Bm = burnMats();
    // its own char and glow materials (the textures shared): each floor darkens and glows with its own shift's clock
    const charM = Bm.char.clone(), crackM = Bm.cracks.clone(); floorMats.push(charM, crackM);
    const char = add(flat, charM, 1), cracks = add(flat, crackM, 2), r = rng(seed * 7919 + 1);
    char.position.set(cx, h.y + 0.015, cz); char.scale.set(sx + B.spill * 2, 1, sz + B.spill * 2); char.rotation.y = seed % 2 ? Math.PI : 0;   // the soot field turned end for end on every other floor
    const wx = sx + B.spill * 2, wz = sz + B.spill * 2;
    cracks.position.set(cx, h.y + 0.025, cz); cracks.scale.set(wx, 1, wz); cracks.rotation.y = char.rotation.y;
    const geo = flat.clone(), uv = geo.attributes.uv, uv1 = uv.clone();   // its cracks tile every `crackTile` m, never stretched
    for (let i = 0; i < uv1.count; i++) uv1.setXY(i, uv.getX(i) * wx / B.crackTile + seed * 0.37, uv.getY(i) * wz / B.crackTile);
    geo.setAttribute('uv1', uv1); cracks.geometry = geo; geos.push(geo);
    // flames in clumps, as a fire takes hold: a tall one at each heart, shorter ones leaning round it; the edge ragged
    const list = [], clumps = Math.min(B.maxFlames / B.clump, Math.max(2, Math.round(sx * sz * B.density / B.clump)));
    for (let i = 0; i < clumps; i++) {
      const hx = x0 + (r() * 1.1 - 0.05) * sx, hz = z0 + (r() * 1.1 - 0.05) * sz, big = 0.7 + 0.6 * r(), caught = r();
      for (let j = 0; j < B.clump; j++) {
        const a = r() * 6.283, d = j ? B.clumpR * (0.35 + 0.65 * r()) * big : 0;
        list.push({ x: hx + Math.cos(a) * d, z: hz + Math.sin(a) * d, y: h.y, size: big * (j ? 0.45 + 0.4 * r() : 1), wide: 0.8 + 0.4 * r(),
          catch: Math.min(0.999, caught + j * 0.04), phase: r() * 6.283, rate: 6 + 6 * r(), hot: j ? r() * 0.6 : 0.9 });
      }
    }
    return { char, cracks, flames: list };
  }
  function sound(id, x, z) { try { if (typeof audio !== 'undefined') audio.play(id, { pos: { x, y: 0.5, z }, vel: 1 }); } catch (e) { /* drawing never breaks the game */ } }
  function placeWall(wall, x, z, sx, sz, h) {
    wall.slab.position.set(x, 0, z); wall.slab.scale.set(sx, h, sz);
    wall.shell.position.set(x, -0.02, z); wall.shell.scale.set(sx + 0.12, h + 0.08, sz + 0.12);
    wall.slab.visible = wall.shell.visible = h > 0.01;
  }
  // Props, pads, spike plates, belts, ropes: built once per world.
  function buildExtras(w, M) {
    const k = w.kit, R = CONFIG.arenaKit.props.r, I = 0.06;
    const props = k.props.map(() => {   // each prop the 'barrel' prop by id (js/props-world.js): a new barrel model shows here too
      const body = propModel('barrel'); body.visible = false; scene.add(body); parts.push(body);
      return { body };
    });
    k.pads.forEach(p => {
      const r = CONFIG.arenaKit.pads.r, ink = add(disc, M.ink), fill = add(disc, M.pad, 2);
      const y = p.y ?? 0;
      ink.position.set(p.at[0], y + 0.015, p.at[1]); ink.scale.setScalar(r); fill.position.set(p.at[0], y + 0.025, p.at[1]); fill.scale.setScalar(r - 0.15);
      ink.visible = fill.visible = true;
    });
    const traps = k.spikes.map(t => {
      const [x0, x1, z0, z1] = t.rect, ink = add(flat, M.ink), plate = add(flat, M.plate, 2), spikes = [], y = t.y ?? 0;
      ink.position.set((x0 + x1) / 2, y + 0.015, (z0 + z1) / 2); ink.scale.set(x1 - x0, 1, z1 - z0);
      plate.position.set((x0 + x1) / 2, y + 0.025, (z0 + z1) / 2); plate.scale.set(x1 - x0 - 0.3, 1, z1 - z0 - 0.3);
      ink.visible = plate.visible = true;
      for (let x = x0 + 0.6; x < x1 - 0.3; x += 1.1) for (let z = z0 + 0.6; z < z1 - 0.3; z += 1.1) {
        const c = add(cone, M.spike); c.position.set(x, y, z); c.scale.set(0.28, 1, 0.28); spikes.push(c);
      }
      return { t, plate, spikes };
    });
    const belts = k.belts.map(t => {
      const [x0, x1, z0, z1] = t.rect, ink = add(flat, M.ink), fill = add(flat, M.belt, 2), along = Math.abs(t.flow[0]) >= Math.abs(t.flow[1]), y = t.y ?? 0;
      ink.position.set((x0 + x1) / 2, y + 0.015, (z0 + z1) / 2); ink.scale.set(x1 - x0, 1, z1 - z0);
      fill.position.set((x0 + x1) / 2, y + 0.025, (z0 + z1) / 2); fill.scale.set(x1 - x0 - 0.3, 1, z1 - z0 - 0.3);
      ink.visible = fill.visible = true;
      const len = along ? x1 - x0 : z1 - z0, gap = CONFIG.arenaKit.view.beltStripes, stripes = [];
      for (let i = 0; i < Math.floor(len / gap); i++) {
        const m = add(flat, M.stripe, 3); m.scale.set(along ? 0.35 : x1 - x0 - 0.6, 1, along ? z1 - z0 - 0.6 : 0.35); m.visible = true; stripes.push(m);
      }
      return { t, along, len, gap, stripes, y };
    });
    k.ropes.forEach(r => {
      const dx = r.to[0] - r.from[0], dz = r.to[1] - r.from[1], len = Math.hypot(dx, dz), yaw = Math.atan2(dx, dz), y = r.y ?? 0;
      for (const [x, z] of [r.from, r.to]) {
        const post = add(cube, M.post), shell = add(cube, M.shell);
        post.position.set(x, y, z); post.scale.set(0.35, r.height + 0.3, 0.35); shell.position.set(x, y - 0.02, z); shell.scale.set(0.45, r.height + 0.38, 0.45);
        post.visible = shell.visible = true;
      }
      const line = add(cube, M.rope); line.position.set(r.from[0] + dx / 2, y + r.height - 0.06, r.from[1] + dz / 2);
      line.rotation.y = yaw; line.scale.set(0.12, 0.12, len); line.visible = true;
      const ink = add(disc, M.ink), fill = add(disc, M.pad, 2), rr = CONFIG.arenaKit.ropes.r;
      ink.position.set(r.from[0], y + 0.015, r.from[1]); ink.scale.setScalar(rr); fill.position.set(r.from[0], y + 0.025, r.from[1]); fill.scale.setScalar(rr - 0.15);
      ink.visible = fill.visible = true;
    });
    extras = { props, traps, belts, R, I };
  }
  function renderExtras(k, M) {
    const X = extras, R = X.R;
    for (let i = 0; i < X.props.length; i++) {
      const p = k.props[i], v = X.props[i], on = !(p.gone > 0), roll = Math.hypot(p.vx, p.vz) > 0.1;
      v.body.visible = on; v.body.position.set(p.x, p.y, p.z); v.body.scale.setScalar(R / CONFIG.arenaKit.props.lookR);
      v.body.rotation.y = roll ? Math.atan2(p.vx, p.vz) : 0;
    }
    for (const v of X.traps) {
      const ph = arenaKit.trapPhase(k, v.t), up = ph === 1;
      v.plate.material = ph !== null && ph < 1 ? M.warn : M.plate;
      for (const c of v.spikes) { c.visible = up; c.scale.y = 0.9; }
      if (ph !== null && ph < 1 && v.heard !== 1) { v.heard = 1; sound('trapWarning', v.t.rect[0], v.t.rect[2]); }
      if (up && v.heard !== 2) { v.heard = 2; sound('trapSprung', v.t.rect[0], v.t.rect[2]); }
      if (ph === null) v.heard = 0;
    }
    for (const v of X.belts) {
      const t = v.t, [x0, x1, z0, z1] = t.rect, speed = v.along ? t.flow[0] : t.flow[1], span = v.stripes.length * v.gap;
      const shift = ((k.time * speed) % span + span) % span;
      for (let i = 0; i < v.stripes.length; i++) {
        const m = v.stripes[i], d = (i * v.gap + shift) % span + (v.len - span) / 2 + v.gap / 2;
        if (v.along) m.position.set(x0 + d, v.y + 0.035, (z0 + z1) / 2); else m.position.set((x0 + x1) / 2, v.y + 0.035, z0 + d);
      }
    }
  }
  function render() {
    const w = world, k = w && w.kit;
    if (!k) { if (built) clear(); return; }
    if (built !== w) build(w);
    renderExtras(k, materials());
    const M = materials(), calm = typeof reducedMotion === 'function' && reducedMotion(), t = performance.now() / 1000;
    const pulse = calm ? 0.55 : 0.35 + 0.35 * (0.5 + 0.5 * Math.sin(t * Math.PI * 2 * V().pulse));
    M.warn.opacity = pulse;
    const B = V().burn, G = VIS.groundFire, fire = burnCol.fire.set(G.fire), hot = burnCol.hot.set(G.hot);
    // the boss on screen, for the veil: flames between the camera and him thin (VISION: an effect never covers him)
    let boss = null; for (const e of Game.enemies) if (e.isBoss() && e.alive()) { boss = e; break; }
    const cx = camera.position.x, cz = camera.position.z, bx = boss ? boss.x - cx : 0, bz = boss ? boss.z - cz : 0, bd = Math.hypot(bx, bz) || 1;
    const ux = bx / bd, uz = bz / bd, br = boss ? (boss.def.radius || 0.6) * (boss.def.scale || 1) * G.veil.body : 0;
    let fi = 0;
    for (let i = 0; i < views.length; i++) {
      const view = views[i], on = i < k.on.length ? k.on[i] : null, live = on === 1;
      if (on === null) view.heard = 0;   // the fight started over (arenaKit.reset): its sounds play again
      const p = on === null ? 0 : live ? 1 : on + 1;   // how far it has caught: 0..1 through the warning
      // the char darkens in through the warning; the cracks glow from its first moment, pulsing (under 3 Hz), and smoulder
      // once burning (three judges, pass 237: a faint warning passed for a cloud's shadow on the deck)
      const charA = B.charA * Math.min(1, 0.35 + p);
      const glow = live ? B.glow * (calm ? 1 : 0.85 + 0.15 * Math.sin(t * 2.1)) : B.glow * (0.55 + 0.45 * p) * (calm ? 0.9 : 0.6 + pulse / 1.75);
      for (const f of view.floors) {
        f.char.visible = f.cracks.visible = on !== null;
        f.char.material.opacity = charA; f.cracks.material.opacity = glow;
        if (on === null || !flames) continue;
        for (const q of f.flames) {
          if (q.catch > (live ? 1 : p * B.warnCatch)) continue;   // through the warning the first few catch
          const grow = live ? 1 : B.warnH * clamp((p * B.warnCatch - q.catch) * 4, 0, 1);
          const lick = calm ? 1 : 0.78 + 0.22 * Math.sin(t * q.rate + q.phase);
          const ox = q.x - cx, oz = q.z - cz, along = ox * ux + oz * uz;
          const off = boss && along > 0.3 && along < bd + br ? Math.abs(ox * uz - oz * ux) * bd / along - br - B.flameW * q.size * 0.5 : 1e3;
          const veil = off >= G.veil.soft ? 1 : G.veil.seeThrough + (1 - G.veil.seeThrough) * clamp(off / G.veil.soft, 0, 1);
          dummy.position.set(q.x, q.y, q.z); dummy.rotation.set(0, Math.atan2(cx - q.x, cz - q.z), 0);
          dummy.scale.set(B.flameW * q.size * q.wide, Math.max(0.001, B.flameH * q.size * grow * lick), 1);
          dummy.updateMatrix(); flames.setMatrixAt(fi, dummy.matrix);
          flames.setColorAt(fi, burnCol.c.copy(fire).lerp(hot, q.hot * 0.5).multiplyScalar(B.bright * veil * (live ? 1 : 0.8))); fi++;
        }
      }
      if (live && view.heard === 0) view.heard = 2;   // changed with no warning seen (its zone already won): no sound
      if (on !== null && view.heard < 1) { view.heard = 1; sound('trapWarning', view.at[0], view.at[1]); }
      if (live && view.heard < 2) { view.heard = 2; sound('trapSprung', view.at[0], view.at[1]); }
      if (!view.walls) continue;
      // the slabs stand at the walls' current place; they rise through the warning
      const T = V().wallT, H = V().wallH, h = on === null ? 0 : live ? H : H * (on + 1), x0 = w.minX, x1 = w.maxX, hz = w.halfZ, span = x1 - x0 + 2 * T;
      placeWall(view.walls[0], x0 - T / 2, 0, T, 2 * hz + 2 * T, h);
      placeWall(view.walls[1], x1 + T / 2, 0, T, 2 * hz + 2 * T, h);
      placeWall(view.walls[2], (x0 + x1) / 2, -hz - T / 2, span, T, h);
      placeWall(view.walls[3], (x0 + x1) / 2, hz + T / 2, span, T, h);
    }
    if (flames) { flames.count = fi; flames.visible = fi > 0; if (fi) { flames.instanceMatrix.needsUpdate = true; flames.instanceColor.needsUpdate = true; } }
  }
  const dummy = new THREE.Object3D(), burnCol = { fire: new THREE.Color(), hot: new THREE.Color(), c: new THREE.Color() };
  Game.renderHooks.push(render);
  return { render, clear, get flames() { return flames; } };   // flames: the burning floors' InstancedMesh (tests)
})();

late.register({ get arenaKitView() { return arenaKitView; } });
export { arenaKitView };
