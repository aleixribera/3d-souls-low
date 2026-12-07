// Moved from js/net-protocol.js by tools/migrate/to-modules.mjs.
import { late } from './late.js';
// Shared, dependency-free wire contract. Also loaded by the Node lobby server.
// Timing/bandwidth limits are data, rather than constants scattered through the transport.
const ArenaNet = (function () {
  const config = Object.freeze({
    protocol: 3, path: '/lobby', tickRate: 60, snapshotRate: 30, playerRate: 30,
    defaultCapacity: 16, maxCapacity: 64, maxMessage: 16384, maxBuffered: 262144,
    interpolation: 1 / 30, maxHistory: 240, historySeconds: 3, stalePlayer: 3,
    heartbeat: 15000, idleTimeout: 45000, connectTimeout: 10000,
    messagesPerSecond: 100, maxName: 24, maxCoordinate: 100000,
    maxCharge: 1, remoteRange: 100, maxClaims: 2048, claimWait: 0.4, maxPendingClaims: 64,
    // A dash or a jump claimed (Spark Step, Dust Devil) is checked against the person's poses of the last `trailSeconds`
    // s: a roll within `claimDash` s (a take-off within `claimJump` s), each claimed place within `claimNear` m of one of
    // them, and the enemy passed within the gap plus `claimPast` m of the claimed path.
    trailSeconds: 1, claimDash: 0.5, claimJump: 0.3, claimNear: 1.5, claimPast: 0.5,
    targetHysteresis: 0.8, maxBots: 3, contactTolerance: 1.5,
    wirePrecision: 1000, compressionThreshold: 512, compressionLevel: 3, compressionConcurrency: 2,
    metricsInterval: 1000, pingInterval: 2000, metricsSamples: 120,
    leaderIdle: 5 * 60 * 1000, activityInterval: 1000, leaderInputGrace: 2000,
    reconnectDelay: 1000, reconnectMaxDelay: 10000, reconnectBackoffSteps: 4,
    loadTimeout: 30 * 1000, rememberedPlayers: 1024,
    // Online play is Boss Rush and the weekly run only (Aleix, 2026-11-14; PLAN.md track B item 1).
    // Boss Rush (v7.35.0 as The Calling; the lobby's default since v7.60.0; endless since pass 65, CONFIG.endless): a
    // co-op run of bosses that goes on until everyone falls. No bot joins: it is the party against the bosses, alone or
    // with friends (pass 52).
    calling: Object.freeze({ id: 'boss-rush', name: 'BOSS RUSH' }),
    // The weekly run (PLAN.md track B item 8): Boss Rush on one seed per week (ISO week, UTC), the same bosses,
    // modifiers and ability offers for everyone; the server keeps the week's board (`board` runs and kills).
    weekly: Object.freeze({ id: 'weekly', name: 'WEEKLY RUN', board: 3 }),
    // Boss Rush between fights (v7.69.0): the kill moment plays `rushKillTime` s in the arena, then the ability pick
    // opens there; the next boss drops straight in with no loading card, and every fight waits until a player moves or acts.
    rushKillTime: 2.5,
    spectatorFov: [10, 150],
    // Admission: sockets that have not said hello hold no player slot. Each address (the socket's, or the
    // last X-Forwarded-For entry a loopback/private proxy adds) has its own connection and hello budget.
    // The pending allowance covers a full default party joining at once from a shared link.
    pendingConnections: 32, connectionsPerAddress: 6, hellosPerMinute: 20,
    // Lobby chatter: rosters coalesce to one per interval; repeated ready (full baselines) wait `resyncInterval` ms.
    rosterInterval: 250, resyncInterval: 1000,
    // Contact plausibility: a hit, parry or execution must be within reach of the sender's last pose, measured to any
    // place the enemy stood in the last `contactWindow` s (a delayed display), plus `contactTolerance` m, `contactSpeed`
    // m/s of pose age (at most `contactAgeMax` s) and `contactSlack` m. The slack is generous: fixtures and honest
    // clients may move between 30 Hz poses; it still rules out contacts from across a level.
    contactWindow: 3, contactSpeed: 8, contactAgeMax: 0.5, contactSlack: 2.5, riposteSlack: 1,
    // Hits per player and enemy refill one per `hitInterval` s up to a burst of `hitBurst` (jitter bunches honest ones).
    hitInterval: 0.3, hitBurst: 3,
    // Leader kicks: one per `kickCooldown` ms; the same player once per `kickRepeat` ms.
    kickCooldown: 5000, kickRepeat: 60000,
    // An empty, settled run sleeps: world clocks advance, enemies wait at home until somebody returns.
    sleepCheck: 0.5,
    // Static files: versioned (`?v=`) responses are immutable; compressed bodies are cached up to this many bytes.
    staticMaxAge: 31536000, compressMin: 1024, compressCache: 32 * 1024 * 1024,
    // The phone's device report (js/device-report.js, server/devices.cjs): sent after every `every` s of play (a last
    // one at `minPlay` s or more when the page goes), at most `perPage` a page load; the server takes one per page per
    // `gap` s, `perAddress` an hour from one address (a home's phones share one) and `perHour` in all; a body under
    // `maxBody` bytes with up to `errors` messages; the newest `keep` are kept.
    device: Object.freeze({ path: 'api/device', every: 60, minPlay: 10, perPage: 30, gap: 15, perAddress: 240, perHour: 600, maxBody: 4096, errors: 5, keep: 3000 }),
  });
  const finite = (n, max = config.maxCoordinate) => typeof n === 'number' && Number.isFinite(n) && Math.abs(n) <= max;
  const id = s => typeof s === 'string' && s.length > 0 && s.length <= 240;
  // Wire ids index plain data objects: never let 'constructor', '__proto__' or 'toString' resolve to the prototype.
  const own = (table, key) => typeof key === 'string' && table != null && Object.prototype.hasOwnProperty.call(table, key) ? table[key] : undefined;
  // One pose contract. Browsers send it, the server whitelists it, bots and peers relay it.
  // `required` are finite numbers; `motion` optional finite numbers; `personal` never leave the server.
  const pose = Object.freeze({
    required: Object.freeze(['x', 'y', 'z', 'yaw', 'hp', 'stateTime', 'attackT', 'chargeT', 'walkPhase']),
    motion: Object.freeze(['vx', 'vy', 'vz', 'activeAt', 'landTime', 'stunTime', 'execGrace', 'vanish', 'climbLen', 'climbUp']),
    personal: Object.freeze(['doomTime', 'doomDrain']),
    states: Object.freeze(['idle', 'walk', 'jump', 'fall', 'roll', 'attack', 'jumpAttack', 'land', 'block', 'parry', 'useItem', 'rest', 'hurt', 'stagger', 'dead', 'execute', 'held', 'climb']),
  });
  // The body fields of a Player, shared by browsers (capturePose) and server bots (botFrames).
  const bodyPose = p => ({ x: p.x, y: p.y, z: p.z, yaw: p.yaw, hp: p.hp, state: p.state, stateTime: p.stateTime,
    attack: p.attack?.id || null, attackT: p.attackT, charge: p.charge, chargeT: p.chargeT,
    walkPhase: p.walkPhase, grounded: p.grounded, execEnemy: p.exec?.enemy.netId || null,
    vx: p.vx, vy: p.vy, vz: p.vz, activeAt: Number.isFinite(p.activeAt) ? p.activeAt : -1,
    landTime: p.landTime, stunTime: p.stunTime, execGrace: p.execGrace || 0, vanish: p.perk ? p.perk.vanish : 0,   // Vanishing Step: drawn faint
    climbLen: p.climb ? p.climb.time : 0, climbUp: p.climb && p.climb.kind === 'climb' ? 1 : 0 });   // (pass 454) a vault or a climb, drawn the same on every screen
  const name = s => typeof s === 'string' ? s.replace(/[\u0000-\u001f\u007f<>]/g, '').trim().slice(0, config.maxName) : '';
  // Optional presentation data only. Reject malformed cameras without dropping
  // the player's otherwise valid combat pose.
  function cameraView(v) {
    if (!v || !Array.isArray(v.position) || v.position.length !== 3 || !v.position.every(n => finite(n))
      || !Array.isArray(v.quaternion) || v.quaternion.length !== 4 || !v.quaternion.every(n => finite(n, 1))
      || !finite(v.fov) || v.fov < config.spectatorFov[0] || v.fov > config.spectatorFov[1]) return null;
    const length = Math.hypot(...v.quaternion);
    return length > 0 ? { position: v.position.slice(), quaternion: v.quaternion.map(n => n / length), fov: v.fov } : null;
  }
  // Quantization affects only the wire representation, never simulation/balance.
  function wire(value) {
    if (typeof value === 'number') return Math.round(value * config.wirePrecision) / config.wirePrecision;
    if (Array.isArray(value)) return value.map(wire);
    if (value && typeof value === 'object') return Object.fromEntries(Object.entries(value).filter(([, v]) => v !== undefined).map(([k, v]) => [k, wire(v)]));
    return value;
  }
  class FrameEncoder {
    constructor() { this.reset(); }
    reset() { this.epoch = null; this.groups = {}; }
    encode(frame, players) {
      const full = frame.epoch !== this.epoch;
      if (full) { this.reset(); this.epoch = frame.epoch; }
      const changes = (kind, list) => {
        const before = this.groups[kind] || new Map(), next = new Map(), patches = [], removed = [];
        for (const raw of list) {
          const value = wire(raw), old = before.get(value.id), patch = { id: value.id };
          next.set(value.id, value);
          for (const [key, v] of Object.entries(value)) if (!old || JSON.stringify(v) !== JSON.stringify(old[key])) patch[key] = v;
          if (full || !old || Object.keys(patch).length > 1) patches.push(patch);
        }
        for (const key of before.keys()) if (!next.has(key)) removed.push(key);
        this.groups[kind] = next;
        return { patches, removed };
      };
      const enemies = changes('enemies', frame.enemies), people = changes('players', players);
      return { type: 'frame', full, frame: { epoch: frame.epoch, time: frame.time, complete: frame.complete, fought: frame.fought,
        enemies: enemies.patches, events: frame.events, shots: frame.shots, embers: (frame.embers || []).map(wire), ...(frame.kit ? { kit: frame.kit } : null),
        ...(frame.gates ? { gates: frame.gates, checkpoint: wire(frame.checkpoint), reached: frame.reached } : null), server: frame.server }, players: people.patches,
        removed: { enemies: enemies.removed, players: people.removed } };
    }
  }
  class FrameDecoder {
    constructor() { this.reset(); }
    reset() { this.epoch = null; this.groups = {}; }
    decode(message) {
      if (message.full) { this.reset(); this.epoch = message.frame.epoch; }
      if (this.epoch !== message.frame.epoch) throw new Error('Lobby snapshot has no matching baseline. Rejoin the lobby.');
      const merge = (kind, patches) => {
        const state = this.groups[kind] || (this.groups[kind] = new Map());
        for (const key of message.removed?.[kind] || []) state.delete(key);
        for (const p of patches) state.set(p.id, { ...state.get(p.id), ...p });
        return [...state.values()];
      };
      return { ...message, players: merge('players', message.players), frame: { ...message.frame, enemies: merge('enemies', message.frame.enemies) } };
    }
  }
  // Each enemy owns a presentation clock. Recover idle/recovery delay without
  // moving through any unseen wind-up/active/phase transition. Attacks always
  // play at 1x; one distant enemy cannot hold the rest of the world behind it.
  class EnemyTrack {
    constructor() { this.samples = []; this.time = null; this.started = false; }
    push(sample) {
      if (this.samples.length && sample.time <= this.samples[this.samples.length - 1].time) return;
      this.samples.push(sample);
      if (this.time === null) this.time = sample.time;
    }
    // After a long main-thread stall (a graphics preset rebuilding its shaders, a hidden tab) the backlog is stale:
    // jump to the newest sample and drop the skipped ones with their effects, rather than leave the run to reconnect.
    catchUp() {
      if (!this.samples.length) return null;
      const latest = this.samples[this.samples.length - 1];
      this.samples = [latest]; this.time = latest.time; this.started = false;   // its own effects still show
      return latest;
    }
    protected(s) { return ['windup', 'active', 'phase', 'retreat', 'executed'].includes(s.value.state); }
    advance(dt, delay = config.interpolation) {
      if (!this.samples.length) return null;
      const crossed = [], latest = this.samples[this.samples.length - 1];
      let time = Math.min(this.time + dt, latest.time);
      if (!this.protected(this.samples[0])) {
        const target = latest.time - delay;
        const barrier = this.samples.find(s => s.time > this.time && this.protected(s));
        time = Math.max(time, Math.min(target, barrier ? barrier.time : target));
      }
      this.time = time;
      if (!this.started) { crossed.push(this.samples[0]); this.started = true; }
      while (this.samples.length > 1 && this.samples[1].time <= time) { this.samples.shift(); crossed.push(this.samples[0]); }
      const a = this.samples[0], b = this.samples[1] || a;
      const alpha = a === b ? 0 : Math.max(0, Math.min(1, (time - a.time) / (b.time - a.time)));
      return { a, b, time, alpha, crossed };
    }
  }
  // The game's files the lobby's simulation runs (server/headless.cjs, and the page alone in js/alone.js): the engine,
  // every data/ and levels/ file, in GAME_FILES order; then hostFiles, which only the simulation loads.
  const engine = new Set(['config.js', 'net-protocol.js', 'helpers.js', 'terrain.js', 'states.js', 'registries.js', 'events.js', 'world.js', 'arena-kit.js', 'character.js', 'player.ts', 'foe-moves.js', 'enemy.ts', 'crowd.js', 'riot.js', 'drill.js', 'lamp-light.js', 'storm-mark.js', 'ring-ropes.js', 'airline.js', 'wind.js', 'parade.js', 'combat.js', 'finisher.js', 'abilities.ts', 'bot-navigation.js', 'bot.ts', 'game.js', 'game-menus.js', 'game-view.js', 'game-level.js', 'ground-heat.js', 'gilt.js', 'attack-anim.js']);
  const engineScript = file => engine.has(file) || file.startsWith('data/') || file.startsWith('levels/');
  const hostFiles = Object.freeze(['lobby-sim.js', 'lobby-host.js']);
  const api = { engineScript, hostFiles, config, finite, id, own, pose, bodyPose, name, cameraView, FrameEncoder, FrameDecoder, EnemyTrack };
  return api;
})();

late.register({ get ArenaNet() { return ArenaNet; } });
export { ArenaNet };
export default ArenaNet;
