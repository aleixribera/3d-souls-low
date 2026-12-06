'use strict';
// The fresh player's level 1 (pass 338, docs/level1-rebuild.md): a new save played the way Aleix will in the morning, at
// desktop size (1280x720), keyboard only, in the real page (headless Edge, Normal):
//   the title by keys (Story, Begin), Gull Rock's opening, every tutorial step (idle first: the step must wait for the
//   move, then done through the player's own keys by the course driver), the boat, the helm, Set sail; then the whole of
//   Corvel with no teleport: the player walks the way (the stick held toward the next point of a path planned on the
//   walkable floor, A* as tools/camera-walk.cjs), and every fight that wakes is fought by the test bot on the player's
//   hands (as tools/corvel-play.cjs); a death goes back to the checkpoint and walks in again. To Brann's fall and the result.
// The game runs on the test clock (stepped at 60 Hz, as the in-page tests do): the same game, and no frame is lost to load.
// A frame at every beat: docs/scorecard/now/fresh-<nn>-<beat>.jpg, and a log (fresh-play.txt) of what a new player meets:
//   stuck     no progress along the way for 4 s (the player is moved on to the path's next point, and it is said)
//   fall      below the level's killY, or a death with no foe awake
//   fights    each fight's size (foes awake at once at its peak) and time; settled by script past its limit (said so)
//   quiet     the seconds walked between one fight's end and the next one's start (an empty stretch is a long one)
//   overlap   two visible pieces of on-screen text whose boxes cross, at each frame
//   respawn   at the first checkpoint after the first fight past it: a death there brings back its foes, not the ones before
//   errors    page errors and console errors
//   foe sense (pass 457) foes noticing late, idle while a friend is hit, popping in (tools/foe-sense.js), in foe-sense-<level>.json
// Exit 1 on a failed step or a page error.
// Any Story level (pass 366, PLAN S5): --level=<id> plays that level from its start as a draft (Practice's frame, no save),
// walked and fought the same way to its boss's fall and the result; the goals are each fight's first foe's post. Without --level (or with the level the tutorial's helm sails to), the new save
// above: the title, the tutorial level (the one with a `course`), its helm, Set sail, and the level it sails to.
// Usage: node tools/browser-lock.cjs run <pass> -- node tools/fresh-play.cjs [--level=<id>] [--no-death] [--limit=<s per fight>]
//   [--pass-by] (pass 457) lanterns are never walked to, only lit when the walk passes one (note 6's check; pass 458: they light by themselves, no F)
//   [--draw-every=<n>] (one GPU draw in n frames between shots, default 5; 1 draws every frame)
//   [--tutorial] (pass 406) ends after the tutorial's tasks and its boat scene (lock-on and its --unlocked went in pass
//   408); each task gets three frames: its card, standing ready after the 4 s idle (`-ready`), and just after the move (`-done`)
require('../tests/low-priority.cjs');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('../tests/browser.cjs');
const { createServer } = require('../server/index.cjs');

const flags = require('./level-way.cjs').args(process.argv.slice(2), ['level', 'limit', 'draw-every']), flag = n => (flags.find(f => f.startsWith(`--${n}=`)) || '').slice(n.length + 3);
const out = process.env.OUT ? path.resolve(process.env.OUT) : path.join(__dirname, '..', 'docs', 'scorecard', 'now');
const DRAW_EVERY = +flag('draw-every') || 5;   // one real draw in this many renders (1: every frame, as before pass 390)
const PASS_BY = flags.includes('--pass-by'), LIMIT = +flag('limit') || 150, forceDeath = !flags.includes('--no-death'), target = flag('level') || null;
const levelWay = require('./level-way.cjs');
const short = id => id.replace(/^[^-]+-/, '');   // a zone's or a scene's id without its level's prefix (cv-dock: dock)

// In the page: the planner, the walker and the fighter, all on the test clock.
function install() {
  const F = window.__fresh = { log: [], deaths: 0, checkpoints: [], n: 0, verbs: { zip: 0, takedown: 0 }, passBy: PASS_BY_, lanternNear: {} };
  const { sim } = __arena.tests, STEP = CONFIG.step;
  events.on('playerDeath', () => { F.deaths++; F.died = true; });
  events.on('storyCheckpoint', d => { F.checkpoints.push(d.zone); F.newCp = d.zone; });
  // (pass 390) While the run walks and fights (F.run), Game.render runs whole every 3rd step (camera, glides, HUD, effects
  // on the drawn clock) and so do the draw's own hooks (the goal's glow, the indoor blend, tracks: each steps once a
  // draw), but only one in DRAW_EVERY of those frames goes to the GPU. Every other frame (a shot, a scene, a level's
  // warm-up) is drawn. The frames took 2.75 ms a game step on the laptop (141 s of a 329 s run), 1.0 ms drawing one in
  // five. Drawing changes no game state (AGENTS.md rule 5); the bot's fights differ from run to run either way (two
  // runs of one build part within 5 s), and the checks come out the same.
  const draw = visuals.draw; let drawn = 0;
  visuals.draw = function () {
    if (!F.thin || F.drawAll || ++drawn % DRAW_EVERY_ === 0) return draw.apply(this, arguments);
    const q = this.quality(); for (const h of this.hooks.beforeDraw) h(q); for (const h of this.hooks.afterDraw) h(q);
  };
  const G = 0.5;
  F.plan = (from, to) => {   // A* over 0.5 m cells of walkable floor (tools/camera-walk.cjs)
    const p = Game.player, r = p.radius + 0.15, key = (i, j, y) => `${i},${j},${Math.round(y * 2)}`;
    const fits = (x, z, y) => { const q = { x, z, px: x, pz: z, y, py: y, radius: r, height: p.height, grounded: true }; clampToWorld(q); return Math.hypot(q.x - x, q.z - z) < 0.02; };
    const y0 = world.floorY(from[0], from[1], from[2] + 1);
    let goal = null;
    for (let rr = 0; rr <= 8 && !goal; rr++) for (let di = -rr; di <= rr && !goal; di++) for (let dj = -rr; dj <= rr && !goal; dj++) {
      if (Math.max(Math.abs(di), Math.abs(dj)) !== rr) continue;
      const i = Math.round(to[0] / G) + di, j = Math.round(to[1] / G) + dj, y = world.floorY(i * G, j * G, (to[2] ?? 40) + 1);
      if (y > -1e6 && y > world.killY + 0.3 && fits(i * G, j * G, y)) goal = [i, j];
    }
    if (!goal) return null;
    const start = { i: Math.round(from[0] / G), j: Math.round(from[1] / G), y: y0, g: 0, prev: null };
    const h = n => Math.hypot(n.i - goal[0], n.j - goal[1]) * G, seen = new Map([[key(start.i, start.j, y0), start]]);
    const heap = [], f = n => n.g + h(n);
    const push = n => { n.f = f(n); heap.push(n); let i = heap.length - 1; while (i) { const up = (i - 1) >> 1; if (heap[up].f <= heap[i].f) break; [heap[up], heap[i]] = [heap[i], heap[up]]; i = up; } };
    const pop = () => { const top = heap[0], last = heap.pop(); if (heap.length) { heap[0] = last; let i = 0;
      for (;;) { const a = 2 * i + 1, b = a + 1; let m = i; if (a < heap.length && heap[a].f < heap[m].f) m = a; if (b < heap.length && heap[b].f < heap[m].f) m = b; if (m === i) break; [heap[m], heap[i]] = [heap[i], heap[m]]; i = m; } } return top; };
    push(start);
    let best = null, n = 0;
    while (heap.length && n++ < 800000) {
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
  const brain = bot.create(BOT_PROFILES[0]);
  // (pass 407) within 40 m: a fight woken far off (Hushfall's hall, 240 m away, by a bell at the start) is not one the
  // player is in until its foes come; the bot stood 150 s waiting for them, then at a post for hours
  // (pass 415) and not up: unaware, or asleep on the floor (ES.DORMANT, a `slumber` foe: Hushfall's sleeping hall), as the
  // game's own wake reads it (js/game-level.js `noise.unaware`); counted awake, the hall's sleepers made a fight at landing.
  const down = e => e.in('unaware') || e.state === ES.DORMANT;
  const awake = () => Game.enemies.filter(e => e.alive() && !e.figure && !down(e) && e.zone && Math.hypot(e.x - Game.player.x, e.z - Game.player.z) < 40);
  F.awake = () => awake().length;
  // (pass 473) Starspire's reflections are real only where a lamp's beam falls on them (js/lamp-light.js). The bot chased the
  // dark ones across the floor, and out of every beam they glanced off: the ledge, the breach, the ring and the crown were
  // settled by script at 150 s. When every awake reflection is dark and none is within reach, the stick walks to a floor
  // point a lamp of its fight sweeps over (among the crowd), and holds there until the foes come into the light.
  F.lampSpot = null;
  F.beamWalk = foes => {
    const p = Game.player, wrap = a => { a %= 2 * Math.PI; return a > Math.PI ? a - 2 * Math.PI : a < -Math.PI ? a + 2 * Math.PI : a; };
    const glass = foes.filter(e => e.def.glass && !e.isBoss());
    const zone = glass.length && Game.zones.find(q => q.id === glass[0].zone);
    if (!zone || !zone.lamps || !zone.lamps.length || glass.some(e => lampLight.lit(e, Game, null))) { F.lampSpot = null; return null; }
    // a dark glass foe in reach does not stop the walk (its blows glance off, and it follows the bot into the light);
    // a solid foe in reach does: the bot fights that one from where it stands
    if (foes.some(e => !e.def.glass && !e.figure && Math.hypot(e.x - p.x, e.z - p.z) <= 3)) { F.lampSpot = null; return null; }
    const fl = glass[0].y, cx = glass.reduce((s, e) => s + e.x, 0) / glass.length, cz = glass.reduce((s, e) => s + e.z, 0) / glass.length;
    const L_ = zone.lamps.map(L => ({ L, face: L.face || 0 }));
    const lit = (x, z) => {   // a floor point of the fight's height that a beam sweeps over (the sweep's reach, and an arc's swing)
      const y = world.floorY(x, z, fl + 1);
      if (!(y > -1e6) || Math.abs(y - fl) > 0.6) return false;
      return L_.some(({ L, face }) => {
        const dx = x - L.at[0], dz = z - L.at[1], d = Math.hypot(dx, dz);
        if (d < 2 || d > L.reach - 2) return false;
        return !L.arc || Math.abs(wrap(Math.atan2(dx, dz) - face)) <= L.arc / 2 + L.width / 2;
      });
    };
    const cur = F.lampSpot;
    if (cur && cur.zone === zone.id && F.t - cur.t < 6 && cur.path && cur.path.length) {
      const P = cur.path; while (cur.k < P.length - 1 && Math.hypot(P[cur.k][0] - p.x, P[cur.k][1] - p.z) < 1.0) cur.k++;
      const q = P[cur.k], dx = q[0] - p.x, dz = q[1] - p.z, l = Math.hypot(dx, dz);
      if (cur.k === P.length - 1 && l < 0.8) return { x: 0, z: 0, has: true };   // holding in the light's way
      return { x: dx / (l || 1), z: dz / (l || 1), has: true };
    }
    const spots = [];
    for (let dx = -9; dx <= 9; dx += 1.5) for (let dz = -9; dz <= 9; dz += 1.5) {
      const x = r3(cx + dx), z = r3(cz + dz);
      if (lit(x, z)) spots.push({ x, z, d: Math.hypot(x - p.x, z - p.z) });
    }
    spots.sort((a, b) => a.d - b.d);
    for (const s of spots.slice(0, 4)) {   // the nearest four a path reaches
      const path = F.plan([p.x, p.z, p.y], [s.x, s.z, fl]);
      if (path && path.length) { F.lampSpot = { zone: zone.id, to: [s.x, s.z], path, k: 0, t: F.t }; return F.beamWalk(foes); }
    }
    F.lampSpot = null;
    return null;
  };
  const r3 = v => Math.round(v * 1000) / 1000;
  // the stick: toward the path's next point while walking, the bot's while a foe is awake
  F.stick = () => {
    const p = Game.player;
    if (F.mode === 'fight') {
      if (p.ctl !== brain.hands) p.ctl = brain.hands;
      let mv = brain.think(STEP, p, awake(), [], projectiles.live(), null).mv;
      const beam = F.beamWalk(awake()); if (beam) mv = beam;   // (pass 473) every reflection in the dark: into a lamp's light first
      // (pass 430) The freeflow verbs a player has (docs/combat-freeflow.md), which the bot of the Souls duel never used:
      // with the combo full, the stun key is the takedown on the nearest foe; a foe out of reach but within the zip's,
      // and not winding up, is leapt to by pushing toward him and attacking. Without them a crowd of Corvel's last fights
      // took the bot past its time (the fort 187 s, the Powder Monkey darting out of its reach the last minute and more).
      // Only on a step the bot chose nothing of its own (no press, no hold): a dodge or a counter it just chose stays its.
      const H = brain.hands, chose = H.held.size > 0 || ['attack', 'stun', 'dodge', 'counter', 'jump', 'heavy'].some(a => H.peek(a));
      if (p.isFree() && !chose && !beam) {   // (pass 473) while the walk to a lamp's light is on, the zip/takedown stays off
        const foes = awake().filter(e => !e.figure), dist = e => Math.hypot(e.x - p.x, e.z - p.z) - p.radius - e.radius;
        const near = foes.sort((a, b) => dist(a) - dist(b))[0];
        const coming = foes.some(e => e.state === ES.WINDUP && dist(e) < 4);
        if (near && !coming) {
          const d = dist(near), to = { x: (near.x - p.x) / (Math.hypot(near.x - p.x, near.z - p.z) || 1), z: (near.z - p.z) / (Math.hypot(near.x - p.x, near.z - p.z) || 1), has: true };
          if (p.takedownReady() && d < CONFIG.combo.far) { mv = to; brain.hands.press('stun'); F.verbs.takedown++; }
          else if (d > 2.2 && d < CONFIG.player.zip.range - 0.5 && Math.abs(near.y - p.y) < CONFIG.player.zip.levelGap) { mv = to; brain.hands.press('attack'); F.verbs.zip++; }
        }
      }
      // (pass 400) Foes that never take a step (Mosshorn's Capman, \`approach: still\`): the bot keeps its distance and waits
      // for a foe to come in, which this one never does (the grotto's and fen-centre's last Capman held the bot 150 s, settled
      // by script). A player walks up to it: when every foe awake is one of these and the nearest is out of reach, the
      // stick walks the floor's path to it (planned again every 2 s); the bot's hands still swing, block and roll.
      const all = awake(); const near = all.slice().sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z))[0];
      // (pass 407) So with a riot's foes busy with each other (riot.prey): they never come for the player, who joins in.
      const aloof = e => (e.def.moves && e.def.moves.approach && e.def.moves.approach.style === 'still') || (typeof riot !== 'undefined' && !!riot.prey(e));
      if (near && all.every(aloof) && Math.hypot(near.x - p.x, near.z - p.z) > 3.2) {
        if (!F.toStill || F.toStill.e !== near || F.t - F.toStill.t > 2) F.toStill = { e: near, t: F.t, path: F.plan([p.x, p.z, p.y], [near.x, near.z, near.y]) || [], k: 0 };
        const P = F.toStill.path; while (F.toStill.k < P.length - 1 && Math.hypot(P[F.toStill.k][0] - p.x, P[F.toStill.k][1] - p.z) < 1.0) F.toStill.k++;
        const q = P[F.toStill.k] || [near.x, near.z], dx = q[0] - p.x, dz = q[1] - p.z, l = Math.hypot(dx, dz) || 1;
        return { x: dx / l, z: dz / l, has: true };
      }
      return mv;
    }
    // (pass 407) At the post and nothing woke: a foe that wakes only to a blow (Hushfall's at prayer, asleep) is walked up
    // to and struck, as a player creeps up and strikes first (the bot stood at hf-shore's post 10,000 s).
    const k = F.poke;
    // (pass 415) asleep (ES.DORMANT) as well as at prayer: the hall's sleepers were never struck
    if (k && k.alive() && down(k) && !k.figure) {
      if (p.ctl !== brain.hands) p.ctl = brain.hands;
      brain.hands.tick(STEP);
      const dx = k.x - p.x, dz = k.z - p.z, l = Math.hypot(dx, dz) || 1;
      if (l - p.radius - k.radius > 0.9) return { x: dx / l, z: dz / l, has: true };
      p.yaw = Math.atan2(dx, dz);
      if (!brain.hands.peek('light')) brain.hands.press('light');
      return { x: 0, z: 0, has: false };
    }
    F.poke = null;
    if (p.ctl !== input) p.ctl = input;
    const P = F.path; if (!P || F.k >= P.length) return { x: 0, z: 0, has: false };
    let q = P[F.k];
    while (F.k < P.length - 1 && Math.hypot(q[0] - p.x, q[1] - p.z) < 1.0) q = P[++F.k];
    const dx = q[0] - p.x, dz = q[1] - p.z, l = Math.hypot(dx, dz) || 1;
    if (F.k === P.length - 1 && l < 0.6) { F.k = P.length; return { x: 0, z: 0, has: false }; }
    return { x: dx / l, z: dz / l, has: true };
  };
  // The next goal: the first fight not won, its first foe's post (Brann's on his deck: the gangway's scene wakes him on the way);
  // (pass 409) before it, a won room's lantern not yet lit: walked up to, where it lights by itself (pass 458: no F).
  const lanternOf = id => world.bonfires.find(b => b.lantern && b.id === id);
  F.next = () => {
    const L = Game.level;
    for (const g of L.gated) { const z = Game.zones.find(q => q.id === g.id); if (!z.gate.open) {
      const a = z.actors.find(e => e.alive()) || z.actors[0];
      // (pass 407) a live foe away from its post (a riot that drifted, a leash cut short) is walked to where it stands:
      // the bot stood at an empty post for hours (Hook Rock's gallery, Hushfall's shore)
      if (a.alive() && Math.hypot(a.x - a.home.x, a.z - a.home.z) > 4) return { id: g.id, to: [a.x, a.z, a.y] };
      return { id: g.id, to: [a.home.x, a.home.z, a.home.y || 0] }; }
      const b = g.lantern && !F.passBy && lanternOf(g.id);
      if (b && !b.lit) return { id: g.id + ' lantern', lantern: g.id, to: [b.spawn.x, b.spawn.z, b.y] }; }
    return null;
  };
  // Run up to `secs` of game; stops early on a beat: a scene starts, a fight wakes or ends, a checkpoint, a death, stuck.
  F.run = secs => { F.thin = true; try { return F.walk(secs); } finally { F.thin = false; } };
  F.walk = secs => {
    const p = Game.player, beats = [];
    for (let i = 0, n = Math.round(secs / STEP); i < n; i++) {
      const cut = storyCutscene.active, cutId = storyCutscene.id;
      sim.step(1);
      F.t = (F.t || 0) + STEP;
      if (++F.n % 3 === 0) Game.render(1, 3 * STEP);   // the camera, its glides and the HUD's timers move as drawn (every 3rd step: 20 fps)
      if (F.n % 6 === 0 && window.__sense) __sense.sample(6 * STEP);   // (pass 457) foes noticing late, idle by a struck friend, popping in (tools/foe-sense.js)
      if (storyCutscene.active && storyCutscene.id !== cutId) { beats.push({ kind: 'scene', id: storyCutscene.id }); break; }
      if (cut && !storyCutscene.active) { beats.push({ kind: 'sceneEnd', id: cutId }); break; }
      if (storyResult.open) { beats.push({ kind: 'result' }); break; }
      if (F.newCp) { beats.push({ kind: 'checkpoint', id: F.newCp }); F.newCp = null; break; }
      if (F.died) { F.died = false; beats.push({ kind: 'death', awake: F.awake(), at: [p.x, p.y, p.z].map(v => +v.toFixed(1)), fall: p.y < world.killY + 1 }); break; }
      if (storyCutscene.active) continue;
      const n2 = F.awake();
      if (F.mode !== 'fight' && n2) { F.poke = null; F.mode = 'fight'; F.fight = { t0: F.t, peak: n2, zones: [...new Set(awake().map(e => e.zone.id || e.zone))] }; beats.push({ kind: 'fight', n: n2, zones: F.fight.zones }); break; }
      if (F.mode === 'fight') {
        F.fight.peak = Math.max(F.fight.peak, n2);
        for (const e of awake()) { const id = e.zone.id || e.zone; if (!F.fight.zones.includes(id)) F.fight.zones.push(id); }
        F.calm = n2 ? 0 : (F.calm || 0) + STEP;
        if (!n2 && F.calm > 3) { F.calm = 0; const home = F.fight.zones.some(id => { const z = Game.zones.find(q => q.id === id); return z && !z.gate.open; }); F.mode = 'walk'; F.path = null; beats.push(home ? { kind: 'leash', zones: F.fight.zones, passed: Game.enemies.filter(e => e.paraded && F.fight.zones.includes(e.zone)).length } : { kind: 'fightEnd', secs: +(F.t - F.fight.t0).toFixed(0), peak: F.fight.peak, zones: F.fight.zones, passed: Game.enemies.filter(e => e.paraded && F.fight.zones.includes(e.zone)).length }); F.quiet0 = F.t; break; }
        if (n2 && !F.fight.settled && F.t - F.fight.t0 > F.limit) { F.fight.settled = true; beats.push({ kind: 'limit' }); break; }
        continue;
      }
      // walking: progress check
      if (!F.path) { const g = F.next(); if (!g) { beats.push({ kind: 'done' }); break; }
        F.goal = g; F.path = F.plan([p.x, p.z, p.y], g.to); F.k = 0; F.best = Infinity; F.still = 0;
        if (!F.path) { beats.push({ kind: 'noPath', goal: g }); break; } }
      if (F.poke) { F.still = 0; continue; }   // walking up to strike a foe that never wakes (F.stick)
      if (F.passBy) {   // (pass 457, pass 458) lanterns light by themselves as the walk passes them: no press, just note how near it came
        for (const b of world.bonfires) if (b.lantern && !b.lit) { const d = Math.hypot(b.x - p.x, b.z - p.z), m = F.lanternNear[b.id]; if (!m || d < m.d) F.lanternNear[b.id] = { d: +d.toFixed(1), at: [+p.x.toFixed(1), +p.z.toFixed(1)], from: m ? m.from : null }; if (d < 22 && !F.lanternNear[b.id].from) F.lanternNear[b.id].from = [+p.x.toFixed(1), +p.z.toFixed(1), +p.y.toFixed(1)]; }   // from: where the walk first came within sight of it (its approach frame, tools/lantern-frames.cjs)
      }
      const left = (F.path.length - F.k) + Math.hypot(F.path[Math.min(F.k, F.path.length - 1)][0] - p.x, F.path[Math.min(F.k, F.path.length - 1)][1] - p.z);
      if (left < F.best - 0.05) { F.best = left; F.still = 0; } else F.still += STEP;
      if (F.still > 4) { beats.push({ kind: 'stuck', at: [p.x, p.y, p.z].map(v => +v.toFixed(1)), goal: F.goal.id }); F.still = 0; break; }
      if (F.k >= F.path.length) {   // at the post and no fight woke: plan again (the next goal), or strike a foe that only a blow wakes
        F.path = null;
        const z = Game.zones.find(q => q.id === F.goal.id), near = z && z.actors.filter(e => e.alive() && down(e) && !e.figure)
          .sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z))[0];
        if (near && Math.hypot(near.x - p.x, near.z - p.z) < 8) F.poke = near;
      }
      if (p.y < world.killY + 0.5) { beats.push({ kind: 'fall', at: [p.x, p.y, p.z].map(v => +v.toFixed(1)) }); break; }
    }
    return beats;
  };
  // Every piece of visible on-screen text, and the pairs whose boxes cross (not one inside the other's own box tree).
  F.overlaps = () => {
    const els = [...document.querySelectorAll('body *')].filter(e => {
      if (!e.childNodes.length || ![...e.childNodes].some(n => n.nodeType === 3 && n.textContent.trim())) return false;
      const r = e.getBoundingClientRect(); if (r.width < 2 || r.height < 2 || r.bottom < 0 || r.top > innerHeight || r.right < 0 || r.left > innerWidth) return false;
      for (let v = e; v && v !== document.body; v = v.parentElement) { const s = getComputedStyle(v); if (s.display === 'none' || s.visibility === 'hidden' || +s.opacity < 0.15) return false; }
      return true;
    });
    const hits = [];
    for (let i = 0; i < els.length; i++) for (let j = i + 1; j < els.length; j++) {
      const a = els[i], b = els[j]; if (a.contains(b) || b.contains(a)) continue;
      const r = a.getBoundingClientRect(), s = b.getBoundingClientRect();
      const w = Math.min(r.right, s.right) - Math.max(r.left, s.left), h = Math.min(r.bottom, s.bottom) - Math.max(r.top, s.top);
      if (w > 4 && h > 4) hits.push(`"${a.textContent.trim().slice(0, 30)}" x "${b.textContent.trim().slice(0, 30)}"`);
    }
    return hits;
  };
}

// where the camera and the player stand (a scene's start: its glide begins at the play camera, pass 343)
const CAM = `(() => { const c = Game.cam, p = Game.player, f = v => v.toFixed(2); return 'at ' + [c.pos.x, c.pos.y, c.pos.z].map(f) + ' looking at ' + [c.look.x, c.look.y, c.look.z].map(f) + ', yaw ' + f(c.yaw) + ', player ' + [p.x, p.y, p.z].map(f); })()`;
const SECS = `(s => { const { sim } = __arena.tests; for (let i = 0, n = Math.round(s / CONFIG.step); i < n; i++) { sim.step(1); if (i % 3 === 2) Game.render(1, 3 * CONFIG.step); } })`;
(async () => {
  fs.mkdirSync(out, { recursive: true });
  for (const f of fs.readdirSync(out)) if (/^fresh-\d\d/.test(f)) fs.rmSync(path.join(out, f));
  const app = createServer({ dev: true }); await new Promise(r => app.server.listen(0, '127.0.0.1', r));
  const url = `http://127.0.0.1:${app.server.address().port}/combat-arena-3d.html#dev`;
  const browser = await chromium.launch({ ...(process.platform === 'win32' ? { channel: 'msedge' } : {}), headless: true });
  const failed = [], notes = [];
  const step = (cond, what) => { if (!cond) failed.push(what); console.log(`  ${cond ? 'ok' : 'FAIL'}: ${what}`); };
  const note = s => { notes.push(s); console.log('  ' + s); };
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 } });
  const page = await ctx.newPage(), errors = [];
  page.on('pageerror', e => errors.push(e.message.slice(0, 200)));
  page.on('console', m => { if (m.type() === 'error' && !/ERR_FAILED|favicon/.test(m.text())) errors.push('console: ' + m.text().slice(0, 200)); });
  await page.addInitScript(() => {   // a new save: nothing but the settings a first start writes (lessons on)
    if (sessionStorage.getItem('fresh')) return; sessionStorage.setItem('fresh', '1');
    localStorage.clear();
    localStorage.setItem('combat-arena-3d.settings', JSON.stringify({ graphics: 'normal', volume: 0, lessons: true }));
    localStorage.setItem('combatArena.showcase', JSON.stringify({ seen: '9.9.9', at: Date.now() }));
  });
  let nShot = 0;
  const shot = async beat => {
    const name = `fresh-${String(++nShot).padStart(2, '0')}-${beat.replace(/[^a-z0-9-]+/gi, '-')}.jpg`;
    await page.evaluate(() => { if (window.__fresh) __fresh.drawAll = true; if (Game.manualClock) Game.render(1, CONFIG.step); }); await page.waitForTimeout(120);
    await page.evaluate(() => { if (Game.manualClock) Game.render(1, CONFIG.step); });
    await page.screenshot({ path: path.join(out, name), type: 'jpeg', quality: 80 });
    await page.evaluate(() => { if (window.__fresh) __fresh.drawAll = false; });
    const ov = await page.evaluate(() => window.__fresh ? __fresh.overlaps() : []);
    if (ov.length) note(`overlap at ${name}: ${ov.slice(0, 3).join('; ')}`);
    console.log(`    frame ${name}`);
  };
  try {
    await page.goto(url); await page.waitForFunction(() => window.__arenaReady && window.__arena.tests && window.__arena.tests.course, null, { timeout: 120000 });
    // the tutorial's way: the level with a course, and where its helm sails (its first door)
    const sailsTo = await page.evaluate(() => { const T = ALL_LEVELS.find(l => l.course && l.story); return T && T.story.doors[0] ? T.story.doors[0].to : null; });
    const opening = !target || target === sailsTo;
    console.log(`Fresh player, ${opening ? 'level 1' : target} (desktop, keyboard)`);
    let here;
    if (opening) {
    await page.evaluate(() => { if (typeof showcase !== 'undefined' && showcase.running) showcase.stop(); Game.showMenu('main'); });
    await page.waitForTimeout(800); await shot('title');
    for (let i = 0; i < 8 && await page.evaluate(() => Game.menuItems[Game.selected].name) !== 'Story'; i++) await page.keyboard.press('ArrowDown');
    await page.keyboard.press('Enter');
    await page.waitForFunction(() => Game.screen === 'storyRun', null, { timeout: 15000 });
    await page.waitForTimeout(500); await shot('story-menu');
    await page.keyboard.press('Enter');
    await page.waitForFunction(() => storyRun.active() && Game.level && Game.loading <= 0, null, { timeout: 90000 });
    const first = await page.evaluate(() => ({ id: Game.level.id, name: Game.level.name })), tag = first.id.split('-')[0];
    step(true, `a new save: Story, Begin by Enter, ${first.name} loads`);
    // The test clock from here on.
    await page.evaluate(`(${install.toString().replace(/DRAW_EVERY_/g, DRAW_EVERY).replace(/PASS_BY_/g, PASS_BY)})()`);
    await page.evaluate(`window.__secs = ${SECS}`);
    await page.evaluate(() => { __arena.tests.sim.begin(); Game.loading = 0; $('loading').classList.remove('show'); });
    if (await page.evaluate(() => storyCutscene.active)) {
      await page.evaluate(() => window.__secs(2.5)); await shot(`${tag}-opening`);
      await page.evaluate(() => __arena.tests.sim.until(() => !storyCutscene.active, 20));
    }
    await page.evaluate(() => __arena.tests.sim.step(30));   // the course: the driver's own stick (sim.move) while it runs
    await shot(`${tag}-yard`);
    const ids = await page.evaluate(() => course.live());
    for (const [i, id] of ids.entries()) {
      await page.evaluate(() => window.__secs(0.8));
      const c = await page.evaluate(() => ({ title: $('lessonTitle').textContent, show: $('lesson').classList.contains('show') }));
      await page.waitForTimeout(700);   // the card's fade in (0.35 s) runs on the real clock
      await shot(`tut-${String(i + 1).padStart(2, '0')}-${id}`);
      const idle = await page.evaluate(() => { const b = course.state.step; window.__secs(4); return b === course.state.step && !course.state.done; });
      await shot(`tut-${String(i + 1).padStart(2, '0')}-${id}-ready`);
      const r = await page.evaluate(id => { if (course.state.step !== id) return { ok: false, now: course.state.step };
        const ok = __arena.tests.course.do(id); __arena.tests.sim.until(() => course.state.step !== id || course.state.over, 4); return { ok, now: course.state.over ? 'over' : course.state.step }; }, id);
      await shot(`tut-${String(i + 1).padStart(2, '0')}-${id}-done`);
      step(c.show && idle && r.ok, `tutorial ${id}: card "${c.title}", idle 4 s stays, done by the move (now ${r.now})`);
    }
    if (flags.includes('--tutorial')) { if (errors.length) step(false, 'page errors: ' + errors.join(' | ')); await browser.close(); app.server.close(); console.log(failed.length ? `FAIL: ${failed.join('; ')}` : 'ok: every tutorial task'); process.exit(failed.length ? 1 : 0); }
    // the scene the course's end plays, if any (pass 455: Gull Rock's boat has none; the camera turns to her helm)
    const boat = await page.evaluate(() => { const { sim } = __arena.tests; sim.until(() => storyCutscene.active || storyRun.run.resultSeen, 8); const got = storyCutscene.active, id = storyCutscene.id; sim.seconds(1.5); return got ? id : null; });
    if (boat) await shot(`${tag}-${short(boat)}`);
    if (boat) { await page.evaluate(() => window.__secs(2.6)); await shot(`${tag}-${short(boat)}-helm`); }   // (pass 362) close on her lit wheel
    await page.evaluate(() => { const { sim } = __arena.tests; sim.until(() => !storyCutscene.active, 10); sim.step(10); });
    await page.evaluate(() => window.__secs(1)); await page.waitForTimeout(700); await shot(`${tag}-way`);   // play again: where to go
    // to her helm: the path planned on the walkable floor (as the walk below), walked by the test's stick
    const sail = await page.evaluate(() => {
      const { sim } = __arena.tests, H = Game.level.story.helm, p = Game.player, P = __fresh.plan([p.x, p.z, p.y], [H.at[0], H.at[1]]) || [];
      for (let i = 2; i < P.length; i += 2) sim.walkTo(P[i][0], P[i][1], 0.4, 6);
      sim.walkTo(H.at[0], H.at[1], 0.4, 12);
      sim.step(4); return storyChart.open;
    });
    step(sail, 'the boat, then walked to her helm: the chart opens');
    await shot(`${tag}-chart`);
    await page.keyboard.press('Enter');
    await page.evaluate(() => { const { sim } = __arena.tests; if (!storyCutscene.active) { storyChart.choose(0); document.querySelector('#storyChart .sail').click(); } });
    await page.evaluate(id => __arena.tests.sim.until(() => Game.level.id !== id, 20), first.id);
    await page.waitForFunction(id => Game.level.id !== id, first.id, { timeout: 60000 });
    for (let i = 0; i < 300 && await page.evaluate(() => Game.loading > 0 || Game.worldWaiting); i++) await page.waitForTimeout(100);   // the real clock: the opening must not play unseen
    await page.evaluate(() => { Game.worldWaiting = false; Game.loading = 0; $('loading').classList.remove('show'); $('fade').classList.remove('show'); });
    here = await page.evaluate(() => ({ id: Game.level.id, name: Game.level.name }));
    step(here.id === sailsTo, `Set sail: ${here.name} loads`);
    } else {   // --level: that level from its start, as a draft
      await page.evaluate(() => { if (typeof showcase !== 'undefined' && showcase.running) showcase.stop(); });
      await page.evaluate(id => storyRun.draft(id), target);
      await page.waitForFunction(id => Game.level && Game.level.id === id && Game.loading <= 0, target, { timeout: 90000 });
      await page.evaluate(`(${install.toString().replace(/DRAW_EVERY_/g, DRAW_EVERY).replace(/PASS_BY_/g, PASS_BY)})()`);
      await page.evaluate(`window.__secs = ${SECS}`);
      await page.evaluate(() => { __arena.tests.sim.begin(); Game.loading = 0; $('loading').classList.remove('show'); $('fade').classList.remove('show'); });
      here = await page.evaluate(() => ({ id: Game.level.id, name: Game.level.name }));
      step(true, `${here.name} loads (a draft)`);
    }
    await levelWay.install(page);
    if (process.env.FOE_SENSE_DEAF) await page.evaluate(() => { window.__senseDeaf = true; });
    await page.addScriptTag({ path: path.join(__dirname, 'foe-sense.js') });   // (pass 457) note 5's three counts
    const fightsHere = await page.evaluate(() => __levelFights()), bossZones = fightsHere.filter(f => f.boss).map(f => f.id), lv = here.id.split('-')[0];
    const bossName = await page.evaluate(() => { const L = Game.level, id = L.story && L.story.boss; return id && ENEMY_BY_ID[id] ? ENEMY_BY_ID[id].name : 'the boss'; });

    // The level: the walker and the fighter
    await page.evaluate(lim => { Game.moveInput = __fresh.stick; __fresh.mode = 'walk'; __fresh.path = null; __fresh.limit = lim; __fresh.t = 0; }, LIMIT);
    if (await page.evaluate(() => storyCutscene.active)) {
      await page.evaluate(() => window.__secs(3)); await shot(`${lv}-landing-view`);
      await page.evaluate(() => window.__secs(4)); await shot(`${lv}-landing-view-2`);
      await page.evaluate(() => __arena.tests.sim.until(() => !storyCutscene.active, 30));
    }
    await page.evaluate(() => window.__secs(0.6)); await shot(`${lv}-landed`);
    const fights = []; let fight = null, deathForced = false, quietFrom = 0, cpFirst = null, sceneShots = 0;
    for (let guard = 0; guard < 400; guard++) {
      const beats = await page.evaluate(() => __fresh.run(30));
      const t = await page.evaluate(() => __fresh.t);
      if (!beats.length) {
        const s = await page.evaluate(() => ({ mode: __fresh.mode, goal: __fresh.goal && __fresh.goal.id, p: [Game.player.x, Game.player.y, Game.player.z].map(v => +v.toFixed(1)) }));
        console.log(`    t ${t.toFixed(0)} s: ${s.mode} toward ${s.goal} at ${s.p}`);
        continue;
      }
      let b = beats[0];
      if (b.kind === 'leash') { note(`t ${t.toFixed(0)} s: every foe of ${b.zones.join('+')} went back to its post, the fight not won (it wakes again on the next approach)${b.passed ? `; ${b.passed} of its procession got through its arch (js/parade.js)` : ''}`); fight = null; continue; }
      if (b.kind === 'scene') {
        note(`t ${t.toFixed(0)} s: scene ${b.id} starts, camera ${await page.evaluate(CAM)}`);
        await page.evaluate(() => window.__secs(0.25)); await shot(`scene-${b.id}-start`);
        await page.evaluate(() => window.__secs(1.6)); await shot(`scene-${b.id}`);
        sceneShots++;
      } else if (b.kind === 'sceneEnd') {
        console.log(`    scene ${b.id} over at ${t.toFixed(0)} s`);
      } else if (b.kind === 'fight') {
        const zoneIds = b.zones.join('+');
        note(`t ${t.toFixed(0)} s: fight ${zoneIds} wakes, ${b.n} awake; walked ${(t - quietFrom).toFixed(0)} s since the last fight's end`);
        fight = { zones: zoneIds, t0: t, shot: false };
        await page.evaluate(() => window.__secs(0.4));
        const intro = await page.evaluate(() => storyCutscene.active && storyCutscene.id);
        if (intro) {   // the fight's own scene, from you to him
          note(`t ${t.toFixed(0)} s: scene ${intro} under way, camera ${await page.evaluate(CAM)}`);
          await shot(`scene-${intro}-start`); await page.evaluate(() => window.__secs(1.6)); await shot(`scene-${intro}`);
          await page.evaluate(() => { const { sim } = __arena.tests; for (let i = 0; i < 1800 && storyCutscene.active; i++) { sim.step(1); if (i % 3 === 2) Game.render(1, 3 * CONFIG.step); } });
        }
        await page.evaluate(() => window.__secs(3));
        await shot(`fight-${b.zones.map(short).join('+')}`); fight.shot = true;
        // The checkpoint check, once: the first fight past the first checkpoint, a death mid-fight
        if (forceDeath && !deathForced && cpFirst && !b.zones.some(id => bossZones.includes(id))) {
          deathForced = true;
          const before = await page.evaluate(cp => ({ open: Game.zones.filter(z => z.gate.open).map(z => z.id), cp }), cpFirst);
          await page.evaluate(() => { const F = __fresh; F.mode = 'walk'; F.path = []; F.k = 0; Game.player.die(); });   // the stick let go
          await page.evaluate(() => __arena.tests.sim.until(() => Game.player.alive() && !storyCutscene.active, 20));
          await page.evaluate(() => window.__secs(1));
          const after = await page.evaluate(z => ({ open: Game.zones.filter(q => q.gate.open).map(q => q.id), back: Game.zones.filter(q => z.split('+').includes(q.id)).every(q => q.actors.every(a => a.alive())),
            hp: Game.player.hp === Game.player.maxHp, at: [Game.player.x, Game.player.z].map(v => +v.toFixed(0)) }), zoneIds);
          const cpAt = await page.evaluate(id => { const c = world.bonfires.find(b => b.lantern && b.id === id).spawn; return [c.x, c.z]; }, cpFirst);
          const home = Math.hypot(after.at[0] - cpAt[0], after.at[1] - cpAt[1]) < 1.5;
          const line = `a death in ${zoneIds} (past checkpoint ${cpFirst}): the fights before stay won (${after.open.length}), its foes all stand again (${after.back}), full health (${after.hp}), back at the checkpoint ${after.at} (${home})`;
          step(before.open.every(id => after.open.includes(id)) && after.back && after.hp && home, line); note(`t ${t.toFixed(0)} s: forced ${line}`);
          await page.evaluate(() => { __fresh.deaths--; }); quietFrom = await page.evaluate(() => __fresh.t);
          await shot('respawn-at-checkpoint');
          await page.evaluate(() => { __fresh.mode = 'walk'; __fresh.path = null; __fresh.died = false; });
          fight = null;
        }
      } else if (b.kind === 'fightEnd') {
        fights.push(`${b.zones.join('+')}: peak ${b.peak} awake, ${b.secs} s`);
        note(`t ${t.toFixed(0)} s: fight ${b.zones.join('+')} over in ${b.secs} s (peak ${b.peak} at once)${b.passed ? `, ${b.passed} of its procession through its arch` : ''}`);
        quietFrom = t; fight = null;
      } else if (b.kind === 'limit') {
        note(`t ${t.toFixed(0)} s: fight ${fight ? fight.zones : '?'} SETTLED by script past ${LIMIT} s`);
        await page.evaluate(() => { for (const e of Game.enemies) if (e.alive() && !e.figure && !e.in('unaware') && e.state !== ES.DORMANT && e.zone) { e.hp = 0; e.die(); } });
      } else if (b.kind === 'checkpoint') {
        const s = await page.evaluate(() => ({ hp: Game.player.hp === Game.player.maxHp }));
        note(`t ${t.toFixed(0)} s: lantern ${b.id} lit: health full ${s.hp}`);
        if (!cpFirst) cpFirst = b.id;
        await page.evaluate(() => window.__secs(0.5)); await shot(`checkpoint-${short(b.id)}`);
      } else if (b.kind === 'death') {
        note(`t ${t.toFixed(0)} s: death at ${b.at}${b.awake ? '' : ' with no foe awake'}${b.fall ? ' (a fall)' : ''}`);
        if (!b.awake || b.fall) failed.push(`death outside a fight at ${b.at}`);
        await page.evaluate(() => __arena.tests.sim.until(() => Game.player.alive() && !storyCutscene.active, 20));
        await page.evaluate(() => { __fresh.mode = 'walk'; __fresh.path = null; });
        fight = null;
      } else if (b.kind === 'stuck') {
        note(`t ${t.toFixed(0)} s: STUCK at ${b.at} toward ${b.goal}`); await shot(`stuck-${short(b.goal)}`);
        failed.push(`stuck at ${b.at}`);
        await page.evaluate(() => { const F = __fresh, q = F.path[Math.min(F.k + 4, F.path.length - 1)]; __arena.tests.sim.place(q[0], q[1], q[2] + 0.5); F.k = Math.min(F.k + 4, F.path.length - 1); });
      } else if (b.kind === 'fall') { note(`FALL at ${b.at}`); failed.push(`fall at ${b.at}`); await shot('fall'); break; }
      else if (b.kind === 'noPath') { note(`no path to ${b.goal.id}`); failed.push(`no path to ${b.goal.id}`); break; }
      else if (b.kind === 'result') { await page.evaluate(() => window.__secs(1)); await shot('win-result'); break; }
      else if (b.kind === 'done') { await page.evaluate(() => __arena.tests.sim.until(() => storyResult.open, 30)); await shot('win-result'); break; }
    }
    const res = await page.evaluate(() => ({ open: storyResult.open, r: storyRun.run.result, deaths: __fresh.deaths, t: __fresh.t, cps: __fresh.checkpoints, verbs: __fresh.verbs }));
    note(`freeflow verbs pressed by the bot: ${res.verbs.zip} zips, ${res.verbs.takedown} takedowns`);
    step(res.open, `${bossName} falls, the result: ${res.r ? `rank ${res.r.rank}, ${res.r.time.toFixed(0)} s` : 'none'}; ${res.deaths} deaths; ${res.t.toFixed(0)} s on ${here.name}; checkpoints ${res.cps.join(', ')}`);
    if (PASS_BY) {   // (pass 457) note 6: every lantern lit on the way, none looked for
      const ls = await page.evaluate(() => world.bonfires.filter(b => b.lantern).map(b => ({ id: b.id, lit: b.lit || __fresh.checkpoints.includes(b.id), near: __fresh.lanternNear[b.id] || null, post: [+b.x.toFixed(1), +b.z.toFixed(1)] })));
      const lit = ls.filter(l => l.lit).length;
      note(`lanterns lit on the way: ${lit} of ${ls.length}`);
      for (const l of ls) if (!l.lit) note(`  lantern ${l.id} missed: post ${l.post}, nearest the walk came ${l.near ? `${l.near.d} m, at ${l.near.at}` : 'never measured'}`);
      fs.writeFileSync(path.join(out, `lanterns-${here.id}.json`), JSON.stringify({ lit, of: ls.length, lanterns: ls }, null, 1));
    }
    const sense = await page.evaluate(() => window.__sense ? __sense.report() : null);
    if (sense) {   // (pass 457) note 5: a number per island, driven to none (tools/foe-sense.js)
      note(`foe sense: ${sense.late} late, ${sense.idle} idle by a struck friend, ${sense.popped} popped in`);
      for (const k of ['late', 'idle', 'popped']) for (const ev of sense.events[k]) note(`  ${k}: ${JSON.stringify(ev)}`);
      fs.writeFileSync(path.join(out, `foe-sense-${here.id}.json`), JSON.stringify(sense, null, 1));
    }
    step(!errors.length, `console clean${errors.length ? ': ' + [...new Set(errors)].join(' | ') : ''}`);
    fs.writeFileSync(path.join(out, 'fresh-play.txt'), [...notes, '', 'fights:', ...fights, '', ...failed.map(f => 'FAIL: ' + f)].join('\n') + '\n');
  } catch (e) { failed.push(e.message.split('\n')[0]); console.log('  FAIL: ' + e.stack); }
  finally { await ctx.close(); await browser.close(); app.server.close(); app.close?.(); }
  console.log(failed.length ? `fresh-play: ${failed.length} failed` : 'fresh-play: all ok');
  process.exit(failed.length ? 1 : 0);
})();
