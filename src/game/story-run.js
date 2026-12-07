// Moved from js/story-run.js by tools/migrate/to-modules.mjs.
import * as THREE from 'three';
import { clamp, inArea, inRect } from './helpers.js';
import { CONFIG } from './config.js';
import { STORY_ABILITY_BY_BOSS } from './data/abilities.js';
import { ENEMY_BY_ID } from './data/enemies.js';
import { ALL_LEVELS } from './data/levels.js';
import { ES, PS } from './states.js';
import { SYSTEM_KEYS, keyLabel, usingPad } from './input.js';
import { events } from './events.js';
import { world } from './world.js';
import { stage } from './scene.js';
import { lineBlocked } from './character.js';
import { storyAbilitiesOf } from './player.ts';
import { Enemy } from './enemy.ts';
import { VIS } from './visuals.js';
import { $, hud } from './hud.js';
import { Game } from './game.js';
import { storyCutscene } from './story-cutscene.js';
import { storyRank, storyResult } from './story-result.js';
import { storyChart } from './story-chart.js';
import { late } from './late.js';
// ============================================================================
// The Story frame (PLAN S2): Story's menu, room checkpoints, the result, the doors to the next boss, cutscenes
// ============================================================================
// A Story run plays levels that carry a `story` block (Gull Rock, then Corvel; js/levels/story-greybox.js for the tests).
// It is the title's Story since pass 262 and stands apart from the old Story (js/story.js, the Ashmere road, now only in
// Practice and the Test Grounds): its own save (CONFIG.storyRun.saveKey), no bonfires, no levelling.
// - The checkpoints are lanterns (pass 409, a zone's `lantern`, js/world.js levelLanterns; docs/combat-freeflow.md): lit
//   or rested at with the interact key (Game.restAtLantern), health refills, the kills so far stay dead and the run
//   saves. A death returns the player to the last one lit at full health; the foes of rooms won since stand at their
//   posts again. Nothing else refills health: no flasks, no refill as a zone is won (CONFIG.rally heals by fighting).
// - When the level's last zone falls the clock stops and, after a beat, the result shows (js/story-result.js) on a finale or an
//   online party only; a linear Story level (pass 484) goes straight on to its next island with no scorecard. Closing
//   it opens the level's doors, each named for the boss of the level it leads to; walking into one loads that level.
// - Cutscenes (js/story-cutscene.js) play at the level's start (`at: 'start'`), the first time the player walks into
//   their `trigger`, or when the last zone falls, before the result (`at: 'end'`); the world holds while one plays. A
//   cutscene's `figures` ([{ enemy, at: [x, y, z], yaw }]) stand in it while it plays and are gone after (pass 217: Gemini
//   on the gate tower, watching).
// - Linear Story (pass 481): a level's next island is its first door (`story.doors[0]`); the instant its last zone falls the
//   next island starts preloading (`preloadNext`, readable as `storyRun.preload`), and once the result closes the level's
//   `sail` scene plays (or a plain fade, with no sail) and the next island loads. No chart, no walk back to the helm or
//   the doors. A finale (no next island) and an online party keep the doors and the helm (below).
// - A level with a `helm` (PLAN S4: your ship at the dock in place of doors): once the result is closed, stepping onto the
//   helm opens the chart (js/story-chart.js) of the islands in reach, the level's doors; Set sail plays the level's `sail`
//   scene, its ship (`sail.ship`, js/sea-dress.js draws it) and the player on it moving `sail.distance` m along its bow,
//   then the chosen island loads. Not yet closes the chart until the player steps off the helm and back on.
// - A level with `skip` (level 0, the tutorial island, PLAN S4c): pause and a button on screen go straight to that level.
//   `result: false`: no result screen; the way on opens as the last zone falls.
// Game.update asks `step` first each fixed step: true while a cutscene, the result or a door's fade holds the world.
//
// Save (version CONFIG.storyRun.saveVersion; an older one is dropped as no save, pass 262): { v, level, checkpoint: <the
//   last lantern lit: its zone's id> | null, lit: [lantern ids lit this visit] (pass 409), cleared: [placement keys],
//   chase (pass 389, optional: a level with no chase, or a save from before it, has none): { done: [leg ids], habits: [ways it saw you get away] },
//   abilities (pass 513, STORY_ABILITIES): the ids of the permanent Story abilities won (one per Story boss beaten),
//   zones: [zone ids won as of the last checkpoint, or all of them once the level is done], opened: [zone ids whose gates
//   stand open] (pass 270; a save without it opens only `zones`), played: [cutscene ids played this visit], time, damage, done, resultSeen,
//   best: { <level id>: { rank, time, damage } }, savedAt }. A save that is missing, unreadable or names something this
//   build lacks is no save (New game).
const storyRun = (() => {
  const S = () => CONFIG.storyRun;
  const levelOf = id => ALL_LEVELS.find(l => l.id === id && l.story) || null;
  let on = false, def = null;   // a Story run is being played, on this level
  let run = null;               // this visit: { time, damage, checkpoint, zones (won as of it), played, done, doneFor, resultSeen, result }
  let body = null, lastHp = 0;  // the body whose health is watched for damage taken, and its health a step ago
  let leaving = null;           // a door walked into: { door, t }
  let sailing = null;           // the sail scene playing: { door, t, len, ship, distance, offset, x, z, fwd }
  let helmOff = false;          // the chart was closed: the helm waits until the player steps off it
  let departing = null;         // (pass 481) linear Story: the next island's door, the way on once the result closes
  let preload = null;           // (pass 481) the next island, loading from the boss's fall: { id, state, done, of }
  let data = null, status = 'none', storageOk = true, restoring = false;
  let menuBack = 'main';
  // Online (PLAN S7, friends as the crew): the lobby's simulation owns the level (js/lobby-sim.js), so this frame keeps the
  // clock, the damage, the checkpoints it is told of, the result and the doors, and leaves the rest to it: no save (the
  // party's progress is the session's), no cutscene (the world cannot hold for one player), and a door asks the server.
  let online = false, doorAsked = null;
  let draft = false;   // a level played from Practice ("Corvel, draft"): the Story's save is never touched

  // ---- storage, every access wrapped -------------------------------------------------------------------------------
  const strs = a => Array.isArray(a) && a.every(s => typeof s === 'string');
  const finite = v => typeof v === 'number' && Number.isFinite(v) && v >= 0;
  function check(d) {
    if (!d || typeof d !== 'object' || d.v !== S().saveVersion) return null;
    const L = levelOf(d.level);
    if (!L) return null;
    // A lantern that is one no longer (a level's lanterns moved): the last lit one that still is, else the level's start.
    // The save stays.
    const lantern = id => L.gated.some(z => z.id === id && z.lantern);
    if (!strs(d.lit)) return null;
    d.lit = d.lit.filter(lantern);
    if (typeof d.checkpoint === 'string' && !lantern(d.checkpoint)) d.checkpoint = d.lit.length ? d.lit[d.lit.length - 1] : null;
    if (d.checkpoint !== null && !(typeof d.checkpoint === 'string' && lantern(d.checkpoint))) return null;
    if (d.chase !== undefined && !(d.chase && strs(d.chase.done) && strs(d.chase.habits))) return null;   // (pass 389) the chase's legs run and habits seen
    if (![d.cleared, d.zones, d.played].every(strs) || !finite(d.time) || !finite(d.damage) || (d.opened !== undefined && !strs(d.opened))) return null;
    if (typeof d.done !== 'boolean' || typeof d.resultSeen !== 'boolean' || !d.best || typeof d.best !== 'object') return null;
    if (d.abilities !== undefined && !strs(d.abilities)) return null;
    d.abilities = storyAbilitiesOf(d.abilities).map(b => b.id);   // (pass 513) only ids this build has, each once
    return d;
  }
  function load() {
    let raw = null;
    try { raw = localStorage.getItem(S().saveKey); } catch (err) { storageOk = false; }
    if (raw === null) { data = null; status = 'none'; return; }
    let parsed = null;
    try { parsed = JSON.parse(raw); } catch (err) { parsed = null; }
    // (pass 409) A version 2 save (checkpoints, before the lanterns) carries on: its checkpoint is its one lantern lit if it
    // is one now (the zone ids stayed), else check() sends it to the level's start, its won rooms kept.
    if (parsed && typeof parsed === 'object' && parsed.v === 2 && S().saveVersion >= 3) {
      parsed.lit = typeof parsed.checkpoint === 'string' ? [parsed.checkpoint] : []; parsed.v = 3;
    }
    // (pass 513) A version 3 save (before the Story abilities) carries on with none won.
    if (parsed && typeof parsed === 'object' && parsed.v === 3 && S().saveVersion === 4) { parsed.abilities = []; parsed.v = 4; }
    // A save from an older version (the greybox frame's, before the pirate story took the title) is dropped: no save.
    if (parsed && typeof parsed === 'object' && typeof parsed.v === 'number' && parsed.v < S().saveVersion) { erase(); return; }
    data = check(parsed); status = data ? 'ok' : 'broken';
  }
  function write() {
    try { localStorage.setItem(S().saveKey, JSON.stringify(data)); storageOk = true; return true; }
    catch (err) { storageOk = false; return false; }
  }
  function erase() { try { localStorage.removeItem(S().saveKey); } catch (err) { storageOk = false; } data = null; status = 'none'; }
  function save() {
    if (!active() || restoring || online || draft) return false;
    data = {
      v: S().saveVersion, level: def.id, checkpoint: run.checkpoint, lit: [...run.lit],
      // (pass 270) The zones won as of the last checkpoint, not every open gate: a zone won past it comes back on a reload
      // as it does on a death, its gate open and its fighters at their posts, so a reload never skips a fight a death would not.
      cleared: [...Game.cleared], zones: run.done ? openZones() : run.zones, opened: openZones(), played: [...run.played],
      time: run.time, damage: run.damage, done: run.done, resultSeen: run.resultSeen, chase: late.storyChase.saved(),
      best: data ? data.best : {}, abilities: data ? data.abilities : [], savedAt: Date.now(),
    };
    status = 'ok';
    return write();
  }

  // ---- the run --------------------------------------------------------------------------------------------------------
  const openZones = () => Game.zones.filter(z => z.gate.open).map(z => z.id);
  function active() { return on && !!def && Game.kind === 'level' && Game.level === def; }
  function holding() { return active() && (storyCutscene.active || storyResult.open || storyChart.open || !!sailing || !!leaving); }
  function end() {
    if (!on) return;
    on = false; leaving = null; online = false; doorAsked = null; sailing = null; helmOff = false; draft = false; departing = null;
    storyCutscene.stop(); storyResult.hide(); storyChart.hide(); clearFigures(); skipButton(false); late.storyChase.end();
  }
  // The skip (level 0): its button shown while the player plays the level, never under a cutscene, the chart or a fade.
  const skipLevel = () => active() && !online && def.story.skip ? levelOf(def.story.skip) : null;
  let skipShown = null, skipArmed = 0;   // skipArmed: until when a first press waits for the second (below)
  function skipButton(show) {
    const el = typeof document !== 'undefined' && $('storySkip');
    if (!el || show === skipShown) return;
    skipShown = show; el.hidden = !show;
    if (show && performance.now() >= skipArmed) { const L = skipLevel(); $('storySkipKey').textContent = usingPad() ? 'Start' : keyLabel(SYSTEM_KEYS.pause); $('storySkipText').textContent = `Skip to ${L.name.split(',')[0]}`; }
  }
  function skip() {
    const L = skipLevel();
    if (!L) return false;
    const practice = draft;
    events.emit('storySkip', { from: def.id, to: L.id });
    Game.loadingFirst(L.name, L.description, () => begin(L.id, null, false, practice));
    return true;
  }
  // The button asks twice (a stray thumb by the move stick skips nothing): the first press arms it for a few seconds.
  if (typeof document !== 'undefined' && $('storySkip')) $('storySkip').onclick = () => {
    if (Game.mode !== 'play' || !skipLevel()) return;
    if (performance.now() < skipArmed) { skipArmed = 0; skip(); return; }
    skipArmed = performance.now() + 3000; $('storySkipText').textContent = typeof late.touch !== 'undefined' && late.touch.enabled ? 'Tap again to skip' : 'Click again to skip';
    setTimeout(() => { if (skipShown && performance.now() >= skipArmed) { skipShown = null; skipButton(!!skipLevel()); } }, 3100);
  };
  // Start a level of the run. `from`: a save to rebuild (Continue), else the level's start.
  function begin(id, from = null, net = false, practice = false) {
    const L = levelOf(id);
    if (!L) throw new Error(`Story: "${id}" is not a Story level.`);
    end();
    online = net; draft = practice;
    on = true; def = L; leaving = null; body = null;
    run = { time: 0, damage: 0, checkpoint: null, lit: [], zones: [], played: new Set(), done: false, doneFor: 0, resultSeen: false, result: null };
    Game.startLevel(id);
    // (pass 481) The preloaded island is the one loading (marked used); any other visit drops a preload that was never for it.
    preload = preload && preload.id === id ? { ...preload, state: 'used' } : null;
    restoring = true;
    try {
      if (from) restore(from);
      late.storyChase.begin(L, from && from.chase, net);   // (pass 389) the level's chase, if it has one
      doors.build(L);
      doors.open(run.resultSeen);   // a visit saved after its result: the doors stand open
    } finally { restoring = false; }
    // (pass 481) A linear visit saved after its result (a Continue, a reload): the way on is the sail, as it was when the result closed.
    if (from && run.resultSeen && !online && linearNext(L)) departing = linearNext(L);
    if (Game.player) Game.player.grantStoryAbilities(abilityIds());   // (pass 513) the held Story abilities on this level's body
    const opening = !from && !online && (L.story.cutscenes || []).find(c => c.at === 'start');
    if (opening) play(opening);
    save();
  }
  // Rebuild a saved visit: the won zones' gates open and their fighters gone, the kills kept, the player at the last
  // checkpoint, the clock and the damage where they stood.
  function restore(d) {
    Game.cleared = new Set(d.cleared);
    for (const z of Game.zones) {
      if (!d.zones.includes(z.id)) continue;
      z.gate.open = true; z.gate.lift = 1; z.beaten = true;
      for (const a of z.actors) a.rig.dispose();
      Game.enemies = Game.enemies.filter(e => !z.actors.includes(e)); z.actors = [];
    }
    Game.respawnEnemies();
    for (const z of Game.zones) if ((d.opened || []).includes(z.id) && !z.gate.open) { z.gate.open = true; z.gate.lift = 1; }   // won past the checkpoint: open, its fighters back
    const lit = d.lit || (d.checkpoint ? [d.checkpoint] : []);   // online (a party wipe) names only the checkpoint
    for (const b of world.bonfires) if (b.lantern && lit.includes(b.id)) b.lit = true;
    const cp = d.checkpoint && world.bonfires.find(b => b.lantern && b.id === d.checkpoint);
    if (cp) { Game.spawn = { ...cp.spawn }; Game.spawnPlayer(); }
    Object.assign(run, { time: d.time, damage: d.damage, checkpoint: d.checkpoint, lit: [...lit], zones: d.zones.filter(id => Game.zones.some(z => z.id === id)), played: new Set(d.played), done: d.done, resultSeen: d.resultSeen });
    if (d.done) run.result = { name: def.name, time: d.time, damage: d.damage, ...storyRank(d.time, d.damage, def.story.par) };
  }
  let figures = [];   // the bodies standing in cutscenes playing, gone when each ends
  function clearFigures(list = figures) {
    if (!list.length) return;
    for (const e of list) e.rig.dispose();
    Game.enemies = Game.enemies.filter(e => !list.includes(e)); figures = figures.filter(e => !list.includes(e));
  }
  // A cutscene's `cast` (pass 252, Brann's entrance): until the cutscene plays, the first fighter of that zone waits where
  // its first `move` starts (his burning ship's deck), seen but never acting; while it plays each shot's `move` carries it
  // from `from` to `to` (an `arc` m high at its middle), facing `yaw`, held in `pose` ('leap', 'crouch' or 'stand'); it
  // ends standing where the last move left it, and fights from there.
  const POSES = { leap: 'LEAP', crouch: 'LURK', stand: 'IDLE' };
  const castOf = cut => { const z = cut.cast && Game.zones.find(q => q.id === cut.cast); return z ? z.actors.find(a => a.alive()) : null; };
  function waitCasts() {
    for (const c of def.story.cutscenes || []) {
      if (!c.cast || run.played.has(c.id)) continue;
      const e = castOf(c), first = c.shots.find(s => s.move);
      if (!e) continue;
      e.offstage = true;
      if (first) toStart(e, first.move);
    }
  }
  function toStart(e, m) { e.x = e.px = m.from[0]; e.y = e.py = m.from[1]; e.z = e.pz = m.from[2]; e.yaw = e.pyaw = m.yaw; e.vx = e.vy = e.vz = 0; }
  function placeCast(e, m, k, dt) {
    const at = (i) => m.from[i] + (m.to[i] - m.from[i]) * (i === 1 ? k : k * k * (3 - 2 * k));
    e.x = at(0); e.z = at(2); e.y = at(1) + (m.arc || 0) * 4 * k * (1 - k); e.yaw = m.yaw;
    e.vx = e.vy = e.vz = 0; e.hitbox = null;
    const st = ES[POSES[m.pose || 'stand']];
    if (e.state !== st) { e.state = st; e.stateTime = 0; } else e.stateTime += dt;
  }
  function stageCast(cut, dt) {
    const e = castOf(cut), i = storyCutscene.shot;
    if (!e || i < 0) return;
    let m = null;   // this shot's move, or the last one before it (held where it ended)
    for (let j = i; j >= 0 && !m; j--) if (cut.shots[j].move) m = j === i ? cut.shots[j].move : { ...cut.shots[j].move, from: cut.shots[j].move.to, arc: 0, pose: 'stand' };
    if (!m) return;
    const s = cut.shots[i], k = s.move ? clamp(storyCutscene.shotTime / s.time, 0, 1) : 1;
    if (e.castShot !== i) { if (e.castShot >= 0 && cut.shots[e.castShot].move && cut.shots[e.castShot].move.pose === 'leap') events.emit('castLanded', { enemy: e }); e.castShot = i; }
    placeCast(e, m, k, dt);
  }
  function endCast(cut) {
    const e = castOf(cut), last = [...cut.shots].reverse().find(s => s.move);
    if (!e || !last) return;
    const m = last.move;
    if (m.pose === 'leap' && e.castShot !== -1) events.emit('castLanded', { enemy: e });
    const y = world.floorY(m.to[0], m.to[2], m.to[1] + 0.5);   // a move ending off any floor (his ship's deck) keeps its own y
    e.x = e.px = m.to[0]; e.z = e.pz = m.to[2]; e.y = e.py = Number.isFinite(y) && Math.abs(y - m.to[1]) < 1 ? y : m.to[1]; e.yaw = e.pyaw = m.yaw;
    e.vx = e.vy = e.vz = 0; e.grounded = true; e.castShot = -1; e.setState(ES.IDLE);
  }
  // (pass 341) A shot's `fall` (a share of its speed): the zone's first fighter, fallen, goes on falling through it while the
  // world holds (his death pose and fade run on his own clock), so the scene shows him go down.
  // A lantern's scene: the kneel (js/player-pose.js, PS.REST: sin over stateTime / CONFIG.rest.time) goes down during the
  // scene. The world holds, so its clock is ours: it runs to the kneel's peak (half the rest time) and holds there, since
  // past it the pose would stand back up.
  function kneelOf(cut, dt) {
    const P = Game.player;
    if (!cut.lantern || P.state !== PS.REST) return;
    P.stateTime = Math.min(P.stateTime + dt, CONFIG.rest.time / 2);
  }
  function fallOf(cut, dt) {
    const s = cut.shots[storyCutscene.shot];
    if (!s || !s.fall) return;
    const z = Game.zones.find(q => q.id === s.around), e = z && z.actors[0];
    if (e && !e.alive()) e.stateTime += dt * s.fall;
  }
  function play(cut, after) {
    run.played.add(cut.id);
    if (cut.cast) {   // in place before its first shot draws (a shot before any move holds it at the first move's start)
      const e = castOf(cut), first = cut.shots.find(s => s.move);
      if (e) { e.offstage = false; e.castShot = -1; if (first) toStart(e, first.move); }
    }
    const mine = (cut.figures || []).map(f => {
      const e = new Enemy(ENEMY_BY_ID[f.enemy], Game.spawnSpec({ spawn: { x: f.at[0], y: f.at[1], z: f.at[2], yaw: f.yaw } }, 'gated'));
      e.figure = true; return e;
    });
    storyCutscene.play(cut, { onEnd: () => { clearFigures(mine); if (cut.cast) endCast(cut); if (after) after(); } });   // a cutscene cut short ends its own figures first
    figures.push(...mine); Game.enemies.push(...mine);
  }
  // A lantern lit (Game.restAtLantern, its 'rest' event): the checkpoint, the zones won so far kept.
  function lanternRest(b) {
    run.checkpoint = b.id; run.zones = openZones();
    if (!run.lit.includes(b.id)) run.lit.push(b.id);
    events.emit('storyCheckpoint', { zone: b.id, lantern: b.id });
    // (pass 409) the lantern's own short scene, else (pass 458) the generic one: it lights as the player walks up to it,
    // so the camera glides to its flame and back. Once per lantern on this device.
    // The kneel (PS.REST, set by Game.restAtLantern) holds through the scene, its clock frozen with the world; when the
    // scene ends the kneel ends with it, so the player moves on that frame (not CONFIG.rest.time later).
    const cut = (def.story.cutscenes || []).find(c => c.lantern === b.id) || { id: 'lantern:' + b.id, lantern: b.id, shots: [lanternShot(b)] };
    if (!online && !run.played.has(cut.id)) play(cut, () => { if (Game.player.state === PS.REST) Game.player.setState(PS.IDLE); });
    save();
  }
  // (pass 458) The generic lantern scene: the camera at the player's shoulder, drifting to look at the flame as it catches.
  // Its end glides back to the play camera (js/story-cutscene.js). Tuning: CONFIG.lantern.scene (m, s).
  function lanternShot(b) {
    const P = Game.player, S = CONFIG.lantern.scene, ux = P.x - b.x, uz = P.z - b.z, l = Math.hypot(ux, uz) || 1;
    const ly = (b.y ?? P.y) + S.lamp;   // b.y: the floor under the lantern plus 1 m (js/world.js levelLanterns)
    // (pass 458, review) the camera never starts inside a wall: the side offset shrinks until the eye sees both ends clear
    const seen = q => !lineBlocked(P, { x: q[0], y: q[1], z: q[2], height: 0 }, 'all');
    let best = null;
    for (const k of [1, 0.6, 0.3, 0]) {
      const sx = -uz / l * S.side * k, sz = ux / l * S.side * k, hx = -ux / l * S.near * k, hz = -uz / l * S.near * k;   // side: to the player's flank; near: in toward the lamp
      const from = [P.x + sx, P.y + S.up, P.z + sz], to = [P.x + sx + hx, P.y + S.up - 0.4, P.z + sz + hz];
      best = { time: S.time, from, to, look: [b.x, ly, b.z] };
      if (seen(from) && seen(to)) break;
    }
    return best;
  }
  function complete() {
    if (run.done) return;
    const p = Game.player;
    if (p === body && p.hp < lastHp) { run.damage += lastHp - p.hp; lastHp = p.hp; }   // a blow taken on the killing step
    run.done = true; run.doneFor = 0;
    run.result = { name: def.name, time: run.time, damage: run.damage, ...storyRank(run.time, run.damage, def.story.par) };
    if (!online) preloadNext();   // (pass 481) the next island starts loading from the fall
    if (online || draft) return;   // a party's result is the visit's, never this save's best; a draft's is no one's
    const best = { ...(data ? data.best : {}) }, was = best[def.id];
    if (!was || run.result.score > storyRank(was.time, was.damage, def.story.par).score)
      best[def.id] = { rank: run.result.rank, time: run.time, damage: run.damage };
    // (pass 513) Beating a Story boss wins its permanent ability (STORY_ABILITY_BY_BOSS): kept in the save, told once.
    const won = STORY_ABILITY_BY_BOSS[def.story.boss], held = data ? data.abilities : [];
    const gained = won && !held.includes(won.id) ? [...held, won.id] : held;
    if (data) { data.best = best; data.abilities = gained; } else data = { best, abilities: gained };
    if (gained !== held && typeof hud !== 'undefined' && hud.toast) hud.toast(`New ability: ${won.name}, ${storyAbilityText(won)}`, CONFIG.storyRun.abilityToast);
    save();
  }
  // (pass 513) A Story ability's card line with its numbers as percentages (the save and the card read the same).
  function storyAbilityText(b) {
    return b.text.replace(/\{(\w+)\}/g, (_, k) => Math.round((b.mods[k] || 0) * 100) + '%');
  }
  // (pass 513) The Story abilities a body gets now: the held ones, on a Story level in its own save (never online, never a draft).
  function abilityIds() { return active() && !online && !draft && data ? data.abilities : []; }
  function showResult() {
    storyResult.show(run.result, () => onward());
  }
  // (pass 481) The result is closed (or there was none, a tutorial): linear Story sails on to the next island at once; a finale
  // and an online party keep the way on as it was (the wayOn glow, the doors and the helm).
  function onward() {
    run.resultSeen = true; doors.open(true);
    const next = !online && linearNext();
    if (next) departing = next; else wayOn();
    save();
  }
  // (pass 481) A level's next island: its first door (story.doors[0]) when that door names a Story level; null at the finale.
  function linearNext(L = def) {
    const d = L && L.story.doors && L.story.doors[0];
    return d && levelOf(d.to) ? d : null;
  }
  // (pass 481) The way on, linear: the level's sail scene when it has one (setSail, the ship's scene, then the island loads), else a
  // plain fade straight into the next island.
  function depart(d) {
    const ship = def.story.sail && def.harbour && def.harbour.ships.find(s => s.id === def.story.sail.ship);
    if (ship) { setSail(d); return; }
    leaving = { door: d, t: 0 }; $('fade').classList.add('show'); save(); events.emit('storyDoor', { door: d.id, to: d.to });
  }
  // (pass 481) The next island's load, from the boss's fall: a queue of small chunks of the next level's definitions, one chunk
  // per fixed step while the result and the sail play (so it never hitches the victory). The world itself is still built by
  // Game.startLevel when the player goes through. storyRun.preload reads it: { id, state: 'warming' | 'ready' | 'used', done, of }.
  const preloadWarms = [
    N => levelOf(N.id),
    N => ENEMY_BY_ID[N.story.boss] || null,
    N => (N.story.doors || []).map(d => levelOf(d.to)),
  ];
  let preloadLevel = null;   // the level the queue is for
  function preloadNext() {
    const door = linearNext(), N = door && levelOf(door.to);   // the next island's level (its door names it)
    preloadLevel = N;
    preload = N ? { id: N.id, state: 'warming', done: 0, of: preloadWarms.length } : null;
  }
  // One chunk, from step(): a failed chunk is no load (the level builds as it would), and the queue ends at 'ready'.
  function preloadStep() {
    if (!preload || preload.state !== 'warming' || !preloadLevel) return;
    try { preloadWarms[preload.done](preloadLevel); } catch (err) { /* a warm that fails is no load */ }
    const done = preload.done + 1;
    preload = { ...preload, done, state: done >= preload.of ? 'ready' : 'warming' };
  }
  // (pass 455, STORY.md "How it is told") A level won with no closing scene: the camera turns to the way on (its helm,
  // else its door) and the goal's glow stands there, as a scene's end leaves them, with no scene to stop play for.
  function wayOn() {
    const P = Game.player, St = def.story;
    if (online || !P || !P.alive() || (St.cutscenes || []).some(c => c.at === 'end')) return;
    const d = St.doors.find(q => Number.isFinite(q.x)), at = St.helm ? St.helm.at : d ? [d.x, d.z] : null;
    if (!at) return;
    const y = world.floorY(at[0], at[1], P.y + S().wayRise), goal = [at[0], (Number.isFinite(y) ? y : P.y) + VIS.storyGoal.rise, at[1]];
    const L = Game.lock;
    if (L && Math.hypot(L.x - goal[0], L.z - goal[2]) > S().goalLock) Game.setLock(null);   // as a scene's goal lets a far lock go
    Game.faceWay({ x: goal[0], z: goal[2] });
    if (typeof late.storyGoal !== 'undefined') late.storyGoal.show(goal);
  }

  // One fixed step, before the game's: true while the world holds.
  function step(game, dt) {
    if (!on) return false;
    if (!active()) { end(); return false; }
    preloadStep();   // (pass 481) one chunk of the next island's preload per step
    skipButton(!!skipLevel() && game.mode === 'play' && !holding() && !(run.done && def.story.result === false));
    if (holding()) {   // frozen as in a hit-pause: every body's last step is this one, so drawing holds still
      for (const a of game.allies()) a.savePrev(); for (const e of game.enemies) e.savePrev();
      if (!storyCutscene.active) { game.cam.prevPos.copy(game.cam.pos); game.cam.prevLook.copy(game.cam.look); }   // a cutscene moves its own camera
      if (sailing) sail(dt);
    }
    if (storyCutscene.active) {
      const cut = storyCutscene.def, going = storyCutscene.step(dt);
      if (going && cut && cut.cast && !storyCutscene.gliding) stageCast(cut, dt);   // the glide back (pass 283) holds the cast where its last shot left it
      if (going && cut && !storyCutscene.gliding) fallOf(cut, dt);
      if (going && cut && !storyCutscene.gliding) kneelOf(cut, dt);
      if (going && cut) late.storyChase.scene(cut, dt);   // (pass 389) the chase's reveal: the boss's glow-caps lighting one by one
      return true;
    }
    if (storyResult.open) { storyResult.poll(); return true; }
    if (storyChart.open) { storyChart.poll(); return true; }
    if (leaving) {
      leaving.t += dt;
      if (leaving.t >= CONFIG.nextLevel.fadeTime) {
        const to = leaving.door.to, L = levelOf(to);
        leaving = null;
        Game.loadingFirst(L.name, L.description, () => begin(to, null, false, draft));
      }
      return true;
    }
    const p = game.player;
    if (p !== body) { body = p; lastHp = p.hp; }
    else { if (p.hp < lastHp && !run.done) run.damage += lastHp - p.hp; lastHp = p.hp; }
    if (!run.done && (online || !game.worldWaiting)) run.time += dt;   // online the world never waits for this player
    if (!online) waitCasts();
    if (!online) late.storyChase.step(game, dt);   // (pass 389) the level's chase between its fights (js/story-chase.js)
    if (p.alive() && !online) for (const c of def.story.cutscenes || [])
      if (c.trigger && !run.played.has(c.id) && inArea(c.trigger, p.x, p.z)) { play(c); return true; }
    if (run.done && !run.resultSeen) {
      run.doneFor += dt;
      const fin = (def.story.cutscenes || []).find(c => c.at === 'end'), wait = fin && !online && !run.played.has(fin.id) && 'delay' in fin ? fin.delay : S().resultDelay;
      if (run.doneFor >= wait && p.alive() && p.state !== PS.EXECUTE) {   // (pass 341) a closing scene's `delay`: his fall still under way
        if (fin && !online && !run.played.has(fin.id)) { play(fin); return true; }   // the closing scene first, then the result
        // (pass 484) no S–D scorecard on a linear Story level: a tutorial (level 0) has none, and a level with a next island goes
        // straight on to it (the sail out, the load). Only a finale (no next island) or an online party still shows its result.
        if (def.story.result === false || (!online && linearNext())) onward();
        else { showResult(); return true; }
      }
    }
    if (departing && run.resultSeen && p.alive() && !sailing && !leaving) {   // (pass 481) linear: the way on, no chart
      const d = departing; departing = null; depart(d); return true;
    }
    const helm = def.story.helm;
    if (run.resultSeen && p.alive() && helm && !sailing && !leaving && (online || !linearNext())) {   // the helm: the chart of the islands in reach
      const on = inArea(helm.trigger, p.x, p.z);
      if (on && !helmOff) { openChart(); return true; }
      if (!on) helmOff = false;
    }
    if (run.resultSeen && p.alive() && online) {   // the server takes the party on (multiplayer 'start'); asked once a visit to each doorway
      const d = def.story.doors.find(d => d.trigger && inRect(d.trigger, p.x, p.z));
      if (d && doorAsked !== d.id) { doorAsked = d.id; late.multiplayer.door(d); events.emit('storyDoor', { door: d.id, to: d.to }); }
      else if (!d) doorAsked = null;
    } else if (run.resultSeen && p.alive()) for (const d of def.story.doors)
      if (d.trigger && inRect(d.trigger, p.x, p.z)) { leaving = { door: d, t: 0 }; $('fade').classList.add('show'); save(); events.emit('storyDoor', { door: d.id, to: d.to }); return true; }
    return false;
  }

  // ---- the helm, the chart and the sail out ------------------------------------------------------------------------
  function openChart() {
    const islands = def.story.doors.map(d => { const to = levelOf(d.to), boss = to && ENEMY_BY_ID[to.story.boss]; return { ...d, boss: boss ? boss.name : '' }; });
    storyChart.show(islands, def.story.chart, setSail, () => { helmOff = true; });
  }
  function setSail(d) {
    if (online) { helmOff = true; late.multiplayer.door(d); events.emit('storyDoor', { door: d.id, to: d.to }); return; }   // the server takes the party on
    const S = def.story.sail, ship = def.harbour.ships.find(s => s.id === S.ship), p = Game.player;
    sailing = { door: d, t: 0, len: storyCutscene.length(S, false), ship: S.ship, distance: S.distance, offset: 0, x: p.x, z: p.z,
      fwd: [Math.sin(ship.yaw), Math.cos(ship.yaw)], yaw: ship.yaw };
    p.yaw = ship.yaw;
    events.emit('storySail', { door: d.id, to: d.to });
    storyCutscene.play(S, { glide: false, onEnd: () => { if (!on || !sailing) return; leaving = { door: d, t: 0 }; $('fade').classList.add('show'); save(); events.emit('storyDoor', { door: d.id, to: d.to }); } });
  }
  // The ship pulls away from the dock, slowly, then faster; the player stands on her deck.
  function sail(dt) {
    const s = sailing, p = Game.player;
    s.t = Math.min(s.len, s.t + dt);
    const k = s.t / s.len;
    s.offset = s.distance * k * k;
    if (p) { p.x = s.x + s.fwd[0] * s.offset; p.z = s.z + s.fwd[1] * s.offset; p.yaw = s.yaw; }
  }

  // ---- the doors: a frame and a panel each, named for the next level's boss; lit once the result is closed ----------
  const doors = (() => {
    const DARK = 0x16171b, LIT = 0xffd9a0;
    const textures = new Map();   // one label texture per name, kept for the page's life (stages free materials, not textures)
    function label(text) {
      if (!textures.has(text)) textures.set(text, paint(text));
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: textures.get(text), transparent: true, depthWrite: false }));
      sp.scale.set(2.9, 0.72, 1);
      return sp;
    }
    function paint(text) {
      const cv = document.createElement('canvas'); cv.width = 512; cv.height = 128;
      const g = cv.getContext('2d');
      g.font = '500 54px "Palatino Linotype", Palatino, Georgia, serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.lineWidth = 8; g.strokeStyle = '#08090b'; g.strokeText(text, 256, 64);
      g.fillStyle = '#f1e9d6'; g.fillText(text, 256, 64);
      const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
      return tex;
    }
    return {
      build(L) {
        if (typeof stage === 'undefined' || !stage || !stage.group) return;
        if (!stage.storyDoors) {
          const frameMat = new THREE.MeshLambertMaterial({ color: 0x3a3c42 });
          stage.storyDoors = L.story.doors.filter(d => d.trigger).map(d => {
            const g = new THREE.Group(), y = world.floorY(d.x, d.z);
            const post = new THREE.BoxGeometry(0.45, 4.2, 0.45), lintel = new THREE.BoxGeometry(3.1, 0.5, 0.45);
            for (const sx of [-1.3, 1.3]) { const m = new THREE.Mesh(post, frameMat); m.position.set(sx, 2.1, 0); g.add(m); }
            const top = new THREE.Mesh(lintel, frameMat); top.position.set(0, 4.45, 0); g.add(top);
            const panel = new THREE.Mesh(new THREE.PlaneGeometry(2.15, 3.95), new THREE.MeshBasicMaterial({ color: DARK }));
            panel.position.set(0, 1.98, 0.05); g.add(panel);
            const to = levelOf(d.to), boss = to && ENEMY_BY_ID[to.story.boss];
            const name = label(boss ? boss.name : to ? to.name : d.to); name.position.set(0, 4.45, 0.35); g.add(name);
            g.position.set(d.x, Number.isFinite(y) ? y : 0, d.z); g.rotation.y = d.yaw;
            stage.group.add(g);
            return { id: d.id, group: g, panel, name: boss ? boss.name : '' };
          });
        }
        this.open(false);
      },
      open(lit) { for (const d of (typeof stage !== 'undefined' && stage && stage.storyDoors) || []) d.panel.material.color.setHex(lit ? LIT : DARK); },
      get list() { return (typeof stage !== 'undefined' && stage && stage.storyDoors) || []; },
    };
  })();

  // ---- the menu -------------------------------------------------------------------------------------------------------
  function screens(game) {
    const L = status === 'ok' ? levelOf(data.level) : null;
    const noSave = storageOk ? '' : ' Progress cannot be saved in this window.';
    const back = { name: 'Back', desc: '', cue: 'menuBack', go: () => game.showMenu(menuBack) };
    // Friends join as your crew (PLAN S7): the public lobby plays your level together, from its start.
    const together = typeof late.multiplayer === 'undefined' ? [] : [{ name: 'With friends', desc: '',
      go: () => { const to = levelOf(L ? L.id : S().first); late.multiplayer.playStory(to.course ? to.story.skip : to.id); } }];   // a course (level 0) is played alone: its dummies are no server's (pass 313)
    const items = status === 'ok' ? [
      { name: 'Continue', primary: true, info: true, desc: `${L.name} · ${data.checkpoint ? 'Last lantern' : 'Level start'}${noSave}`,
        go: () => game.loadingFirst(L.name, L.description, () => api.resume()) },
      { name: 'New game', desc: '', go: () => game.showMenu('storyRunConfirm') },
      ...together, back,
    ] : [
      { name: 'Begin', primary: true, info: true, desc: (status === 'broken' ? 'The save could not be loaded. Begin a new game.' : '') + noSave, go: () => api.newGame() },
      ...together, back,
    ];
    return {
      // Story's menu (PLAN S2b, direction A): its own scene behind (js/lobby-scene.js), the one action at the head of a low
      // column, Back in the footer, as Boss Rush's lobby mirrors it.
      storyRun: { title: 'Story', layout: 'mode', party: true, back: menuBack, items },
      storyRunConfirm: { title: 'New game?', layout: 'mode', notice: 'Your saved game will be replaced.', back: 'storyRun', items: [
        { name: 'Cancel', desc: '', cue: 'menuBack', go: () => game.showMenu('storyRun') },
        { name: 'New game', desc: '', go: () => api.newGame() }] },
    };
  }

  events.on('rest', d => { if (active() && d.lantern) lanternRest(d.lantern); });
  events.on('levelComplete', () => { if (active()) complete(); });
  // Pause and back under a cutscene or the result: the HUD stays hidden (Game.resume shows it).
  events.on('resume', () => { if (active() && (storyCutscene.active || storyResult.open || storyChart.open)) hud.root.classList.add('hidden'); });
  events.on('respawn', () => { if (active()) body = null; });
  const autosave = () => { if (active() && Game.player && Game.player.alive() && !leaving) save(); };
  window.addEventListener('pagehide', autosave);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') autosave(); });

  const api = {
    step, screens, begin, end, active, holding, save, load, erase, storyRank, skip,
    get skipTo() { return skipLevel(); },   // level 0's skip: the level it goes to, while it can be taken
    abilityIds,   // (pass 513) the Story abilities the body on this level gets (Game.spawnPlayer)
    get preload() { return preload; },      // (pass 481) the next island loading from the boss's fall, or null (a finale, none yet)
    linearNext: () => linearNext(),         // (pass 481) the next island's door of the level being played, or null
    get run() { return run; }, get data() { return data; }, get status() { return status; }, get doors() { return doors.list; },
    // The ship sailing out (js/sea-dress.js draws it there): { ship, offset } or null.
    get sail() { return sailing; },   // { ship, offset, ... }: read, never written, by the drawing
    // The Story menu, opened from the title's Story or the Test Grounds; Back returns there.
    open(game, from = 'main') { menuBack = from; load(); game.showMenu('storyRun'); },
    // Practice's "Corvel, draft" (PLAN S4): level `id` in the Story's frame, played through without saving.
    draft(id) { const L = levelOf(id); Game.loadingFirst(L.name, L.description, () => begin(id, null, false, true)); },
    // The run ends where it stands (the level stays loaded): no result, sail or way on after it (the camera walk's setup).
    stop() { if (on) end(); },
    newGame() { erase(); const L = levelOf(S().first); Game.loadingFirst(L.name, L.description, () => begin(L.id)); },
    resume() { load(); if (status !== 'ok') { Game.showMenu('storyRun'); return; } begin(data.level, data); },
    // Pause's Quit to title: saved first, Continue brings the player back to the last cleared room.
    quit() { save(); end(); Game.reset(); Game.showMenu('main'); },
    // Story with friends (PLAN S7, js/multiplayer.js): level `id` as the session started it, `from` the progress it kept
    // (a party wipe: { zones, cleared, checkpoint }); the same level again keeps this visit's clock and damage.
    beginOnline(id, from) {
      const prev = on && online && def && def.id === id ? run : null;
      const d = from ? { zones: from.zones, cleared: from.cleared, checkpoint: from.checkpoint, time: prev ? prev.time : 0, damage: prev ? prev.damage : 0,
        played: [], done: false, resultSeen: false } : null;
      begin(id, d, true);
    },
    // The session's body, spawned after the level was built: its damage watched from here.
    respawned() { body = null; },
    get online() { return active() && online; },
  };
  load();
  return api;
})();

late.register({ get storyRun() { return storyRun; } });
export { storyRun };
