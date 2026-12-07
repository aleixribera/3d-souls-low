// Moved from js/wind-view.js by tools/migrate/to-modules.mjs.
import * as THREE from 'three';
import { CONFIG } from './config.js';
import { camera, scene } from './scene.js';
import { wind } from './wind.js';
import { reducedMotion } from './visuals.js';
import { Game } from './game.js';
import { late } from './late.js';
// ============================================================================
// The wind, drawn (pass 432; js/wind.js, CONFIG.wind.view): drawing only
// ============================================================================
// A level's windmills (`wind.mills`: [[x, z, tall, yaw?]], standing on stilts out of the sea, their tower on a deck
// `tall` m over the water) turn their caps into the wind and spin their sails: idling in a calm, swinging round to the
// new wind and spinning up through a gust's tell, hard through the gust. Streaks of wind run downwind across the boards
// round the player, faint through the tell and bright in the gust. Pennants on every mill stream downwind. Built once per
// level; each frame moves what is built (no allocation). Its state is wind.view(), alone or from the server's events.
// (pass 445: the readers could not read the wind in a fight frame) so it reads mid-fight from the game camera too:
//   - flags on tall poles at every fight place's kerbs (`wind.flags`: [[x, z, y]]), hanging slack in a calm with the
//     last wind, lifting and whipping through the tell, streaming flat and hard downwind in the gust;
//   - the streaks never quite stop: a calm still shows the last wind faintly, the tell brighter, the gust brightest;
//   - bodies brace: the player and every foe on his feet lean into a gust; a loose foe is bent away with it;
//   - a loose foe (stunned, knocked, reeling: the one the wind can throw) gets chevrons on the ground running from him
//     downwind through the tell and the gust: where he will fly;
//   - a wind dial under the player's bars (the HUD's plate and gilt): the vane points where the wind blows, as seen from
//     the camera; its gilt ring fills as the next gust comes, the vane swings and turns amber through the tell, and
//     stands bright through the gust while the ring runs out.
const windView = (() => {
  const V = CONFIG.wind.view;
  let built = null, group = null, mills = [], flags = [], streaks = null, chevrons = null, mats = [], geos = [];
  const seeds = [];
  const mat = (color, o = {}) => { const m = new THREE.MeshStandardMaterial({ color, roughness: 0.85, ...o }); mats.push(m); return m; };
  const geo = g => { geos.push(g); return g; };
  function clear() {
    if (group) scene.remove(group);
    for (const m of mats) m.dispose(); for (const g of geos) g.dispose();
    mats = []; geos = []; mills = []; flags = []; streaks = null; chevrons = null; group = null; built = null;
    gauge(false);
  }
  // One windmill: four stilts out of the sea, a plank deck, a tapered white tower, a cap that turns, four lattice sails.
  function mill(L, [x, z, tall, yaw = 0], M) {
    const seaY = L.harbour && L.harbour.sea ? L.harbour.sea.y : -3, g = new THREE.Group(), base = seaY + tall;
    g.position.set(x, 0, z); group.add(g);
    const add = (gm, m, px, py, pz, parent = g) => { const o = new THREE.Mesh(gm, m); o.position.set(px, py, pz); parent.add(o); return o; };
    for (const [sx, sz] of [[-1.6, -1.6], [1.6, -1.6], [-1.6, 1.6], [1.6, 1.6]]) add(M.stilt, M.pile, sx, (seaY - 2 + base) / 2, sz).scale.y = (base - seaY + 2);
    add(M.deck, M.plank, 0, base, 0);
    const tower = add(M.tower, M.white, 0, base + 4.6, 0); tower.rotation.y = yaw;
    add(M.band, M.trim, 0, base + 0.3, 0);
    const cap = new THREE.Group(); cap.position.set(0, base + 9.2, 0); g.add(cap);
    add(M.cap, M.roof, 0, 0.6, 0, cap);
    const hub = new THREE.Group(); hub.position.set(0, 0.5, 1.9); cap.add(hub);
    add(M.hub, M.trim, 0, 0, 0, hub).rotation.x = Math.PI / 2;
    for (let i = 0; i < 4; i++) {
      const arm = new THREE.Group(); arm.rotation.z = i * Math.PI / 2; hub.add(arm);
      add(M.spar, M.trim, 0, 3.4, 0.05, arm);
      add(M.sail, M.canvas, 0.55, 3.9, 0.12, arm);
    }
    const pennant = add(M.pennant, M.flag, 0, base + 11.6, 0); pennant.geometry = M.pennant;
    add(M.pole, M.trim, 0, base + 10.9, 0);
    const S = wind.view(), yaw0 = (S ? S.dir : 0) + Math.PI;   // every mill faces the last wind, as real ones would
    mills.push({ cap, hub, pennant, yaw: yaw0 + (Math.random() - 0.5) * 0.3, spin: 0, wave: Math.random() * 6 });
  }
  // One flag: a tall pole on a place's kerb, a flag of `V.flag.segs` pieces chained so each waves behind the one before.
  function flag(L, [x, z, y], M, i) {
    const F = V.flag, g = new THREE.Group(); g.position.set(x, y, z); group.add(g);
    const pole = new THREE.Mesh(M.fpole, M.trim); pole.position.y = F.pole / 2; g.add(pole);
    const knob = new THREE.Mesh(M.knob, M.brass); knob.position.y = F.pole + 0.1; g.add(knob);
    const turn = new THREE.Group(); turn.position.y = F.pole - F.height / 2 - 0.05; g.add(turn);   // turns to the wind
    const droop = new THREE.Group(); turn.add(droop);   // hangs it down the pole in a calm, out flat in a gust
    const segs = []; let parent = droop;
    for (let k = 0; k < F.segs; k++) {
      const s = new THREE.Group(); s.position.x = k ? F.length / F.segs : 0; parent.add(s);
      s.add(new THREE.Mesh(k % 2 ? M.fseg2 : M.fseg, k % 2 ? M.flag2 : M.flag)); segs.push(s); parent = s;
    }
    const S = wind.view();
    flags.push({ turn, droop, segs, yaw: (S ? S.dir : 0) - Math.PI / 2, lift: 0, phase: i * 1.7 });
  }
  function build(L) {
    clear(); built = L; group = new THREE.Group(); scene.add(group);
    const M = {
      stilt: geo(new THREE.CylinderGeometry(0.22, 0.26, 1, 7)), deck: geo(new THREE.BoxGeometry(4.6, 0.35, 4.6)),
      tower: geo(new THREE.CylinderGeometry(1.25, 1.9, 9.2, 8)), band: geo(new THREE.CylinderGeometry(1.95, 1.95, 0.35, 8)),
      cap: geo(new THREE.ConeGeometry(1.75, 2.2, 8)), hub: geo(new THREE.CylinderGeometry(0.3, 0.3, 0.6, 8)),
      spar: geo(new THREE.BoxGeometry(0.16, 6.6, 0.16)), sail: geo(new THREE.BoxGeometry(1.0, 5.0, 0.06)),
      pole: geo(new THREE.CylinderGeometry(0.06, 0.06, 1.6, 5)), pennant: geo(new THREE.PlaneGeometry(1.8, 0.45).translate(0.9, 0, 0)),
      fpole: geo(new THREE.CylinderGeometry(0.07, 0.1, V.flag.pole, 6)), knob: geo(new THREE.SphereGeometry(0.16, 8, 6)),
      fseg: geo(new THREE.PlaneGeometry(V.flag.length / V.flag.segs, V.flag.height).translate(V.flag.length / V.flag.segs / 2, 0, 0)),
      fseg2: geo(new THREE.PlaneGeometry(V.flag.length / V.flag.segs, V.flag.height * 0.86).translate(V.flag.length / V.flag.segs / 2, -V.flag.height * 0.07, 0)),
      brass: mat(0xd8a840, { metalness: 0.3 }), flag2: mat(0xf4f0e6, { side: THREE.DoubleSide }),
      pile: mat(0x4a3424), plank: mat(0x7a6048), white: mat(0xeef2f4), trim: mat(0x2a3a4a), roof: mat(0xc8402a),
      canvas: mat(0xf6ecd4, { side: THREE.DoubleSide }), flag: mat(0xd83a2a, { side: THREE.DoubleSide }),
    };
    for (const m of L.wind.mills || []) mill(L, m, M);
    (L.wind.flags || []).forEach((f, i) => flag(L, f, M, i));
    // the streaks: tapered dashes on the air round the player (a flat lens and an upright one crossed, so each reads as
    // a streak from above and from the side, never as a line painted on the boards), moved downwind, wrapped round him
    const n = V.streaks, sm = new THREE.MeshBasicMaterial({ color: V.color, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide });
    mats.push(sm);
    const lens = new THREE.BufferGeometry(), w = V.width / 2;
    // (pass 445) a comet, not a lens: blunt and widest near its head downwind (+x), a long thin tail upwind, so a still
    // frame shows which way it blows
    lens.setAttribute('position', new THREE.Float32BufferAttribute([-0.5, 0, 0, 0.3, 0, w * 1.4, 0.5, 0, 0, 0.3, 0, -w * 1.4, -0.5, 0, 0, 0.3, w * 1.4, 0, 0.5, 0, 0, 0.3, -w * 1.4, 0], 3));
    lens.setIndex([0, 1, 2, 0, 2, 3, 4, 5, 6, 4, 6, 7]);
    streaks = new THREE.InstancedMesh(geo(lens), sm, n);
    streaks.frustumCulled = false; streaks.renderOrder = 3; group.add(streaks);
    // the chevrons: flat arrowheads on the floor from a loose foe downwind (where the gust will throw him)
    const C = V.chevron, cm = new THREE.MeshBasicMaterial({ color: C.color, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide });
    mats.push(cm);
    const ch = new THREE.BufferGeometry(), a = C.size, b = C.size * 0.45, th = C.size * 0.32;
    // a V pointing along +x: two bars meeting at the tip
    ch.setAttribute('position', new THREE.Float32BufferAttribute([a / 2, 0, 0, -a / 2, 0, -b - th, -a / 2 + th, 0, -b - th, a / 2 - th, 0, 0,
      a / 2, 0, 0, -a / 2, 0, b + th, -a / 2 + th, 0, b + th, a / 2 - th, 0, 0], 3));
    ch.setIndex([0, 1, 2, 0, 2, 3, 4, 6, 5, 4, 7, 6]);
    chevrons = new THREE.InstancedMesh(geo(ch), cm, C.count);
    chevrons.frustumCulled = false; chevrons.renderOrder = 3; chevrons.count = 0; group.add(chevrons);
    seeds.length = 0;
    for (let i = 0; i < n; i++) seeds.push({ u: Math.random(), v: Math.random() * 2 - 1, y: 0.5 + Math.random() * 3.2, len: V.length[0] + Math.random() * (V.length[1] - V.length[0]) });
  }
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), pos = new THREE.Vector3(), sc = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
  let t = 0;
  // The dial (DOM, under the player's bars): built once, written only when what it shows changes (no garbage per frame).
  let dial = null, vane = null, ring = null, shownDeg = null, shownFill = -1, shownPhase = '', showing = false;
  function gauge(on) {
    if (on && !dial && typeof document !== 'undefined') {
      const host = document.getElementById('aTL'); if (!host) return;
      const st = document.createElement('style');
      st.textContent = `#windDial { position: relative; width: 60px; height: 60px; margin-left: 18px; border-radius: 50%;
          background: radial-gradient(#0a0807e6 58%, #0a0807b0 70%, #0a080700 72%); }
        #windDial .ring { position: absolute; inset: 2px; border-radius: 50%; --f: 0; --c: #c9a85e;
          background: conic-gradient(var(--c) calc(var(--f) * 1turn), #6e5d3655 0);
          -webkit-mask: radial-gradient(#0000 61%, #000 63%); mask: radial-gradient(#0000 64%, #000 66%); }
        #windDial svg { position: absolute; inset: 0; width: 100%; height: 100%; transition: opacity 0.25s; }
        #windDial[data-phase=calm] svg { opacity: 0.55; }
        #windDial[data-phase=tell] .ring { --c: #f0b040; } #windDial[data-phase=tell] path { fill: #f6c050; }
        #windDial[data-phase=gust] .ring { --c: #f2fbff; } #windDial[data-phase=gust] path { fill: #ffffff; }
        #windDial[data-phase=gust] svg { filter: drop-shadow(0 0 4px #bfeaff); }`;
      document.head.appendChild(st);
      dial = document.createElement('div'); dial.id = 'windDial'; dial.setAttribute('aria-hidden', 'true');
      dial.innerHTML = '<div class="ring"></div><svg viewBox="-24 -24 48 48"><g><path d="M0 -15 L6 -4 L2 -5 L2 11 L6 16 L0 13 L-6 16 L-2 11 L-2 -5 L-6 -4 Z" fill="#e8dcc0" stroke="#0a0807" stroke-width="1.4" stroke-linejoin="round"/></g></svg>';
      const bars = document.getElementById('pBars'); host.insertBefore(dial, bars ? bars.nextSibling : null);
      vane = dial.querySelector('g'); ring = dial.querySelector('.ring');
    }
    if (dial) { dial.hidden = !on; showing = on; if (!on) { shownDeg = null; shownFill = -1; shownPhase = ''; } }
  }
  const fwd = new THREE.Vector3();
  function dialShow(S) {
    if (!showing) gauge(true);
    if (!dial) return;
    camera.getWorldDirection(fwd);
    const fx = fwd.x, fz = fwd.z, dx = Math.sin(S.dir), dz = Math.cos(S.dir);
    // the vane points downwind on the screen: up is the camera's forward, right its right (-fz, fx)
    const deg = Math.round(Math.atan2(-dx * fz + dz * fx, dx * fx + dz * fz) * 180 / Math.PI);
    if (deg !== shownDeg) { shownDeg = deg; vane.setAttribute('transform', `rotate(${deg})`); }
    const phase = S.phase === 'gust' && S.left <= 0 ? 'calm' : S.phase;
    if (phase !== shownPhase) { shownPhase = phase; dial.dataset.phase = phase; }
    // calm: the ring fills toward the next gust (dim gilt); tell: it completes in amber; gust: it runs out in white
    const span = S.time + Math.max(0, S.left), into = span > 0 ? S.time / span : 0;
    const fill = Math.round((phase === 'gust' ? 1 - into : phase === 'tell' ? into : into * 0.75) * 50) / 50;
    if (fill !== shownFill) { shownFill = fill; ring.style.setProperty('--f', fill); }
  }
  const brace = (b, yaw, dx, dz, k) => {   // tips the drawn body (drawn at `yaw`) by k rad toward (dx, dz): forward and to its side
    const r = b.rig; if (!r || !r.tip || !r.root.visible) return;
    const sy = Math.sin(yaw), cy = Math.cos(yaw);
    r.tip.rotation.x += (dx * sy + dz * cy) * k;
    r.tip.rotation.z -= (dx * cy - dz * sy) * k;
  };
  function render(game, placed) {
    const L = game.kind === 'level' ? game.level : null;
    if (L !== built) { if (L && L.wind) build(L); else if (built) clear(); }
    if (!group) return;
    const S = wind.view(), dt = game.renderDt || CONFIG.step, still = reducedMotion();
    t += dt;
    if (!S) return;
    const tellK = S.phase === 'tell' ? Math.min(1, S.time / Math.max(0.1, S.time + S.left)) : 0, s = S.s || 0;
    const dx = Math.sin(S.dir), dz = Math.cos(S.dir);
    // the mills: caps swing round to face the wind (into it: the sails upwind), sails spin up through the tell
    const face = S.phase === 'calm' && !s ? null : S.dir + Math.PI;
    const spin = V.idle + V.sails * Math.max(s, tellK * 0.6);
    for (const Mi of mills) {
      if (face !== null) { let d = face - Mi.yaw; d = Math.atan2(Math.sin(d), Math.cos(d)); Mi.yaw += Math.sign(d) * Math.min(Math.abs(d), V.turn * dt); }
      Mi.cap.rotation.y = Mi.yaw;
      if (!still) Mi.hub.rotation.z += spin * dt;
      Mi.pennant.rotation.y = (face !== null ? S.dir : Mi.yaw) - Math.PI / 2;
      Mi.wave += (4 + 8 * s) * dt;   // (review, pass 445) a phase stepped by its speed: a speed changing mid-wave never jumps it
      Mi.pennant.rotation.x = still ? 0 : Math.sin(Mi.wave) * 0.25 * (0.3 + s);
    }
    // the flags: turned downwind (swinging round with the tell), lifted by how hard it blows, waving faster as it rises
    const F = V.flag, lift = Math.max(F.calm, s, tellK * F.tell), wave = still ? 0 : 1;
    for (const Fl of flags) {
      let d = (S.dir - Math.PI / 2) - Fl.yaw; d = Math.atan2(Math.sin(d), Math.cos(d));
      Fl.yaw += Math.sign(d) * Math.min(Math.abs(d), F.turn * dt); Fl.turn.rotation.y = Fl.yaw;
      Fl.lift += (lift - Fl.lift) * Math.min(1, dt * F.rate);
      Fl.droop.rotation.z = -(1 - Fl.lift) * F.hang;
      const hz = F.hz[0] + (F.hz[1] - F.hz[0]) * Fl.lift, amp = F.amp * (0.4 + Fl.lift) * wave;
      Fl.phase += hz * dt;
      for (let k = 0; k < Fl.segs.length; k++) Fl.segs[k].rotation.y = Math.sin(Fl.phase - k * 1.3) * amp * (k ? 1 : 0.4);
    }
    // bodies brace: the player and a foe on his feet lean into the gust, a loose foe is bent away with it (no boss)
    if (s > 0 && placed) for (let i = 0; i < placed.length; i++) {
      const b = placed[i][0], yaw = placed[i][1].yaw;
      if (!b || !b.alive || !b.alive()) continue;
      if (b.isBoss) {
        if (b.isBoss()) continue;
        const c = (b.def.wind && b.def.wind.catch) ?? 1; if (c <= 0) continue;
        if (b.overKerb) brace(b, yaw, dx, dz, V.lean.thrown * s * c); else brace(b, yaw, -dx, -dz, V.lean.brace * s * c);
      } else brace(b, yaw, -dx, -dz, V.lean.brace * s);
    }
    // the chevrons: from each loose foe downwind, through the tell and the gust
    const C = V.chevron, ck = Math.max(s, tellK);
    let n = 0;
    if (ck > 0.01 && !game.complete) {
      q.setFromAxisAngle(up, S.dir - Math.PI / 2);
      const run = still ? 0.5 : (t * C.speed) % 1;
      for (const e of game.enemies) {
        if (!e.overKerb || n + C.per > C.count) continue;
        for (let k = 0; k < C.per; k++) {
          const along = C.from + (k + run) * C.gap;
          pos.set(e.x + dx * along, e.y + 0.07, e.z + dz * along); sc.set(1, 1, 1);
          m4.compose(pos, q, sc); chevrons.setMatrixAt(n++, m4);
        }
      }
    }
    chevrons.count = n; chevrons.material.opacity = C.opacity * (0.5 + 0.5 * ck);   // never faint: a loose foe in the wind is the moment to use it
    if (n) chevrons.instanceMatrix.needsUpdate = true;
    // the dial
    if (game.player && !game.complete) dialShow(S); else if (showing) gauge(false);
    // the streaks round the player: faint in a calm (the last wind), brighter through the tell, brightest in the gust
    const p = game.player, k = Math.max(s, tellK * V.tellShare, V.calm);
    streaks.material.opacity = V.opacity * k;
    streaks.visible = k > 0.01;
    if (!streaks.visible || !p) return;
    const B = V.box, runS = V.speed * (0.25 + s + tellK * 0.4);
    q.setFromAxisAngle(up, S.dir - Math.PI / 2);   // the lens's length (its x) along the wind
    for (let i = 0; i < seeds.length; i++) {
      const D = seeds[i];
      if (!still) D.u = (D.u + runS * dt / B) % 1;
      const along = (D.u - 0.5) * B, side = D.v * B * 0.5;
      pos.set(p.x + dx * along + dz * side, p.y + D.y, p.z + dz * along - dx * side);
      sc.set(D.len * (0.6 + 0.4 * k), 1, 1);
      m4.compose(pos, q, sc); streaks.setMatrixAt(i, m4);
    }
    streaks.instanceMatrix.needsUpdate = true;
  }
  Game.renderHooks.push(render);
  return { mills: () => mills, flags: () => flags, built: () => built, dial: () => dial, chevrons: () => (chevrons ? chevrons.count : 0) };
})();

late.register({ get windView() { return windView; } });
export { windView };
