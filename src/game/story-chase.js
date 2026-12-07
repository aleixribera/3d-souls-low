// Moved from js/story-chase.js by tools/migrate/to-modules.mjs.
import * as THREE from 'three';
import { angDiff, clamp, inArea, lerp } from './helpers.js';
import { CONFIG } from './config.js';
import { ENEMY_BY_ID } from './data/enemies.js';
import { ES } from './states.js';
import { events } from './events.js';
import { world } from './world.js';
import { scene } from './scene.js';
import { Enemy } from './enemy.js';
import { spawnBurst } from './fx.js';
import { visuals } from './visuals.js';
import { hud } from './hud.js';
import { audio } from './audio.js';
import { Game } from './game.js';
import { storyCutscene } from './story-cutscene.js';
import { storyRun } from './story-run.js';
import { late } from './late.js';
// ============================================================================
// The chase (pass 389, PLAN S5: Mosshorn's one big idea; docs/islands/mosshorn/sheet.md)
// ============================================================================
// A Story level opts in with `story.chase`: between its fights its boss hunts the player. It shows, charges, and the
// player runs or hides; how the player got away is what the boss knows when its fight starts. Nothing here names a level,
// a boss or an attack: the data does (js/validate.js checks it, `validateChase`).
//
//   chase: {
//     enemy: '<enemy id>'        who hunts (drawn as that enemy; in a leg it never fights, it only charges)
//     charge: '<attack id>'      its attack whose wind-up and strike the charge is drawn with
//     boss: '<zone id>'          the zone it is fought in: its fighters wait there unseen (and never act) until the last
//                                leg is run or the player walks into it; its first fighter starts knowing what the legs fed it
//     stalk: { speed, burst, at }   pass 374's stalk-then-rush, in m/s: it walks its way and hunts you at `speed`, and from
//                                `at` m charges at `burst`
//     learns: { run|hide|roll|jump: '<attack id>' }   each way of getting away that it saw: the boss's `learns` attack it
//                                starts the fight having learned (its antlers' glow-caps lit, js/finale.js)
//     told: { line, none, run, hide, roll, jump }    the words a cutscene line's `{chase}` becomes: `line` with `{habits}`
//                                the habits seen, joined ("you ran, you hid and you rolled"), or `none` if it saw nothing
//           warn?, glance?       (pass 394) a notice the first time a leg that charges shows, and the first time a blow
//                                glances off it (in a leg it cannot be hurt: blows spark off it with a guard's clang)
//     legs: [{ id, after: '<zone id>' | 'start', trigger?: area, path: [[x, y, z], ...], charges, hide: [{ at: [x, y, z], r }],
//              leave?: [x, y, z], hunt?: m/s }]   (pass 396) `hunt`: this leg hunts you at its own pace (its ground)
//   }
//
// A leg starts once its `after` zone is won ('start': as play begins) and, with a `trigger`, the player is inside it.
// (pass 456, Aleix: "I thought it was an enemy bug", the Hunger popping in and out) Every arrival and leave reads as its
// choice: it comes with the ground shaking (CONFIG.chase.arrive s of quake, unseen), then bursts in with a leap from
// `burstFrom` m back to the path's first point; it goes with a call (`call` s, turned away), then bounds off at `bound`
// m/s in leaps `hop` m high, and fades only once `goneAt` m off (or at its leave point), out in the dark.
// One leg runs at a time, in order. Its hunter shows at the path's first point and holds (CONFIG.chase.show), walks the
// path, then hunts the player; within `stalk.at` m it lowers its head (the tell) and charges in a line past where the
// player stood. A charge escaped by a roll (its invulnerable moment) or a jump is that habit; one that simply missed is
// `run`; one that met the player knocks them down for CONFIG.chase.damage of their bar. After `charges` charges, or once
// the player has opened `lose` m on it since it came closest (`run`), or in a hiding place (`hide`: it sniffs there and gives up), it leaves: to the
// leg's `leave` point if it has one, else off where it stands, fading. A leg with no charges (a glimpse) only walks its path.
//
// The run's state (legs done, habits seen) is the level visit's: js/story-run.js keeps it in its save (`chase`). Online
// Story plays no chase (the world is the server's). The simulation half (step) reads and writes only this module's state,
// the player (a knock-down) and the boss zone's waiting fighters; the drawing half places its own body and never steps.
const storyChase = (() => {
  const K = () => CONFIG.chase;
  const HABITS = ['run', 'hide', 'roll', 'jump'];
  let def = null;              // the level's chase, or null
  let done = new Set();        // ids of legs run
  let habits = [];             // ways of getting away it saw, in order, each once
  let leg = null;              // the leg running: { def, i, state, t, x, y, z, yaw, px, py, pz, pyaw, charges, node, aim, run, dodged, hunted, fade, gone }
  let released = true;         // the boss zone's fighters act (and are seen)
  let fed = new WeakSet();     // boss bodies already fed what the legs saw
  let online = false;
  let said = new Set();        // the notices given this visit (`warn`, `glance`): each once

  // ---- the run ---------------------------------------------------------------------------------------------------------
  function begin(L, saved, net) {
    def = L && L.story && L.story.chase || null; online = !!net;
    done = new Set(saved && Array.isArray(saved.done) ? saved.done.filter(id => def && def.legs.some(l => l.id === id)) : []);
    habits = saved && Array.isArray(saved.habits) ? saved.habits.filter(h => HABITS.includes(h)) : [];
    leg = null; fed = new WeakSet(); revealT = 0; said = new Set();
    released = !def || online || def.legs.every(l => done.has(l.id));
  }
  function end() { def = null; leg = null; released = true; if (typeof Game !== 'undefined' && Game.player) Game.player.sheathed = false; }
  const saved = () => def ? { done: [...done], habits: [...habits] } : undefined;
  const zoneOf = (game, id) => game.zones.find(z => z.id === id);
  const won = (game, id) => { const z = zoneOf(game, id); return !!z && z.gate.open; };
  function see(h) {
    if (!HABITS.includes(h)) return;
    if (!habits.includes(h)) habits.push(h);
    events.emit('chaseEscape', { leg: leg && leg.def.id, habit: h, x: Game.player ? Game.player.x : 0, y: Game.player ? Game.player.y : 0, z: Game.player ? Game.player.z : 0 });
  }
  // The words a cutscene's `{chase}` becomes.
  function told() {
    const T = def && def.told;
    if (!T) return '';
    const said = habits.map(h => T[h]).filter(Boolean);
    if (!said.length) return T.none;
    const list = said.length === 1 ? said[0] : `${said.slice(0, -1).join(', ')} and ${said[said.length - 1]}`;
    return T.line.replace('{habits}', list);
  }
  const fill = s => typeof s === 'string' && s.includes('{chase}') ? s.replace('{chase}', told()) : s;

  // Where the floor is under (x, z) near height y: within a step or two of it, else none (over the hole's open middle).
  function floorNear(x, z, y) {
    if (typeof world === 'undefined' || !world.floorY) return null;
    const g = world.floorY(x, z, y + 1.5);
    return Number.isFinite(g) && Math.abs(g - y) < 2.5 ? g : null;
  }
  // Move the hunter toward (tx, tz) at `speed` m/s; true once there.
  function moveTo(c, tx, ty, tz, speed, dt) {
    const dx = tx - c.x, dz = tz - c.z, d = Math.hypot(dx, dz), s = speed * dt;
    c.yaw = Math.atan2(dx, dz);
    if (d <= s) { c.x = tx; c.z = tz; } else { c.x += dx / d * s; c.z += dz / d * s; }
    const g = floorNear(c.x, c.z, c.y);
    c.y = g !== null ? g : ty !== null && d > 1e-6 ? c.y + (ty - c.y) * Math.min(1, s / Math.max(d, s)) : c.y;
    c.moved = Math.min(d, s);
    return d <= s;
  }
  function setState(c, s) { c.state = s; c.t = 0; }
  function startLeg(L, i) {
    const p0 = L.path[0];
    leg = { def: L, i, state: 'arrive', t: 0, x: p0[0], y: p0[1], z: p0[2], yaw: 0, charges: L.charges, node: 1, aim: null, run: 0,
      dodged: null, hunted: 0, fade: 1, gone: false, moved: 0, hop: 0, unseen: true };
    const p = Game.player, C = K();
    if (p) leg.yaw = Math.atan2(p.x - leg.x, p.z - leg.z);
    // it bursts in from behind its first point, away from the player
    leg.from = [p0[0] - Math.sin(leg.yaw) * C.burstFrom, p0[1], p0[2] - Math.cos(leg.yaw) * C.burstFrom]; leg.to = p0;
    leg.x = leg.from[0]; leg.z = leg.from[2];
    leg.px = leg.x; leg.py = leg.y; leg.pz = leg.z; leg.pyaw = leg.yaw;
    events.emit('chaseArrive', { leg: L.id, x: p0[0], y: p0[1], z: p0[2], time: C.arrive });
  }
  function finish() {
    if (leg.nook) events.emit('chaseHidden', { leg: leg.def.id, nook: null });
    done.add(leg.def.id);
    events.emit('chaseEnd', { leg: leg.def.id, habits: [...habits] });
    leg = null;
  }
  // Out of the hunt: to its leave point, or off where it stands, fading.
  function leave(c, why) {
    if (why) see(why);
    setState(c, 'leave');
    c.bounded = 0;
    events.emit('chaseCall', { leg: c.def.id, x: c.x, y: c.y, z: c.z });   // (pass 456) its call: it goes by its own choice
  }
  const hiddenAt = (L, p) => L.hide.find(h => Math.hypot(p.x - h.at[0], p.z - h.at[2]) <= h.r && Math.abs(p.y - h.at[1]) < 2.5) || null;

  // The boss body learns the first `n` habits' attacks (each its own `learns` attack, its glow-cap lit by js/finale.js).
  function feed(e, n) {
    for (const h of habits.slice(0, n)) { const id = def.learns[h], a = id && e.attackById(id); if (a && a.learns && !e.learned.includes(id)) e.learned.push(id); }
  }
  // `reveal` { scene, at, gap }: the cutscene in which its caps light, one each `gap` s from `at` s into it. Played (or
  // none, or online), the boss knows it all from the start. (Not named `scene`: that is the page's THREE scene.)
  let revealT = 0;
  const revealed = () => !def.reveal || online || (typeof storyRun !== 'undefined' && storyRun.run && storyRun.run.played.has(def.reveal.scene) && !(typeof storyCutscene !== 'undefined' && storyCutscene.active && storyCutscene.id === def.reveal.scene));
  // Each held step of a cutscene (js/story-run.js): in the reveal scene, the boss's caps light one by one.
  function heldScene(cut, dt) {
    if (!def || !def.reveal || !cut || cut.id !== def.reveal.scene) return;
    const B = zoneOf(Game, def.boss), e = B && B.actors[0], R = def.reveal;
    revealT += dt;
    if (!e || !e.alive()) return;
    feed(e, Math.max(0, Math.floor((revealT - R.at) / R.gap) + 1));
    if (revealT - R.at >= R.gap * habits.length) fed.add(e);
  }

  // One fixed step of the level's chase (js/story-run.js calls it while the world runs).
  function step(game, dt) {
    if (!def || online || game.kind !== 'level' || !game.level || !game.level.story || game.level.story.chase !== def) return;
    const p = game.player, B = zoneOf(game, def.boss);
    // The boss's zone: its fighters wait unseen until the chase is over or the player walks in.
    // Walked in before the legs were all run: the chase is over there and then (its body gone, every leg counted run), so
    // no hunter stands beside the boss or starts a leg after it.
    if (!released && (def.legs.every(l => done.has(l.id)) || (B && p && inArea(B.trigger, p.x, p.z)))) {
      released = true;
      if (leg) { events.emit('chaseEnd', { leg: leg.def.id, habits: [...habits], cut: true }); leg = null; }
      for (const l of def.legs) done.add(l.id);
      if (B) for (const e of B.actors) e.offstage = false;   // once: after it, the flag is the cast's own (js/story-run.js)
    }
    if (B) for (const e of B.actors) {
      if (!released) e.offstage = true;
      // What the legs saw, known from the start (once a body: a new one after a death is fed again). With a `reveal`
      // scene still to play, its caps light during it instead (scene, below).
      if (!fed.has(e) && e.alive() && e.in('unaware') && revealed()) { fed.add(e); feed(e, habits.length); }
    }
    if (!p || game.worldWaiting) return;
    // (pass 456, Aleix: "Player hides the sword???") Pass 396 sheathed the sword while it hunted you, and a sheath the
    // body has none of reads as the blade vanishing; the hunt is danger, so the cutlass stays in his hand.
    if (leg) leg.px = leg.x, leg.py = leg.y, leg.pz = leg.z, leg.pyaw = leg.yaw;
    if (!leg) {
      const i = def.legs.findIndex(l => !done.has(l.id));
      const L = def.legs[i];
      if (!L || !p.alive()) return;
      if ((L.after === 'start' || won(game, L.after)) && (!L.trigger || inArea(L.trigger, p.x, p.z))) startLeg(L, i);
      return;
    }
    const c = leg, L = c.def, S = def.stalk, C = K();
    c.t += dt; c.moved = 0;
    if (!p.alive()) { finish(); return; }
    const toP = Math.hypot(p.x - c.x, p.z - c.z);
    // (pass 394) A blow at it glances: it cannot be fought in a leg (each swing once, while it is there to be hit).
    if (p.hitbox && c.glanced !== p.hitbox && c.state !== 'leave' && c.state !== 'arrive' && toP <= C.glance && Math.abs(p.y - c.y) < C.high) {
      c.glanced = p.hitbox;
      events.emit('chaseGlance', { leg: L.id, x: c.x, y: c.y, z: c.z, px: p.x, pz: p.z });
    }
    const hunting = c.state === 'path' || c.state === 'hunt' || c.state === 'aim' || c.state === 'rush' || c.state === 'turn';
    // (pass 396) In a nook while it hunts: told at once ("Hidden"), the nook's caps lit, until you step out or it goes.
    const nook = L.charges > 0 && c.state !== 'leave' && c.state !== 'arrive' ? hiddenAt(L, p) : null;
    if (nook !== (c.nook || null)) { c.nook = nook; events.emit('chaseHidden', { leg: L.id, nook }); }
    if (hunting && c.state !== 'rush' && nook) { setState(c, 'sniff'); see('hide'); return; }
    switch (c.state) {
      case 'arrive': {   // (pass 456) the ground shakes, unseen; then it leaps in to its first point
        if (c.t < C.arrive) break;
        c.unseen = false;
        const u = Math.min(1, (c.t - C.arrive) / C.burstTime), A = c.from, B = c.to;
        const x = A[0] + (B[0] - A[0]) * u, z = A[2] + (B[2] - A[2]) * u;
        c.moved = Math.hypot(x - c.x, z - c.z); c.x = x; c.z = z; c.y = B[1]; c.hop = 4 * C.hop * u * (1 - u);
        c.yaw = Math.atan2(B[0] - A[0], B[2] - A[2]) || c.yaw;
        if (u >= 1) { c.hop = 0; setState(c, 'show'); events.emit('chaseShow', { leg: L.id, x: c.x, y: c.y, z: c.z, charges: L.charges }); }
        break;
      }
      case 'show':
        c.yaw = Math.atan2(p.x - c.x, p.z - c.z);
        if (c.t >= C.show) setState(c, 'path');
        break;
      case 'path': {
        const n = L.path[c.node];
        if (!n || moveTo(c, n[0], n[1], n[2], S.speed, dt) && ++c.node >= L.path.length) {
          if (L.charges > 0) setState(c, 'hunt'); else leave(c, null);
        }
        if (L.charges > 0 && c.state === 'path' && toP <= S.at) setState(c, 'aim');
        break;
      }
      case 'hunt':
        c.hunted += dt; c.closest = Math.min(c.closest ?? toP, toP);
        if (toP > c.closest + C.lose || c.hunted > C.hunt) { leave(c, 'run'); break; }   // you opened `lose` m on it, or kept away
        if (toP <= S.at) { setState(c, 'aim'); break; }
        moveTo(c, p.x, p.y, p.z, L.hunt || S.speed, dt);   // (pass 396) a leg's own `hunt` pace
        break;
      case 'aim':   // head down, the tell: it turns to you until it goes
        c.yaw = Math.atan2(p.x - c.x, p.z - c.z);
        if (c.t >= C.windup) {
          const len = toP + C.overshoot;
          c.aim = { dx: Math.sin(c.yaw), dz: Math.cos(c.yaw), len }; c.run = 0; c.dodged = null;
          setState(c, 'rush'); events.emit('chaseCharge', { leg: L.id, x: c.x, y: c.y, z: c.z });
        }
        break;
      case 'rush': {
        const s = Math.min(S.burst * dt, c.aim.len - c.run);
        c.x += c.aim.dx * s; c.z += c.aim.dz * s; c.run += s; c.moved = s;
        const g = floorNear(c.x, c.z, c.y); if (g !== null) c.y = g;
        const reach = C.reach * (L.reachScale || 1), near = Math.hypot(p.x - c.x, p.z - c.z) <= reach && p.y - c.y < C.high && p.y - c.y > -C.high;
        if (near && !c.dodged) {
          const off = p.y - (floorNear(p.x, p.z, p.y) ?? p.y);
          if (p.invulnerable()) c.dodged = 'roll';
          else if (p.in('airborne') && off >= C.clear) c.dodged = 'jump';
          else {   // caught: knocked down, and it is gone
            p.takeHit({ damage: p.maxHp * C.damage, knock: C.knock, shove: true, heavy: true, rollOnly: true }, { x: c.x, y: c.y, z: c.z }, null);
            events.emit('chaseCaught', { leg: L.id, player: p });
            leave(c, null); break;
          }
        }
        if (c.run >= c.aim.len - 1e-6 || c.t >= C.rushTime) {
          const h = c.dodged || 'run';
          c.charges--;
          see(h);
          if (c.charges > 0) setState(c, 'turn'); else leave(c, null);
        }
        break;
      }
      case 'turn':
        c.yaw += angDiff(Math.atan2(p.x - c.x, p.z - c.z), c.yaw) * Math.min(1, dt * 6);
        if (c.t >= C.turn) { c.hunted = 0; c.closest = null; setState(c, toP <= S.at ? 'aim' : 'hunt'); }
        break;
      case 'sniff':   // it lost you at the hiding place: it noses about, then goes
        if (c.t >= C.sniff) leave(c, null);
        break;
      case 'leave': {   // (pass 456) it turns away and calls, then bounds off into the dark; faded only once far off
        // no leave point: back the way it came (its path's points in reverse, then where it burst in from), so it keeps
        // to the road and the shelves instead of a straight line off into a cliff or out over the hole
        const back = L.leave ? null : c.back || (c.back = [...L.path.slice(0, c.node).reverse(), c.from || L.path[0]]);
        if (c.t < C.call) { const q = L.leave || back[0]; c.yaw += angDiff(Math.atan2(q[0] - c.x, q[2] - c.z), c.yaw) * Math.min(1, dt * 8); c.hop = 0; break; }
        let there = false;
        if (L.leave) there = moveTo(c, L.leave[0], L.leave[1], L.leave[2], C.bound, dt);
        else {
          const q = back[0];
          if (moveTo(c, q[0], q[1], q[2], C.bound, dt) && back.length > 1) back.shift();
          else if (back.length === 1 && Math.hypot(q[0] - c.x, q[2] - c.z) < 0.01) {
            // (pass 456) the road's end is not the way out: it keeps bounding straight on, away from you, past the
            // ridge and into the dark, and only fades once `goneAt` m off (never stopped in plain view at its burst-in point)
            // (it fades while it bounds on: `there` stays false, so it never stops and fades in place)
            if (!c.out) { const dx = c.x - p.x, dz = c.z - p.z, dl = Math.hypot(dx, dz) || 1; c.out = [dx / dl, dz / dl]; }
            back[0] = [c.x + c.out[0] * 8, c.y, c.z + c.out[1] * 8];
          }
        }
        const was = Math.floor(c.bounded / C.boundLen); c.bounded += c.moved;
        c.hop = there ? 0 : C.hop * Math.abs(Math.sin(Math.PI * c.bounded / C.boundLen));
        if (Math.floor(c.bounded / C.boundLen) > was && c.fade >= 1) events.emit('chaseBound', { leg: L.id, x: c.x, y: c.y, z: c.z });   // a landing
        if (there || toP >= C.goneAt) c.fade = Math.max(0, c.fade - dt / C.fade);
        if (c.fade <= 0 || c.t > 20) finish();
        break;
      }
    }
  }
  // A death ends the leg running (counted run, nothing seen); the boss's fighters come back fresh and are fed again.
  events.on('respawn', () => { if (leg) finish(); });

  // ---- drawing: the hunter's own body (never in Game.enemies: nothing fights it, locks on it or pushes it) ---------------
  let body = null, bodyOf = null, walk = 0;
  const hideMarks = [];
  function dropBody() { if (body) { body.rig.dispose(); body = null; bodyOf = null; } }
  function dropMarks() { for (const m of hideMarks) { m.parent && m.parent.remove(m); } hideMarks.length = 0; dropPrints(); }
  // (pass 394) Each escape leaves a lime print on the floor where you got away, kept for the visit (at most
  // CONFIG.chase.prints, the oldest reused): the trail of what it has learned. One shared geometry and material.
  const prints = [];
  let printGeo = null, printMat = null, printN = 0;
  function dropPrints() { for (const m of prints) m.parent && m.parent.remove(m); prints.length = 0; printN = 0; }
  function print(x, y, z) {
    if (typeof THREE === 'undefined' || typeof scene === 'undefined') return;
    if (!printGeo) {
      printGeo = new THREE.RingGeometry(0.55, 0.9, 28); printGeo.rotateX(-Math.PI / 2);
      printMat = new THREE.MeshBasicMaterial({ color: CONFIG.finale.learn.color, transparent: true, opacity: 0.8, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
    }
    let m = prints[printN % K().prints];
    if (!m) { m = new THREE.Mesh(printGeo, printMat); m.renderOrder = 2; prints.push(m); }
    printN++;
    const g = typeof world !== 'undefined' && world.groundAt ? world.groundAt(x, z, y + 0.5) : y;
    m.position.set(x, (Number.isFinite(g) ? g : y) + 0.04, z);
    if (!m.parent) scene.add(m);
  }
  function notice(key) {
    const T = def && def.told;
    if (!T || !T[key] || said.has(key) || typeof hud === 'undefined' || !hud.toast) return;
    said.add(key); hud.toast(T[key], K().told);
  }
  // The hiding places: a ring of glowing caps round each (the island's light), so the player sees where to go.
  let capGeo = null, capMat = null, capLit = null, stemMat = null, stemGeo = null;
  function markHides(L) {
    dropMarks();
    if (typeof THREE === 'undefined' || typeof scene === 'undefined' || !def) return;
    capGeo = capGeo || new THREE.SphereGeometry(0.32, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2);
    capMat = capMat || new THREE.MeshBasicMaterial({ color: 0x6ae8e0 }); capLit = capLit || new THREE.MeshBasicMaterial({ color: 0xe8fffc }); stemMat = stemMat || new THREE.MeshBasicMaterial({ color: 0xcfe8d8 });
    stemGeo = stemGeo || new THREE.CylinderGeometry(0.06, 0.08, 0.4, 6);   // all four kept for the page's life, shared by every nook
    for (const l of def.legs) for (const h of l.hide) {
      const g = new THREE.Group();
      for (let k = 0; k < 7; k++) {
        const a = k / 7 * Math.PI * 2 + h.at[0], r = h.r * (0.85 + 0.15 * Math.sin(k * 2.3)), s = 0.8 + 0.5 * ((k * 37) % 5) / 5;
        const stem = new THREE.Mesh(stemGeo, stemMat); stem.position.set(Math.sin(a) * r, 0.2 * s, Math.cos(a) * r); stem.scale.setScalar(s);
        const cap = new THREE.Mesh(capGeo, capMat); cap.position.set(Math.sin(a) * r, 0.4 * s, Math.cos(a) * r); cap.scale.setScalar(s);
        g.add(stem, cap);
      }
      g.position.set(h.at[0], h.at[1], h.at[2]); g.userData.nook = h;
      scene.add(g); hideMarks.push(g);
    }
  }
  function render(game) {
    if (!def || !game.level || game.kind !== 'level') { dropBody(); return; }
    const B = zoneOf(game, def.boss);
    if (B && !released) for (const e of B.actors) { e.rig.root.visible = false; e.rig.shadow.visible = false; }   // waiting unseen
    if (!leg) { dropBody(); return; }
    if (!body || bodyOf !== leg) {
      dropBody();
      const D = ENEMY_BY_ID[def.enemy];
      body = new Enemy(D, { ...game.placement({ spawn: { x: leg.x, y: leg.y, z: leg.z, yaw: leg.yaw } }, 'gated'), y: leg.y }); body.figure = true; bodyOf = leg;
      body.chargeAttack = body.attackById(def.charge);
    }
    const a = clamp(game.renderAlpha ?? 1, 0, 1), c = leg, e = body;
    const x = lerp(c.px, c.x, a), y = lerp(c.py, c.y, a) + (c.hop || 0), z = lerp(c.pz, c.z, a), yaw = c.pyaw + angDiff(c.yaw, c.pyaw) * a;
    walk += c.moved * 2.6 / (e.def.scale || 1) * (game.renderDt / CONFIG.step);
    e.walkPhase = walk; e.vx = Math.sin(c.yaw) * c.moved / CONFIG.step; e.vz = Math.cos(c.yaw) * c.moved / CONFIG.step;
    const st = c.state === 'aim' ? ES.WINDUP : c.state === 'rush' ? ES.ACTIVE : c.moved > 0 ? ES.CHASE : ES.IDLE;
    e.state = st; e.attack = st === ES.WINDUP || st === ES.ACTIVE ? e.chargeAttack : null; e.hitIndex = 0;
    const tt = st === ES.WINDUP ? c.t / K().windup * e.chargeAttack.hits[0].startup : st === ES.ACTIVE ? Math.min(c.t, e.chargeAttack.hits[0].active) : c.t;
    e.rig.place(x, y, z, yaw, world.groundAt(x, z, y + 0.05));
    e.pose(tt, { t: performance.now() / 1000, dt: game.renderDt, yaw, px: game.player.x, pz: game.player.z });
    if (c.fade < 1) e.rig.setOpacity(c.fade);
    if (c.unseen) { e.rig.root.visible = false; e.rig.shadow.visible = false; }   // (pass 456) still under the shaking ground's cover
  }
  if (typeof Game !== 'undefined' && Game.renderHooks && typeof document !== 'undefined') {
    Game.renderHooks.push(render);
    if (typeof visuals !== 'undefined' && visuals.hooks && visuals.hooks.clear) visuals.hooks.clear.push(() => { dropBody(); });
    // The escape seen: a lime print where you got away (the glow-caps' green, CONFIG.finale.learn), and its huff.
    events.on('chaseEscape', d => {
      const L = CONFIG.finale.learn;
      try { spawnBurst({ x: d.x, y: d.y + 0.3, z: d.z }, L.burst); print(d.x, d.y, d.z); audio.play('hungerLearn', { pos: { x: d.x, y: d.y + 1, z: d.z }, vel: 0.8 }); } catch (err) { /* never breaks the step */ }
    });
    // (pass 394) A leg that charges: the first one says what to do; a blow at it sparks off with a guard's clang.
    events.on('chaseShow', d => {
      if (d.charges > 0) notice('warn');
      try { spawnBurst({ x: d.x, y: d.y + 0.3, z: d.z }, K().landBurst); shakeNear(d, K().shake.land[0], K().shake.land[1]); audio.play('hungerCall', { pos: { x: d.x, y: d.y + 2, z: d.z }, vel: 1 }); } catch (err) { /* never breaks the step */ }
    });
    // (pass 456) a shake felt where the player is: full at its side, none `shakeNear` m off (the glimpse's leg is far below)
    const shakeNear = (d, time, amp) => {
      const p = Game.player, k = p ? clamp(1 - Math.hypot(p.x - d.x, p.z - d.z) / K().shakeNear, 0, 1) : 0;
      if (k > 0) Game.addShake(time, amp * k);
    };
    // (pass 456) The hunt reads as a hunt: the ground shakes before it bursts in; it calls as it goes and its bounds thud off.
    events.on('chaseArrive', d => {
      try { shakeNear(d, d.time, K().shake.quake); audio.play('hungerQuake', { pos: { x: d.x, y: d.y, z: d.z }, vel: 1 }); spawnBurst({ x: d.x, y: d.y + 0.2, z: d.z }, K().quakeBurst); } catch (err) { /* never breaks the step */ }
    });
    events.on('chaseCall', d => { try { audio.play('hungerCall', { pos: { x: d.x, y: d.y + 2, z: d.z }, vel: 0.9 }); } catch (err) { /* never breaks the step */ } });
    events.on('chaseBound', d => { try { spawnBurst({ x: d.x, y: d.y + 0.2, z: d.z }, K().quakeBurst); } catch (err) { /* never breaks the step */ } });
    // (pass 396) In a nook: said every time ("Hidden. Stay still.", held), and that nook's caps lit white-cyan until you leave it.
    events.on('chaseHidden', d => {
      for (const g of hideMarks) { const on = !!d.nook && g.userData.nook === d.nook; for (const m of g.children) if (m.geometry === capGeo) m.material = on ? capLit : capMat; }
      if (d.nook && def && def.told && def.told.hidden && typeof hud !== 'undefined' && hud.toast) hud.toast(def.told.hidden, K().told);
    });
    events.on('chaseGlance', d => {
      try {
        const k = 0.75, x = d.x + (d.px - d.x) * 0.35, z = d.z + (d.pz - d.z) * 0.35;
        spawnBurst({ x, y: d.y + 1.6 * k + 0.4, z }, K().glanceBurst); audio.play('hitBlock', { pos: { x, y: d.y + 1.4, z }, vel: 0.9 });
      } catch (err) { /* never breaks the step */ }
      notice('glance');
    });
  }

  return {
    begin(L, s, net) { begin(L, s, net); dropBody(); if (typeof document !== 'undefined' && !net) markHides(); else dropMarks(); },   // online: no chase, no nooks
    end() { end(); dropBody(); dropMarks(); },
    step, scene: heldScene, saved, told, fill,
    get leg() { return leg ? { id: leg.def.id, state: leg.state, x: leg.x, y: leg.y, z: leg.z, charges: leg.charges } : null; },
    get habits() { return [...habits]; }, get prints() { return prints.filter(m => m.parent).length; }, get done() { return [...done]; }, get released() { return released; }, get def() { return def; },
    HABITS,
    __leg: () => leg, __leave: () => { if (leg) leave(leg, null); },   // tests (tests/mosshorn-chase.cjs)
  };
})();

late.register({ get storyChase() { return storyChase; } });
export { storyChase };
