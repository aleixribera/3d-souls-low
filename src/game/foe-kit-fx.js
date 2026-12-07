// Moved from js/foe-kit-fx.js by tools/migrate/to-modules.mjs.
import * as THREE from 'three';
import { overheadY } from './helpers.js';
import { ES } from './states.js';
import { events } from './events.js';
import { scene } from './scene.js';
import { riot } from './riot.js';
import { groundFx, spawnBurst } from './fx.js';
import { VIS, reducedMotion } from './visuals.js';
import { Game } from './game.js';
import { late } from './late.js';
// ============================================================================
// Level 1's foe mechanics drawn (passes 327, 331; drawing only, never touches combat state)
// ============================================================================
// Pass 331 (the judges of 327: "no frame shows the answer working", "the rallied crewmate shows nothing", "the line
// reads as a poke"): each mechanic gets a mark of its own that reads at the game camera.
// - The Harpooner's line (a hit's `hook`, Player.hookStep): a thick rope from his hands to an iron barb in your chest
//   while it hauls you, flying out along his throw through its strike. A dash cuts it: the two ends whip apart and drop.
// - Odo's rally (`rally`): a pair of orange chevrons swells over his head as he draws breath (the tell); when the shout
//   lands a beam runs to each crewmate, and a rallied crewmate wears the chevrons over its head, an orange glow on its
//   body and a ring at its feet while it lasts. A blow in the wind-up breaks it: the chevrons crack grey and fall.
// - The Brute's door (`guard.bash`): a pip lights over his head for each blow in the run that clangs off the door; at
//   the last the three burn red with the Shield Bash's wind-up, and a steel ring kicks dust at his feet.
// Icons are a fixed pool of sprites and the rope meshes are made once (rule 9: nothing allocated per frame); nothing
// flashes (the glow breathes under 1 Hz, steady under reduced motion).
const foeKitFx = (() => {
  const V = VIS.foeKit;
  const P = { x: 0, y: 0, z: 0 }, Q = { x: 0, y: 0, z: 0 }, M = { x: 0, y: 0, z: 0 };   // scratch points
  const chest = (b, o = { x: 0, y: 0, z: 0 }) => { o.x = b.x; o.y = b.y + (b.height || 1.8) * 0.55; o.z = b.z; return o; };
  const hands = (e, o) => { const s = e.def.scale || 1; o.x = e.x + Math.sin(e.yaw) * 0.5 * s; o.y = e.y + 1.15 * s; o.z = e.z + Math.cos(e.yaw) * 0.5 * s; return o; };
  const over = e => e.y + overheadY(e) + V.icon.lift;   // (pass 340) the foot of its icons: over his bar and the lock mark, on his drawn top
  const at = (e, size) => over(e) + size / 2;   // an icon `size` across, its foot there

  // ---- icons: drawn once on canvases, colour on clear with a dark outline so they read on any ground ----
  function tex(draw) {
    const c = document.createElement('canvas'); c.width = c.height = 128;
    const g = c.getContext('2d'); g.lineJoin = 'round'; g.lineCap = 'round'; draw(g);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
  }
  const chevrons = (g, fill) => {
    g.beginPath();
    for (const y of [58, 98]) { g.moveTo(22, y); g.lineTo(64, y - 34); g.lineTo(106, y); }
    g.strokeStyle = '#140804'; g.lineWidth = 30; g.stroke();
    g.strokeStyle = fill; g.lineWidth = 17; g.stroke();
  };
  const diamond = (g, fill, ring) => {
    g.beginPath(); g.moveTo(64, 14); g.lineTo(112, 64); g.lineTo(64, 114); g.lineTo(16, 64); g.closePath();
    g.strokeStyle = '#140804'; g.lineWidth = 18; g.stroke();
    if (fill) { g.fillStyle = fill; g.fill(); }
    g.strokeStyle = ring; g.lineWidth = 7; g.stroke();
  };
  let T = null;
  const textures = () => T || (T = {
    rally: tex(g => chevrons(g, '#ff8a2a')),
    brokenL: tex(g => { g.beginPath(); g.rect(0, 0, 64, 128); g.clip(); chevrons(g, '#ffb070'); }),   // a broken shout's two halves
    brokenR: tex(g => { g.beginPath(); g.rect(64, 0, 64, 128); g.clip(); chevrons(g, '#ffb070'); }),
    snap: tex(g => {   // the line parting: a jagged white star
      g.beginPath();
      for (let i = 0; i < 16; i++) { const a = i / 16 * Math.PI * 2, r = i % 2 ? 22 : 58; g.lineTo(64 + Math.cos(a) * r, 64 + Math.sin(a) * r); }
      g.closePath(); g.fillStyle = '#fff6dc'; g.fill(); g.strokeStyle = '#140804'; g.lineWidth = 6; g.stroke();
    }),
    pipOff: tex(g => diamond(g, null, '#6b6158')),
    pipOn: tex(g => diamond(g, '#ffb347', '#fff1cf')),
    pipHot: tex(g => diamond(g, '#ff3a1a', '#ffd0b0')),
    hunt: tex(g => {   // (pass 397) a riot foe after you: a red "!", dark-outlined as the others
      g.beginPath(); g.moveTo(52, 12); g.lineTo(76, 12); g.lineTo(70, 80); g.lineTo(58, 80); g.closePath();
      g.moveTo(78, 104); g.arc(64, 104, 14, 0, Math.PI * 2);
      g.strokeStyle = '#140804'; g.lineWidth = 16; g.stroke(); g.fillStyle = '#ff3a2a'; g.fill();
    }),
  });
  const icons = [];
  let used = 0;
  function icon(map, x, y, z, size, opacity = 1) {
    if (used >= icons.length) return;
    const s = icons[used++];
    if (s.material.map !== map) { s.material.map = map; s.material.needsUpdate = true; }
    s.material.opacity = opacity; s.position.set(x, y, z); s.scale.set(size, size, 1); s.visible = true;
    if (!s.parent) scene.add(s);   // a new stage cleared the scene
  }

  // ---- the rope, its barb, its two cut ends, the rally beams ----
  let made = false, rope, barb, ends, beams;
  const up = new THREE.Vector3(0, 1, 0), dir = new THREE.Vector3();
  const RALLY_TINT = new THREE.Color(V.rallied.tintColor);
  function make() {
    if (made) return; made = true;
    const tube = new THREE.CylinderGeometry(1, 1, 1, 6, 1, true);
    const mesh = (mat, geo = tube) => { const m = new THREE.Mesh(geo, mat); m.visible = false; m.frustumCulled = false; scene.add(m); return m; };
    rope = mesh(new THREE.MeshBasicMaterial({ color: V.rope.color }));
    barb = mesh(new THREE.MeshBasicMaterial({ color: V.rope.barb }), new THREE.ConeGeometry(V.rope.barbSize * 0.4, V.rope.barbSize, 6));
    ends = [0, 1].map(() => mesh(new THREE.MeshBasicMaterial({ color: V.rope.color, transparent: true })));
    beams = Array.from({ length: 3 }, () => ({ m: mesh(new THREE.MeshBasicMaterial({ color: V.shout.beam, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })), from: null, to: null, t: Infinity }));
    for (let i = 0; i < V.icon.pool; i++) {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: textures().rally, transparent: true, depthWrite: false, fog: false }));
      s.visible = false; s.renderOrder = 5; scene.add(s); icons.push(s);
    }
  }
  function lay(m, a, b, width) {
    dir.set(b.x - a.x, b.y - a.y, b.z - a.z);
    const len = dir.length();
    if (len < 0.05) { m.visible = false; return; }
    m.position.set((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2);
    m.quaternion.setFromUnitVectors(up, dir.divideScalar(len));
    m.scale.set(width, len, width);
    if (!m.parent) scene.add(m);
    m.visible = true;
  }
  function line(a, b) {   // the rope and the barb at its far end, its point toward b
    lay(rope, a, b, V.rope.width);
    if (!rope.visible) { barb.visible = false; return; }
    barb.quaternion.copy(rope.quaternion);
    barb.position.set(b.x - dir.x * V.rope.barbSize * 0.5, b.y - dir.y * V.rope.barbSize * 0.5, b.z - dir.z * V.rope.barbSize * 0.5);
    if (!barb.parent) scene.add(barb);
    barb.visible = true;
  }
  const cut = { a: { x: 0, y: 0, z: 0 }, b: { x: 0, y: 0, z: 0 }, t: Infinity, e: null };
  function drawCut(dt) {   // the two ends whip back toward his hands and your chest and drop
    cut.t += dt;
    const L = V.rope.cutLife;
    if (cut.t >= L) { ends[0].visible = ends[1].visible = false; return; }
    const f = cut.t / L, drop = 9 * cut.t * cut.t;
    M.x = (cut.a.x + cut.b.x) / 2; M.y = (cut.a.y + cut.b.y) / 2; M.z = (cut.a.z + cut.b.z) / 2;
    for (let i = 0; i < 2; i++) {
      const o = i ? cut.b : cut.a, k = 0.8 - f * (i ? 0.75 : 0.5);   // parted at once, the near end snapping home quicker
      Q.x = o.x + (M.x - o.x) * k; Q.y = o.y + (M.y - o.y) * k - drop; Q.z = o.z + (M.z - o.z) * k;
      lay(ends[i], o, Q, V.rope.width);
      ends[i].material.opacity = f < 0.6 ? 1 : 1 - (f - 0.6) / 0.4;
    }
    if (f < 0.5) icon(textures().snap, cut.b.x + (M.x - cut.b.x) * 0.6, cut.b.y + (M.y - cut.b.y) * 0.6 - drop * 0.3, cut.b.z + (M.z - cut.b.z) * 0.6, V.rope.snap * (reducedMotion() ? 0.8 : 0.6 + f), 1 - f * 2);   // where it parted, near your end
  }

  // (pass 362, Aleix's note 6: "What is the door's enemy 3 icons above his head?") the marks drawn this frame, for
  // js/mark-lines.js to explain each where it first shows: { e, kind, y } (kind a key of MARK_LINES), a fixed pool.
  const marks = Array.from({ length: 8 }, () => ({ e: null, kind: '', y: 0 }));
  let nMarks = 0;
  function mark(e, kind, y) { if (nMarks < marks.length) { const m = marks[nMarks++]; m.e = e; m.kind = kind; m.y = y; } }

  const broken = [];   // { e, t }: a shout broken, its cracked chevrons falling
  let clock = 0;
  function draw(game) {
    make();
    const dt = game.renderDt || 0, calm = reducedMotion();
    clock += dt; used = 0; nMarks = 0;
    const p = game.player, X = textures();
    // the line
    let shown = false;
    if (p && p.hooked && p.hooked.by) { line(hands(p.hooked.by, P), chest(p, Q)); shown = true; }
    else for (const e of game.enemies || []) {   // in flight: out along his throw through the strike
      const h = e.attack && e.state === ES.ACTIVE && e.attack.hits[e.hitIndex];
      if (!h || !h.hook || e.stateTime > h.active + 0.05 || (e === cut.e && cut.t < V.rope.cutLife)) continue;   // a line just cut stays cut
      const a = hands(e, P), box = h.box || e.attack.box, reach = (box.fwd + box.d / 2) * Math.min(1, e.stateTime / Math.max(0.01, h.active));
      Q.x = e.x + Math.sin(e.yaw) * reach; Q.y = a.y; Q.z = e.z + Math.cos(e.yaw) * reach;
      line(a, Q); shown = true; break;
    }
    if (!shown) rope.visible = barb.visible = false;
    drawCut(dt);
    // the rally's beams
    for (const b of beams) {
      b.t += dt;
      if (b.t >= V.shout.beamLife || !b.from || !b.to.alive()) { b.m.visible = false; continue; }
      lay(b.m, chest(b.from, P), chest(b.to, Q), V.shout.beamWidth);
      b.m.material.opacity = 1 - b.t / V.shout.beamLife;
    }
    // the icons, the rallied glow
    const breathe = calm ? 1 : 0.8 + 0.2 * Math.sin(clock * Math.PI * 2 * V.rallied.breathe);
    for (const e of game.enemies || []) {
      if (!e.alive()) continue;
      const big = (e.def.scale || 1) ** 0.5;
      if (e.rallyLeft > 0) {
        const fade = Math.min(1, e.rallyLeft / 0.6), size = V.icon.rally * big;
        icon(X.rally, e.x, at(e, size) + (calm ? 0 : 0.06 + Math.sin(clock * 3) * 0.06), e.z, size, fade);   // bobs up from its foot, never down onto the bar
        mark(e, 'rallied', at(e, size));
        if (e.rig && !(e.tint > 0.15) && !(e.crack > 0) && e.state !== ES.WINDUP && e.state !== ES.EXECUTED) e.rig.setTint(RALLY_TINT, V.rallied.tint * breathe * fade);
      }
      if (e.attack && e.attack.when === 'rally' && e.state === ES.WINDUP) {   // drawing breath: the chevrons swell over him
        const h = e.attack.hits[0], k = Math.min(1, e.stateTime / Math.max(0.01, h.startup));
        const size = V.icon.rally * (0.45 + 0.75 * k) * big;
        icon(X.rally, e.x, at(e, size), e.z, size, 0.5 + 0.5 * k);   // swells upward from its foot
        mark(e, 'shout', at(e, size));
      }
      // (pass 397) a riot the player has joined: a "!" over each foe that is after him, none over those still on a rival
      if (e.side && typeof riot !== 'undefined' && riot.onPlayer(e) && !e.in('unaware') && e.state !== ES.DORMANT) {
        const size = V.icon.hunt * big;
        icon(X.hunt, e.x, at(e, size), e.z, size);
        mark(e, 'hunt', at(e, size));
      }
      const B = e.def.guard && e.def.guard.bash;
      if (B) {   // the door's count: a pip per blow in the run, three red with the bash's wind-up
        const hot = e.attack && e.attack.when === 'braced' && e.state === ES.WINDUP;
        const n = hot ? B.after : e.guardHits > 0 && e.blockTime <= B.gap && !e.bashDue ? e.guardHits : e.bashDue ? B.after : 0;
        if (n > 0 || hot) mark(e, 'door', at(e, V.icon.pip));
        if (n > 0 || hot) for (let i = 0; i < B.after; i++) {
          const off = (i - (B.after - 1) / 2) * V.icon.pip * 1.15;
          const size = V.icon.pip * (hot ? 1.25 : 1);
          icon(hot ? X.pipHot : i < n ? X.pipOn : X.pipOff, e.x + Math.cos(e.yaw) * off, at(e, size), e.z - Math.sin(e.yaw) * off, size);
        }
      }
    }
    for (let i = broken.length - 1; i >= 0; i--) {   // a broken shout: the cracked chevrons sink and fade
      const b = broken[i]; b.t += dt;
      if (b.t >= V.shout.brokenLife || !b.e.alive()) { broken[i] = broken[broken.length - 1]; broken.pop(); continue; }
      const f = b.t / V.shout.brokenLife, size = V.icon.rally * 1.2 * (b.e.def.scale || 1) ** 0.5, a = f < 0.5 ? 1 : 1 - (f - 0.5) / 0.5;
      const apart = V.shout.shatter * Math.min(1, b.t * 6), y = at(b.e, size) + b.t * 0.6 - 3 * b.t * b.t, cx = Math.cos(b.e.yaw), sx = -Math.sin(b.e.yaw);
      icon(X.brokenL, b.e.x - cx * apart, y + 0.08, b.e.z - sx * apart, size, a);   // the chevrons burst in two and drop
      icon(X.brokenR, b.e.x + cx * apart, y - 0.08, b.e.z + sx * apart, size, a);
    }
    for (let i = used; i < icons.length; i++) icons[i].visible = false;
  }
  function register() {
    events.on('hooked', d => spawnBurst(chest(d.body), V.rope.catch));
    events.on('hookCut', d => {
      if (!d.enemy) return;
      hands(d.enemy, cut.a); chest(d.body, cut.b); cut.t = 0; cut.e = d.enemy;
      spawnBurst({ x: (cut.a.x + cut.b.x) / 2, y: (cut.a.y + cut.b.y) / 2, z: (cut.a.z + cut.b.z) / 2 }, V.rope.cut);
    });
    events.on('attackStart', d => {
      const a = d.attack, e = d.enemy;
      if (!a || !e) return;
      if (a.when === 'rally') groundFx.ring(e.x, e.z, V.shout.tellRing, V.shout.color, 0.7, e.y);
      if (a.when === 'braced') { groundFx.ring(e.x, e.z, V.bash.ring, V.bash.color, 0.9, e.y); groundFx.puff(e.x, e.z, V.bash.dust, e.y, 1.2); }
    });
    events.on('rally', d => {
      groundFx.ring(d.enemy.x, d.enemy.z, V.shout.ring, V.shout.color, 0.9, d.enemy.y);
      let i = 0;
      for (const k of d.crew) {
        spawnBurst(chest(k), V.shout.burst); groundFx.ring(k.x, k.z, 1.4, V.shout.color, 0.8, k.y);
        if (beams && i < beams.length) { const b = beams[i++]; b.from = d.enemy; b.to = k; b.t = 0; }
      }
    });
    events.on('shoutBroken', d => {
      const top = { x: d.enemy.x, y: over(d.enemy), z: d.enemy.z };
      spawnBurst(chest(d.enemy), V.shout.broken); spawnBurst(top, V.shout.shards); spawnBurst(top, V.shout.broken);
      broken.push({ e: d.enemy, t: 0 });
    });
    Game.renderHooks.push(draw);
  }
  // Rallied rings at the feet, as before (a pulse every ringEvery s), and embers every `every` s.
  let embersT = 0, ringT = 0;
  Game.renderHooks.push(game => {
    embersT += game.renderDt || 0; ringT += game.renderDt || 0;
    if (embersT < V.rallied.every) return;
    embersT = 0;
    const ring = ringT >= V.rallied.ringEvery;
    if (ring) ringT = 0;
    for (const e of game.enemies || []) if (e.rallyLeft > 0 && e.alive()) {
      spawnBurst(chest(e, P), V.rallied.burst);
      if (ring) groundFx.ring(e.x, e.z, V.rallied.ring * (e.def.scale || 1), V.shout.color, 0.6, e.y);
    }
  });
  return { register, marks: () => marks, get nMarks() { return nMarks; } };
})();
foeKitFx.register();

late.register({ get foeKitFx() { return foeKitFx; } });
export { foeKitFx };
