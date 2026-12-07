// Moved from js/game.js by tools/migrate/to-modules.mjs.
import * as THREE from 'three';
import { angDiff, clamp, lerp, warnOnce } from './helpers.js';
import { CONFIG } from './config.js';
import { zoneGateOf } from './terrain.js';
import { PLAYER_DEF } from './data/player.js';
import { ENEMY_BY_ID } from './data/enemies.js';
import { ARENA } from './levels/arena.js';
import { ES, PS } from './states.js';
import { events } from './events.js';
import { makeWorld } from './world.js';
import { arenaKit } from './arena-kit.js';
import { gateBetween } from './character.js';
import { Player } from './player.ts';
import { FoeMoves } from './foe-moves.js';
import { Enemy, burnInFires, rushPace } from './enemy.ts';
import { crowd } from './crowd.js';
import { riot } from './riot.js';
import { parade } from './parade.js';
import { lampLight } from './lamp-light.js';
import { drill } from './drill.js';
import { airline } from './airline.js';
import { ringRopes } from './ring-ropes.js';
import { stormMark } from './storm-mark.js';
import { wind } from './wind.js';
import { localPause, resolveCombat, separateBodies } from './combat.js';
import { abilityPowers } from './abilities.ts';
import { late } from './late.js';
// ============================================================================
// 11. Game
// ============================================================================
const Game = {
  mode: 'menu',          // 'menu' | 'play' | 'pause'
  screen: 'main',        // menu screen: 'main' | 'story' | 'arena' | 'levels' | 'enemies' | 'bosses' | 'pause' | 'options' | ...
  kind: 'arena',         // what is being played: 'arena' (single duel) | 'level'
  level: null,           // the level (or ARENA) being played
  duelId: null, duel: null,   // arena opponent
  duelPartners: [],           // further arena opponents fought at once (online boss groups, Practice's group)
  practiceGroup: [],          // Practice: the enemy and boss ids of the group being built, in order
  practiceAdding: false,      // Practice: an opponent list is open to add to the group, not to start a fight
  graphicsLost: false, graphicsInGame: false,   // the WebGL context is gone (js/boot.js), and whether it went during play
  practiceFromGroup: false,   // Practice: the fight under way was started from the group (its pause menu goes back there)
  selected: 0,
  allies() { const a = this.player ? [this.player] : []; if (this.teacher) a.push(this.teacher); return a; },   // the sparring teacher drawn too (js/sparring.js)
  teacher: null,
  player: null, enemies: [], zones: [], renderHooks: [], timeScale: 1, hitstop: 0, localHits: true, shake: 0, shakeDur: 1, shakeAmp: 0, complete: false,
  lock: null, lockLost: 0, lockHidden: 0, restartArm: 0,
  spawn: null, deathTimer: 0,
  hazardTimers: new Map(),   // the human's hazard-floor tick clocks (Player.standInHazards)
  cleared: new Set(),    // checkpoints: keys of the enemies killed before the last rest (they stay dead until a restart)
  loading: 0,            // s the loading screen still holds the world (CONFIG.loading)
  worldWaiting: false,   // true after a start or respawn until the player moves or acts (v7.160.0)
  zoomTarget: CONFIG.zoom.default, mouseHold: 0,
  cam: { yaw: 0, pitch: 0, zoom: CONFIG.zoom.default, pos: new THREE.Vector3(), look: new THREE.Vector3(),
         prevPos: new THREE.Vector3(), prevLook: new THREE.Vector3() },

  duelWon() { return this.kind === 'arena' && !!this.duel && this.enemies.every(e => !e.alive()); },

  // ---- setup -----------------------------------------------------------------------------------
  // A placement's checkpoint key: what it is and where it stands (bonfire checkpoints remember enemies by it).
  placementKey(entry, prefix = '') {
    const at = entry.alcove ?? (entry.path ? `${entry.path.join('-')}/${entry.z}` : `${entry.x},${entry.y ?? 0},${entry.z}`);
    return `${prefix}${entry.behavior || ''}:${entry.enemy}@${at}`;
  },
  retiredRigs: [],
  flushRetired() { for (const r of this.retiredRigs) r.dispose(); this.retiredRigs.length = 0; },
  clearActors(retainPrograms = false) {
    this.flushRetired();
    const retired = [...this.allies(), ...this.enemies];
    for (const b of retired) {
      if (retainPrograms) late.scene.remove(b.rig.root, b.rig.shadow);
      else b.rig.dispose();
    }
    this.player = null; this.teacher = null; this.enemies = []; this.zones = []; this.duel = null;
    for (const p of late.particles) { p.life = 0; p.mesh.visible = false; }
    late.particleBatch.visible = false; late.particleBatch.count = 0;
    late.groundFx.clear(); late.swordTrail.clear(); late.projectiles.clear();
    return retired;
  },
  // Spawn options for a level entry: the one place placement rules live. Every placement stands on the
  // floor under it: the top-most one, or the highest at or below its `y` when it gives one.
  spawnSpec(entry, behavior) {
    const spec = this.placement(entry, behavior);
    return { ...spec, y: late.world.floorY(spec.x, spec.z, spec.y) };
  },
  placement(entry, behavior) {
    const L = this.level, V = CONFIG.level;
    const base = { behavior, notice: entry.notice ?? CONFIG.notice[behavior], leash: entry.leash ?? V.leash, homeLeash: entry.homeLeash ?? V.homeLeash, variant: entry.variant, wide: entry.wide };   // a placement may set its own notice and leashes (a boss)
    if (behavior === 'ambush' && entry.alcove) {   // an alcove's; a zone's ambusher stands at its spawn (pass 252)
      const a = L.alcoves.find(al => al.id === entry.alcove);
      return { ...base, x: a.x, z: a.side * (L.halfZ + L.alcoveDepth * V.ambushDepth), yaw: a.side > 0 ? Math.PI : 0 };
    }
    if (behavior === 'patrol') return { ...base, x: entry.path[0], y: entry.y, z: entry.z, yaw: entry.yaw ?? Math.PI / 2, path: entry.path };
    if (behavior === 'gated') return { ...base, ...entry.spawn };
    return { ...base, x: entry.x, y: entry.y, z: entry.z, yaw: entry.yaw };
  },
  makeEnemies() {
    abilityPowers.reset();   // a new set of enemies: no power still striking, every cooldown and once-a-fight ready
    if (this.kind === 'bossBattle') return late.bossBattle.spawn(this);
    if (this.kind === 'arena') {
      const s = this.level.enemyStart, ids = [this.duelId, ...this.duelPartners];
      // A group stands in a line across the arena, `groupSpacing` apart, kept within `groupWidth`.
      const L = this.level, n = ids.length, gap = n > 1 ? Math.min(L.groupSpacing ?? ARENA.groupSpacing, (L.groupWidth ?? ARENA.groupWidth) / (n - 1)) : 0;
      const list = ids.map((id, i) => {
        const z = s.z + (i - (n - 1) / 2) * gap;
        return new Enemy(ENEMY_BY_ID[id], { ...s, z, y: late.world.floorY(s.x, z, s.y), behavior: 'arena', notice: CONFIG.notice.arena });
      });
      this.duel = list[0];
      for (const e of list) e.kin = list;   // a pair of bosses fought together waits on each other (an `alone` phase)
      if (this.practiceWon > 0) for (const e of list) if (e.isBoss()) e.pace = rushPace(this.practiceWon);   // Practice's Speed
      return list;
    }
    // A dispersed enemy tied to a zone (`zone`) is not brought back once that zone's gate is open: its area is won.
    const won = s => s.zone && this.zones.some(z => z.id === s.zone && z.gate.open);
    return this.level.dispersed.map(s => [s, this.placementKey(s)]).filter(([s, key]) => !won(s) && !this.cleared.has(key))
      .map(([s, key]) => this.onRoad(new Enemy(ENEMY_BY_ID[s.enemy], { ...this.spawnSpec(s, s.behavior), zone: s.zone, key })));
  },
  // Full restart of the current fight or level.
  reset() {
    if (this.kind === 'bossBattle') late.bossBattle.reset();
    late.bells.reset();   // (review, pass 391) a level started again: its bells hang quiet, bound to its new zones
    if (typeof late.groundHeat !== 'undefined') late.groundHeat.reset();   // (pass 437) the ground cool again
    wind.reset(this.kind === 'level' ? this.level : null);   // (review, pass 432) and its wind from its first calm
    if (typeof lampLight !== 'undefined') lampLight.reset();   // (pass 447) its lamps from their first bearing (js/lamp-light.js)
    // Keep the old materials alive only until the replacement rigs are prepared: disposing them first evicts
    // their shared WebGL programs and makes retries compile the same shaders again. Nothing survives this load.
    const retired = this.clearActors(true);
    // A build outside a loading screen's deferred one (js/game-menus.js loadingFirst) cannot wait for the texture
    // workers: anything still baking for an earlier one (the boot's effect pools) is finished here first.
    if (typeof late.TEXLIB !== 'undefined' && !late.TEXLIB.deferring()) late.TEXLIB.settle();
    try {
      late.input.pressed.clear();
      this.hitstop = 0; this.shake = 0; this.complete = false; this.deathTimer = 0; this.restartArm = 0; this.nextTimer = 0;
      late.$('fade').classList.remove('show');   // fades back in after a level transition
      this.setLock(null); crowd.reset(); if (typeof riot !== 'undefined') riot.reset(); if (typeof stormMark !== 'undefined') stormMark.reset(this); if (typeof ringRopes !== 'undefined') ringRopes.reset(this); this.cleared = new Set(); this.hazardTimers = new Map();
      const def = this.level;
      late.world = makeWorld(def, late.loadStage(def));
      const start = def.playerStart || def.start;
      this.spawn = { x: start.x, y: start.y, z: start.z, yaw: start.yaw };
      // A zone fights one enemy (`enemy` + `spawn`) or several (`enemies`); `members` lists them either way.
      this.zones = this.kind !== 'level' ? [] : (def.gated || []).map(g => ({ ...g, members: g.enemies || [{ enemy: g.enemy, spawn: g.spawn }],
        spawned: false, actors: [], gate: zoneGateOf(late.world.gates, g) }));   // a duel on a level fights no zones
      this.spawnPlayer();
      late.hud.reset(this);
      late.finale.reset(this);   // the last level's own script (js/finale.js): nothing on other levels
      if (typeof late.lessons !== 'undefined') late.lessons.reset(this);   // the level's lesson cards (js/lessons.js; not on the server)
      if (typeof late.sparring !== 'undefined') late.sparring.reset(this);   // the sparring ring's teacher and drills (js/sparring.js)
      if (typeof late.course !== 'undefined') late.course.reset(this);   // level 0's course on its dummies (js/course.js)
      this.enemies = this.makeEnemies();
      if (this.kind === 'bossBattle') this.updateCamera(0, true);
      if (this.kind === 'level') for (const z of this.zones) this.spawnZone(z);
      // The player's see-through twins (js/player-xray.js) are made now, not at the first drawn frame, so warm-up compiles
      // their shader: it compiled the first time a wall covered the player (pass 301, a 117-150 ms frame on the laptop).
      if (typeof late.playerXray !== 'undefined') late.playerXray.sync(this);
      this.settleSleep();
      late.visuals.warmUp(this.cam);   // include enemies: prepare their shadows and materials behind the loading screen
    } finally { for (const b of retired) b.rig.dispose(); }
  },
  // The player's kit made of the given abilities `ids`. `only`: a gift mid-level, its key alone filled and the body's
  // health where it is; without it a fresh body, every key full.
  giveKit(ids, only) {
    const p = this.player, hp = p.hp;
    p.grantAbilities(ids);
    if (only) p.hp = p.lastHp = Math.min(hp, p.maxHp);
    for (const key in p.kit.pressed) if (!only || key === only) p.perk.charge[key] = p.kit.pressed[key].v.charge;
  },
  // A fresh player at the respawn point: full health and full flasks, after a death too.
  spawnPlayer() {
    if (this.player) this.player.rig.dispose();
    const s = this.spawn, y = late.world.floorY(s.x, s.z, s.y);
    this.player = new Player(PLAYER_DEF, s.x, s.z, s.yaw, Number.isFinite(y) ? y : 0);
    // (pass 513) a fresh Story body (start or respawn) gets the Story abilities won so far; the only fresh body for Story.
    if (typeof late.storyRun !== 'undefined') this.player.grantStoryAbilities(late.storyRun.abilityIds());
    this.deathTimer = 0; this.hitstop = 0; this.hazardTimers.clear();   // a new body: no death sequence or hit-pause carries over
    // the sparring ring runs at once: its teacher shows each drill before the player does it
    this.worldWaiting = this.kind !== 'bossBattle' && !(this.kind === 'level' && this.level && this.level.sparring);
    if (this.worldWaiting) late.input.clear();
    this.cam.yaw = this.player.yaw;
    this.updateCamera(0, true);
    late.canvas.classList.remove('dying');
  },

  // ---- bonfires, death -------------------------------------------------------------------------
  // A bonfire with `litBy` (a zone id) is cold and unusable until that zone is won.
  bonfireLit(b) {
    if (b.lantern || !b.litBy) return true;   // a lantern (pass 409) is lit by resting at it: usable either way
    const z = this.zones.find(q => q.id === b.litBy);
    return !!z && z.gate.open;
  },
  // A lantern is never rested at or prompted for: it lights by itself (pass 458, passLantern).
  nearBonfire() {
    const p = this.player;
    return late.world.bonfires.find(b => !b.lantern && this.bonfireLit(b) && Math.hypot(b.x - p.x, b.z - p.z) < CONFIG.rest.range
      && Math.abs(late.world.floorY(b.x, b.z, b.y) - p.y) < CONFIG.height.reach) || null;
  },
  // The bonfire the player could rest at right now, or null (none near, or an enemy is closing in).
  canRest() {
    const p = this.player, b = this.nearBonfire();
    if (!b) return null;
    const threatened = this.enemies.some(e => !e.training && e.alive() && e.awake() && !e.in('unaware') &&
      Math.hypot(e.x - p.x, e.z - p.z) < CONFIG.rest.blockRange && !gateBetween(e, p));
    return threatened ? null : b;
  },
  // Rest: the bonfire, when it can be used.
  restWins() { return !!this.canRest(); },
  tryRest() {
    const p = this.player, b = this.canRest();
    if (!b || !p.isFree()) return;
    if (typeof late.multiplayer !== 'undefined' && late.multiplayer.active()) return;   // online is Boss Rush: no bonfires
    p.hp = p.maxHp; p.vx = p.vz = 0;
    p.setState(PS.REST);
    p.refillItems();
    const off = CONFIG.rest.respawnOffset;
    this.spawn = b.spawn ? { ...b.spawn }
      : { x: b.x + (b.x > p.x ? -off : off), z: b.z, yaw: this.level.start ? this.level.start.yaw : p.yaw };
    for (const e of this.enemies) if (!e.alive() && e.key) this.cleared.add(e.key);   // a checkpoint: everything beaten so far stays beaten
    this.respawnEnemies();
    this.setLock(null);
    late.hud.showRested();
    events.emit('rest', { bonfire: b });
  },
  // A lantern (pass 409, CONFIG.lantern): lit, health full, and it is where a death brings the player back; the kills so
  // far stay down. Nothing comes back to life (no respawn as a bonfire's): its zone's fight is just won. The Story frame
  // keeps the checkpoint and the save (js/story-run.js, the 'rest' event, which plays its scene once); online the server
  // keeps the party's (js/lobby-sim.js), and this only heals this body.
  // (pass 458, Aleix 2026-12-06: "Make the lanterns not interactible with f ... an animation and cutscene auto-happens when
  // the player beats that zone's enemies and he would naturally go to the lantern") A lantern is never lit by F: it lights
  // by itself once its zone is clear (lanternClear) and the player walks up to it (within CONFIG.lantern.pass m, on its
  // floor, with no foe on him). Alone only (online keeps its own).
  passLantern() {
    const p = this.player;
    if (this.kind !== 'level' || !p.alive() || !p.isFree() || (typeof late.multiplayer !== 'undefined' && late.multiplayer.active())) return;
    const R = CONFIG.lantern.pass;
    for (const b of late.world.bonfires) {
      if (!b.lantern || b.lit || Math.hypot(b.x - p.x, b.z - p.z) > R || Math.abs(late.world.floorY(b.x, b.z, b.y) - p.y) >= CONFIG.height.reach) continue;
      if (!this.lanternClear(b)) return;
      if (this.enemies.some(e => !e.training && e.alive() && e.awake() && !e.in('unaware') && Math.hypot(e.x - p.x, e.z - p.z) < CONFIG.rest.blockRange && !gateBetween(e, p))) return;
      this.restAtLantern(p, b);
      return;
    }
  },
  // Its zone is won: the gate open, or no foe of the zone alive. A zone with no foes at all is clear from the start.
  lanternClear(b) {
    const z = this.zones.find(q => q.id === b.id);
    if (!z || !z.members.length || z.gate.open) return true;
    return z.spawned && !z.actors.some(a => a.alive());
  },
  restAtLantern(p, b) {
    p.refill();
    b.lit = true;
    // (pass 458, review) the player stops, turns to the lamp and holds the rest pose while its flare and scene play
    p.vx = p.vz = p.kx = p.kz = 0;
    p.yaw = Math.atan2(b.x - p.x, b.z - p.z);
    p.setState(PS.REST);
    if (!(typeof late.multiplayer !== 'undefined' && late.multiplayer.active())) {
      this.spawn = { ...b.spawn };
      for (const e of this.enemies) if (!e.alive() && e.key && !e.bandMark) this.cleared.add(e.key);   // (pass 440) a band place is never beaten: who fills it is its mark's (js/parade.js)
    }
    late.hud.showRested('LANTERN LIT');
    events.emit('rest', { bonfire: b, lantern: b, first: true });
  },
  // Rest or death: every enemy returns at full HP except those killed before the last rest (`cleared`: confirmed at a
  // bonfire) and beaten bosses (a boss stays beaten; v5.1). A won zone's gate stays open, but its other fighters killed
  // since the last rest stand at their posts again: a bonfire is a checkpoint, not a pile of accumulated kills.
  respawnEnemies() {
    const beatenBoss = a => !a.alive() && a.isBoss();
    const keep = new Set(this.zones.filter(z => z.gate.open).flatMap(z => z.actors.filter(beatenBoss)));
    if (typeof parade !== 'undefined') for (const e of this.enemies) if (e.bandMark && !e.alive()) parade.fell(this, e);   // (pass 440) a bandsman who fell as the player did leaves the band too
    // The old bodies leave the scene now but are disposed after the next draw (flushRetired), once the new ones hold
    // their shared shader programs: disposed first, those programs would be deleted and compiled again (a hitch).
    for (const e of this.enemies) if (!keep.has(e)) { late.scene.remove(e.rig.root, e.rig.shadow); this.retiredRigs.push(e.rig); }
    this.enemies = [...keep, ...this.makeEnemies()];
    late.bells.reset();   // (pass 391) the bells hang quiet again
    if (typeof late.groundHeat !== 'undefined') late.groundHeat.reset();   // (pass 437) the ground cool again
    for (const z of this.zones) { const kept = z.actors.filter(a => keep.has(a)); z.actors = []; this.spawnZone(z, kept); }
    arenaKit.reset(late.world);   // the arena kit's shifts start over with the fight (js/arena-kit.js)
    this.settleSleep();
  },
  // Zone enemies stand at their posts from the start (visible down the hall), and wait there until they notice the player.
  // kept: beaten bosses of the zone that stay as they are (respawnEnemies).
  spawnZone(z, kept = []) {
    z.spawned = true; z.fight = null;   // its fight starts over (zoneFighter)
    // (pass 440) a band's places (js/parade.js) stand empty until the player reaches the fight (spawnBand): whoever got
    // through by then. A foe brought back here is no longer through: its band mark goes.
    z.bandDue = z.members.some(m => m.band);
    const fresh = this.zoneEnemies(z, z.members.filter(m => !m.band), kept);
    for (const e of fresh) this.cleared.delete(`band:${e.key}|${e.def.id}`);
    z.actors = [...kept, ...fresh];
    for (const a of z.actors) a.kin = z.actors;   // its zone's fighters: an `alone` boss phase waits for the rest to fall
    z.beaten = z.members.length > 0 && fresh.length === 0;   // every member beaten (before a rest, or a boss): its gate opens
    this.enemies.push(...fresh);
  },
  zoneEnemies(z, members, kept = []) {
    return members.map(m => [m, this.placementKey({ ...m, ...m.spawn }, z.id + '/')])
      .filter(([, key]) => !this.cleared.has(key) && !kept.some(a => a.key === key))
      .map(([m, key]) => this.onRoad(new Enemy(ENEMY_BY_ID[m.enemy], { ...this.spawnSpec({ ...m, ...m.spawn }, m.behavior || 'gated'), zone: z.id, key, boss: m.boss, drop: m.drop, hidden: m.hidden, side: m.side, rank: m.rank,
        hear: m.hear ?? z.hear, still: z.still, toll: m.toll, rise: m.rise, line: m.line,
        arena: m.arena ? z.trigger : null }), m.might || z.might));   // (pass 440) a member's own might over its zone's (a band's places)
  },
  // (pass 440) The band steps onto its fight as the player arrives: a place for each who got through, the biggest first.
  spawnBand(z) {
    z.bandDue = false;
    if (typeof parade === 'undefined' || z.gate.open) return;
    const fresh = parade.fill(this, z.members).filter(m => m.band).flatMap(m => this.zoneEnemies(z, [m], z.actors).map(e => Object.assign(e, { bandMark: m.bandMark })));
    z.actors.push(...fresh);
    for (const a of z.actors) a.kin = z.actors;
    this.enemies.push(...fresh);
  },
  onPlayerDeath() {
    const p = this.player;
    this.deathOf = p;   // this body's death sequence has started (once per body)
    this.deathTimer = 0; this.setLock(null);
    if (this.nextTimer > 0) { this.nextTimer = 0; late.$('fade').classList.remove('show'); }   // died during the level-complete fade: lift it
    late.canvas.classList.add('dying');
    events.emit('playerDeath', { player: p });
  },

  // Culled levels: an unaware enemy far from the player sleeps (no update, not drawn) until the player comes
  // near or an alert wakes it. Enemies that are fighting, reeling or dying always run.
  sleeps(e) {
    if (e.offstage) { e.asleep = false; e.sleepPosed = false; return true; }   // a cutscene's cast waiting for its entrance (js/story-run.js): seen, never acting
    const p = this.player, range = Math.max(CONFIG.cull.enemyRange, e.notice + CONFIG.cull.noticeMargin);
    e.asleep = this.kind === 'level' && !!this.level.cull && !e.boss && e.alive() && (e.in('unaware') || e.state === ES.DORMANT)   // a boss placement never sleeps
      && Math.hypot(e.x - p.x, e.z - p.z) > range;   // a far-sighted placement stays awake to see
    if (!e.asleep) e.sleepPosed = false;
    return e.asleep;
  },
  // (pass 451) Every foe's sleep known before the world steps: a level's opening scene, the wait for the player's first
  // move and a rest's or death's return draw only what play would. Before, a foe that had not stepped yet was drawn
  // wherever it was: all 58 of Corvel's foes through its opening and wait (1300+ draw calls; its walk's missed frames
  // on the laptop). Online the host decides (js/net-view.js).
  settleSleep() {
    if (typeof late.multiplayer !== 'undefined' && late.multiplayer.active()) return;
    for (const e of this.enemies) this.sleeps(e);
  },
  // One fixed step. Order: death sequence or hit-pause (and stop), lock-on, rest, player, enemies,
  // body separation, combat, deaths, level gates, camera, then the lesson cards (which only read).
  update(dt) {
    if (typeof late.storyRun !== 'undefined' && late.storyRun.step(this, dt)) return;   // the Story frame's cutscene, result or door holds the world (js/story-run.js)
    if (typeof late.replayView !== 'undefined' && late.replayView.active) { late.replayView.update(dt); return; }   // a replay plays the recording (js/replay.js)
    if (typeof late.multiplayer !== 'undefined' && late.multiplayer.active()) { late.multiplayer.update(dt); if (typeof late.lessons !== 'undefined') late.lessons.update(this, dt); return; }
    if (this.kind === 'bossBattle') { late.bossBattle.update(this, dt); return; }
    const p = this.player, c = this.cam;
    for (const a of this.allies()) a.savePrev(); for (const e of this.enemies) e.savePrev();
    c.prevPos.copy(c.pos); c.prevLook.copy(c.look);
    this.restartArm = Math.max(0, this.restartArm - dt);
    if (!p.alive() && this.deathOf !== p) this.onPlayerDeath();   // died outside the step (a script, a test): the sequence still starts
    if (!p.alive()) {
      // Death: the world slows to a stop, then the player returns to the last rested bonfire.
      this.deathTimer += dt; this.hitstop = Math.max(0, this.hitstop - dt);   // the killing blow's hit-pause still ends
      if (this.deathTimer >= CONFIG.death.respawnDelay) {   // back at the bonfire; the world resets as when resting
        this.setLock(null); this.spawnPlayer();   // the lock let go first: the camera's snap frames no old foe (pass 325)
        this.respawnEnemies();
        events.emit('respawn', { player: this.player });
        return;
      }
      const slow = clamp(1 - this.deathTimer / CONFIG.death.slowTime, 0, 1);
      if (this.kind === 'level' && this.level.wind) wind.calm(this.enemies);   // (review, pass 432) no gust carries them while the world slows
      if (slow > 0) for (const e of this.enemies) if (!this.sleeps(e)) e.update(dt * slow, abilityPowers.decoy(e) || (typeof riot !== 'undefined' && riot.prey(e)) || p);
      if (slow > 0) late.projectiles.update(this, dt * slow);
      p.update(dt, { x: 0, z: 0, has: false }, [], null);
      this.updateCamera(dt, false);
      return;
    }
    // hit-pause: both sides freeze; (pass 450, Aleix: "Camera when on combat still moves crazily sometimes") the camera
    // eases on through it, as online (js/multiplayer.js): held still, every landed blow stopped it dead for a few frames
    // and started it again (tools/crowd-camera.cjs calm: the worst turn and move jerks were all at a hit-pause's edges)
    if (this.hitstop > 0) { this.hitstop -= dt; late.input.hold(dt); this.updateCamera(dt, false); return; }
    const mv = this.moveInput();
    if (this.worldWaiting) {
      let fresh = false;
      const now = late.input.now();
      for (const t of late.input.pressed.values()) if (now - t <= CONFIG.input.buffer) { fresh = true; break; }
      if (mv.has || late.input.held.size > 0 || fresh
        || Math.hypot(p.x - this.spawn.x, p.z - this.spawn.z) > 0.05) {
        this.worldWaiting = false;
      } else {
        this.settleSleep();
        this.updateLock(dt);
        p.update(dt, mv, this.enemies.filter(e => e.alive()), this.lock);
        this.updateCamera(dt, false);
        if (typeof late.lessons !== 'undefined') late.lessons.update(this, dt);
        return;
      }
    }
    this.updateLock(dt);
    if (late.input.peek('rest') && this.restWins()) { late.input.consume('rest'); this.tryRest(); }
    else this.passLantern();   // (pass 457) an unlit lantern on the way catches as he passes
    const live = this.enemies.filter(e => e.alive());
    const alerting = this.kind === 'level' && this.level.alert;
    const unaware = alerting ? new Set(live.filter(e => e.in('unaware') || e.state === ES.DORMANT)) : null;
    if (localPause(p, dt)) late.input.hold(dt);   // (pass 523) a light blow's pause on him: he holds still, his input kept (as a world pause)
    else p.update(dt, mv, live, this.lock);
    if (typeof lampLight !== 'undefined' && lampLight.on(this)) lampLight.update(this, dt);   // (pass 447) its lamps turn: a reflection is solid only in their light (js/lamp-light.js)
    if (typeof drill !== 'undefined' && drill.on(this)) drill.update(this, dt, p);   // (pass 431) a zone's ranks keep their caller's time (js/drill.js)
    if (typeof stormMark !== 'undefined' && stormMark.on(this)) stormMark.update(this, dt, p);   // (pass 441) a fight under the storm: its mark and its bolt (js/storm-mark.js)
    if (typeof airline !== 'undefined' && airline.on(this)) airline.update(this, dt);   // (pass 446) the air line: a pair's wounds stick only when both are struck (js/airline.js)
    if (typeof ringRopes !== 'undefined' && ringRopes.on(this)) ringRopes.update(this, dt, p);   // (pass 444) a ring's ropes throw back what hits them hard (js/ring-ropes.js)
    if (typeof riot !== 'undefined' && riot.on(this)) riot.update(this, dt, p);   // (pass 387) a zone's riot: its sides fight each other first (js/riot.js)
    else {
      crowd.update(this, dt);
      for (const e of this.enemies) if (!this.sleeps(e) && !localPause(e, dt)) e.update(dt, abilityPowers.decoy(e) || p);   // a summon may draw it (js/abilities.js); (pass 523) a light blow's pause holds it still
    }
    separateBodies(p, this.enemies);
    resolveCombat(this);
    if (typeof riot !== 'undefined' && riot.on(this)) riot.resolve(this);   // (pass 387) a rioting foe's blow meets the other side's bodies
    abilityPowers.tick(dt);   // an ability's legendary still striking (js/abilities.js)
    late.projectiles.update(this, dt);
    burnInFires(this, dt, p);   // the fires left on the floor (a hit's `fire`, js/enemy.js)
    arenaKit.step(this, dt, this.kind === 'level' ? null : p, [p]);   // the arena kit (js/arena-kit.js); a level's own rules burn its player
    if (this.kind === 'level' && this.level.bells) late.bells.step(this.level, this.enemies, this.allies(), dt, this.zones);   // (pass 391) a level's `bells`; its toll is a noise, heard below
    if (this.kind === 'level' && this.level.gilt) late.gilt.step(this.level, this.enemies, this.allies(), dt);   // (pass 433) a level's gilt: what holds still turns to gold (js/gilt.js)
    if (this.kind === 'level' && late.noise.of(this.level)) late.noise.step(this.level, this.enemies, this.allies(), dt);   // (pass 388) a level's `noise` (js/game-level.js)
    if (this.kind === 'level' && this.level.heat) late.groundHeat.step(this.level, this.enemies, this.allies(), dt);   // (pass 437) a level's `heat`: the mountain breathes, a lava channel flooding on its beat (js/ground-heat.js)
    if (this.kind === 'level' && this.level.wind) wind.step(this.level, this.enemies, this.allies(), dt);   // (pass 432) a level's gusts (js/wind.js), taking effect from the next step's movement
    if (alerting) this.spreadAlert(unaware);
    for (const e of this.enemies) if (!e.alive() && !e.rewarded) { e.rewarded = true; events.emit('enemyDeath', { enemy: e }); }
    if (this.kind === 'level') { this.updateLevel(dt); late.finale.update(this, dt); }
    // Last, so a death from any cause this step (a blow, a fall, Destined Death, a hazard floor) starts the death sequence.
    if (!p.alive() && this.deathOf !== p) this.onPlayerDeath();
    this.updateCamera(dt, false);
    if (typeof late.lessons !== 'undefined') late.lessons.update(this, dt);   // reads only: which card to show (js/lessons.js)
    if (typeof late.sparring !== 'undefined') late.sparring.update(this, dt);   // the sparring ring's drills and teacher (js/sparring.js)
    if (typeof late.course !== 'undefined') late.course.update(this, dt);   // level 0's course (js/course.js)
    if (typeof late.abilityLab !== 'undefined') late.abilityLab.update(this);   // the ability grounds' kit and fired powers (js/ability-lab.js)
  },

  render(alpha, frameDt = CONFIG.step) {
    this.renderDt = Math.max(0, frameDt);
    this.renderAlpha = alpha;   // (pass 389) between the last two steps, for a drawing hook that places its own bodies (js/story-chase.js)
    const p = this.player, c = this.cam, t = performance.now() / 1000;
    const frozen = this.hitstop > 0, sub = frozen ? 0 : alpha * CONFIG.step;
    // Every body at its interpolated place, as [body, { x, y, z, yaw }] pairs reused frame to frame (no garbage per frame).
    const pool = this.placedPool || (this.placedPool = []), placed = this.placed || (this.placed = []);
    placed.length = 0;
    const put = b => {
      const pair = pool[placed.length] || (pool[placed.length] = [null, { x: 0, y: 0, z: 0, yaw: 0 }]), q = pair[1];
      pair[0] = b; q.x = lerp(b.px, b.x, alpha); q.y = lerp(b.py, b.y, alpha); q.z = lerp(b.pz, b.z, alpha); q.yaw = b.pyaw + angDiff(b.yaw, b.pyaw) * alpha;
      placed.push(pair);
    };
    for (const b of this.allies()) put(b);
    for (const b of this.enemies) put(b);
    for (const [b, q] of placed) {
      if (b === p && this.kind === 'bossBattle') { b.rig.root.visible = b.rig.shadow.visible = false; continue; }
      if (b.def && b.def.moves && FoeMoves.buried(b)) { b.rig.root.visible = b.rig.shadow.visible = false; continue; }   // (pass 374) buried: under the floor
      if (b.asleep) {
        // A sleeper (no update, no AI) still stands where it is, drawn in its idle pose, out to the draw range: posed once
        // when it falls asleep (its pose does not change while it sleeps), so far foes cost draw calls, not animation.
        if (Math.hypot(b.x - p.x, b.z - p.z) > CONFIG.cull.drawRange) { b.rig.root.visible = b.rig.shadow.visible = false; b.sleepPosed = false; continue; }
        b.rig.root.visible = true;   // its shadow is as its pose sets it, as awake
        b.rig.place(q.x, q.y, q.z, q.yaw, late.world.groundAt(q.x, q.z, q.y + 0.05));
        if (!b.sleepPosed) { b.pose(b.stateTime, { t, dt: frameDt, yaw: q.yaw, px: p.x, pz: p.z }); b.sleepPosed = true; }
        continue;
      }
      b.rig.place(q.x, q.y, q.z, q.yaw, late.world.groundAt(q.x, q.z, q.y + 0.05));
      const looking = this.kind === 'bossBattle' && b.battleTarget || this.player;
      b.pose(b.drawLag ? Math.max(0, b.stateTime + sub - b.drawLag) : b.stateTime + sub, { t, dt: frameDt, yaw: q.yaw, px: looking.x, pz: looking.z });   // drawLag: js/kill-moment.js
    }
    late.camera.position.lerpVectors(c.prevPos, c.pos, alpha);
    late.camera.lookAt((this.lookAt || (this.lookAt = new THREE.Vector3())).lerpVectors(c.prevLook, c.look, alpha));
    { const fov = CONFIG.camera.fov + (c.fovAdd || 0); if (Math.abs(late.camera.fov - fov) > 1e-3) { late.camera.fov = fov; late.camera.updateProjectionMatrix(); } }   // the camera rig's widening in a crowd
    if (typeof late.multiplayer !== 'undefined' && late.multiplayer.active()) late.multiplayer.applySpectatorView();
    else if (typeof late.replayView !== 'undefined' && late.replayView.active) late.replayView.render(this, alpha, placed);   // the recorded players' bodies and the replay's camera
    late.projectiles.render(frozen ? 1 : alpha);
    for (const g of late.world.gates) late.placeGate(g);
    for (const f of late.stage.bonfireFires || []) { const lit = this.bonfireLit(f.bonfire); f.group.visible = lit; f.flame.base = lit ? f.base : 0; }   // cold until lit
    for (const t of late.world.traps) late.placeTrap(t);
    // Irregular, subtle flicker in brightness and warmth.
    late.flames.forEach((f, i) => {
      const s = f.seed;
      const k = Math.sin(t * 11 + s) * 0.45 + Math.sin(t * 23.7 + s * 1.3) * 0.25 + Math.sin(t * 5.3 + s * 0.7) * 0.35 + Math.sin(t * 37.1 + i) * 0.1;
      if (f.light) {
        f.light.intensity = f.base * (1 + k * 0.1);
        f.light.color.copy(f.color).offsetHSL(k * 0.008, 0, k * 0.02);
      }
      f.mesh.scale.set(1 + k * 0.08, 1 + k * 0.16, 1 + k * 0.08); f.mesh.rotation.y = t * 2;
    });
    late.updateDust(t);
    late.swordTrail.update(!late.visuals.quality().combatFx && (p.state === PS.JUMP_ATTACK || (p.state === PS.ATTACK && !!p.hitbox) || p.riposte > 0), p.rig);   // an open counter trails too (pass 95)
    const fxDt = frameDt * (this.drawSlow || 1);   // the kill moment's drawn slow motion (js/kill-moment.js)
    late.groundFx.update(fxDt);
    late.updateParticles(fxDt);
    late.updateDebug(this, late.hud.showHitboxes(), placed);
    for (const hook of this.renderHooks) {   // drawing-only hooks (effects, developer overlays): one failing never stops the frame
      try { hook(this, placed); } catch (e) { warnOnce(`Render hook ${hook.name || 'anonymous'} failed: ${e && e.message}`); }
    }
    if (typeof late.multiplayer !== 'undefined') late.multiplayer.captureView();
    late.hud.update(this, frameDt);
    late.visuals.render(this, t, frameDt);
    if (this.retiredRigs.length) this.flushRetired();
  },
};

late.register({ get Game() { return Game; } });
export { Game };
