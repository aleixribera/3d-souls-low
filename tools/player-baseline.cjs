'use strict';
// The player-side baseline: Story mode's current player behaviour, recorded before the migration touches it.
// The engine runs headless (server/headless.cjs, one fresh simulation per scenario) with seeded, scripted player
// input — walk/run, dashes, light strings, dash and jump attacks, counter attempts, parry windows, the Finishing
// Blow's chain and takedowns, standing in for hits — against the same foes tools/sim-replay-hash.cjs fights.
// Every tick the running simulation is read (never re-derived): state transitions with their input-to-motion lag,
// attack phase changes and hitbox openings, damage in both directions, enemy state changes, and a per-0.1 s sample
// of the player and every foe. What it covers and what it does not: docs/migration/README.md.
//   node tools/player-baseline.cjs           first run (or a deliberate re-record): writes docs/migration/player-baseline.json
//   node tools/player-baseline.cjs --verify  re-runs and compares; exits non-zero on any drift
const path = require('path'), fs = require('fs'), crypto = require('crypto');
const { createEngine } = require(path.join(__dirname, '..', 'server', 'headless.cjs'));

const OUT = path.join(__dirname, '..', 'docs', 'migration', 'player-baseline.json');
const STEP = 1 / 60, EVERY = 6;                 // one sample per 0.1 s
const SEED = 4;                                  // every scenario runs on the same engine seed

const n3 = v => +v.toFixed(3);
const NONE = { x: 0, z: 0, has: false };
const flat = (x, z) => { const d = Math.hypot(x, z); return d > 1e-6 ? { x: x / d, z: z / d, has: true } : NONE; };
const toward = (p, e) => (e ? flat(e.x - p.x, e.z - p.z) : NONE);
const away = (p, e) => (e ? flat(p.x - e.x, p.z - e.z) : NONE);
const side = (p, e) => (e ? flat(-(e.z - p.z), e.x - p.x) : NONE);

// The scripted hands: BotHands' own shape (js/bot.ts), presses on their own clock, on the same named actions.
function makeHands(late, CONFIG, rec) {
  const name = late.actionName;
  return {
    time: 0, held: new Set(), pressed: new Map(),
    tick(dt) { this.time += dt; },
    press(a) { this.pressed.set(name(a), this.time); if (rec) rec.input(name(a)); },
    hold(a, on) { if (on) this.held.add(name(a)); else this.held.delete(name(a)); },
    isHeld(a) { return this.held.has(name(a)); },
    peek(a) { a = name(a); return this.pressed.has(a) && this.time - this.pressed.get(a) <= CONFIG.input.buffer; },
    consume(a) { if (!this.peek(a)) return false; this.pressed.delete(name(a)); return true; },
    pressedCode() { return null; },
    clear() { this.held.clear(); this.pressed.clear(); },
  };
}

// What one tick of the sim leaves in the record. Events carry the scenario's own time (s, 3 dp); they land in the
// 0.1 s sample window they happened in. 'st' is a player state change with its lag from the last press (null when
// no press is within the buffer): the input-to-motion timings. 'ph' an attack's phase change, 'hb' a hitbox
// opening (its stateTime), 'in' a press, 'rip' a counter opening, 'dealt'/'took' health moved (by the player),
// 'es' a foe's state change, 'spawn' a body arriving (a respawn).
function makeRecorder() {
  const samples = [];
  let ev = [], tick = 0, maxStep = 0;
  let last = { body: null, state: null, atk: null, phase: null, hitbox: false, rip: 0, php: null, ehp: [], estate: [], press: null };
  const at = () => +(tick * STEP).toFixed(3);
  return {
    begin(t) { tick = t; },                                   // before sim.tick: presses land on this tick's time
    input(action) { ev.push(['in', at(), action]); last.press = { action, t: at() }; },
    tick(p, Game, PS) {
      const now = at();
      if (p !== last.body) {   // a respawn is a new body: the trace restarts its readings, the event marks it
        ev.push(['spawn', now]);
        last = { body: p, state: null, atk: null, phase: null, hitbox: false, rip: p.riposte, php: p.hp, ehp: [], estate: [], press: null };
      }
      if (last.state !== null) {
        if (p.state !== last.state) {
          const lag = last.press && now - last.press.t <= 0.2 + 1e-9 ? +(now - last.press.t).toFixed(3) : null;
          ev.push(['st', now, last.state, p.state, lag]);
        }
      }
      // The attack under way: its id and phase, and the stateTime its hitbox opened at.
      const attacking = p.state === PS.ATTACK || p.state === PS.JUMP_ATTACK;
      const id = attacking && p.attack ? p.attack.id : null;
      const phase = id && p.attack ? p.attackPhase() : null;
      if (id !== last.atk || phase !== last.phase) ev.push(['ph', now, id, phase]);
      if (p.hitbox && !last.hitbox) ev.push(['hb', now, n3(p.activeAt)]);
      if (p.riposte > 0 && last.rip <= 0) ev.push(['rip', now]);
      // Health in both directions, and every foe's state.
      if (last.php !== null) { const d = last.php - p.hp; if (Math.abs(d) > 1e-4) ev.push(['took', now, n3(d)]); }
      for (let i = 0; i < Game.enemies.length; i++) {
        const e = Game.enemies[i];
        const prev = last.ehp[i] !== undefined ? last.ehp[i] : e.hp;
        const d = prev - e.hp; if (Math.abs(d) > 1e-4) ev.push(['dealt', now, i, n3(d)]);
        if (last.estate[i] !== undefined && last.estate[i] !== e.state) ev.push(['es', now, i, last.estate[i], e.state]);
      }
      const step = Math.hypot(p.x - p.px, p.z - p.pz); if (step > maxStep) maxStep = step;
      if (last.press && now - last.press.t > 0.2) last.press = null;
      last.state = p.state; last.atk = id; last.phase = phase; last.hitbox = !!p.hitbox; last.rip = p.riposte;
      last.php = p.hp; last.ehp = Game.enemies.map(e => e.hp); last.estate = Game.enemies.map(e => e.state);
      if (tick % EVERY === EVERY - 1) {
        samples.push({
          t: now, st: p.state, sm: n3(p.stateTime), hp: n3(p.hp), combo: p.combo, mf: p.mightFull(),
          x: n3(p.x), y: n3(p.y), z: n3(p.z), at: id, ph: phase, rip: p.riposte > 0,
          stp: n3(maxStep),                       // the window's largest single step (m): knockback and locomotion
          ev, e: Game.enemies.map(e => [e.state, n3(e.stateTime), n3(e.hp), e.attack && e.attack.id, e.hitIndex]),
        });
        ev = []; maxStep = 0;
      }
    },
    samples: () => samples,
  };
}

// A scripted input pattern: phases of `for` seconds, each pressing and holding on its own `t` inside the phase.
// `taps` fires each entry once (on the hands' clock); `sched` holds { at, run } one-shot schedules built on the fly.
function script(list) {
  let i = 0, start = 0, fired = new Set();
  const taps = (hands, fired, key, times, t, action) => {
    times.forEach((w, j) => { if (t >= w && !fired.has(key + j)) { fired.add(key + j); hands.press(action); } });
  };
  const run = ctx => {
    while (i < list.length && ctx.hands.time - start >= list[i].for) { i++; start = ctx.hands.time; fired = new Set(); }
    if (i >= list.length) return NONE;
    return list[i].run({ ...ctx, t: ctx.hands.time - start, taps, fired }) || NONE;
  };
  return { run, taps };
}

const near = (p, e, r) => (e && Math.hypot(e.x - p.x, e.z - p.z) <= r);

// ---- The five input patterns -----------------------------------------------------------------------------

const movement = script([
  { for: 3, run: ({ p, e }) => toward(p, e) },                                            // walk in on a full push
  { for: 4, run: ({ p, e, hands }) => { hands.hold('roll', true); return toward(p, e); } }, // the dash held: the run
  { for: 0.5, run: ({ p, e, hands }) => { hands.hold('roll', false); return toward(p, e); } },
  { for: 2, run: ({ p, e, hands, t, taps, fired }) => { taps(hands, fired, 'r', [0.02, 1.02], t, 'roll'); return side(p, e); } },   // dash taps, sideways
  { for: 2, run: ({ p, e, hands, t, taps, fired }) => { taps(hands, fired, 'j', [0.02], t, 'jump'); return toward(p, e); } },      // a jump on
  { for: 3, run: ({ p, e }) => away(p, e) },                                               // walk back off
  { for: 3, run: () => NONE },                                                             // stand
]);

const lightCombo = script([
  { for: 2.5, run: ({ p, e }) => toward(p, e) },
  { for: 6, run: ({ p, e, hands, t, taps, fired }) => {                                   // the light string, in order
    taps(hands, fired, 'l', [0.2, 0.75, 1.3, 1.85, 2.4, 2.95], t, 'light');
    return toward(p, e);
  } },
  { for: 3, run: ({ p, e, hands, t, taps, fired }) => {                                   // an attack out of a dash
    if (t < 0.3) { hands.press('roll'); return toward(p, e); }
    taps(hands, fired, 'd', [0.75], t, 'light');
    return p.state === 'roll' ? toward(p, e) : NONE;
  } },
  { for: 3, run: ({ p, e, hands, t, taps, fired }) => {                                   // a jump attack
    taps(hands, fired, 'j', [0.2], t, 'jump'); taps(hands, fired, 'a', [0.7], t, 'light');
    return p.grounded ? toward(p, e) : NONE;
  } },
  { for: 2, run: () => NONE },
]);

// The reaction pattern (counter attempts and parry windows): a press scheduled off the foe's own wind-up.
// Parryable exactly as src/sim/combat/signs.ts reads it (canParryHit); blue blows get a parry timed to land as the
// blow opens, red ones a dash. An opening riposte is taken the moment it shows; a staggered foe is closed on.
function reaction(ticks) {
  const st = { prev: [], sched: [], rip: 0 };
  const ph = { for: ticks, run: ({ p, e, hands, enemies }) => {
    for (let i = 0; i < enemies.length; i++) {
      const cur = enemies[i].state;
      if (cur === 'windup' && st.prev[i] !== 'windup') {
        const a = enemies[i].attack;
        const h = a && a.hits[enemies[i].hitIndex];
        if (h && !h.noParry && !h.echo && !h.erupt && !h.bolt && !h.pull && !h.prismFire) {
          st.sched.push({ at: hands.time + h.startup - 0.12, what: 'parry', done: false });
        } else st.sched.push({ at: hands.time + 0.12, what: 'roll', done: false });
      }
      if (cur === 'stagger' && st.prev[i] !== 'stagger' && near(p, enemies[i], 3)) hands.press('light');
      st.prev[i] = cur;
    }
    for (const s of st.sched) if (!s.done && hands.time >= s.at) { s.done = true; hands.press(s.what); }
    st.sched = st.sched.filter(s => !s.done);
    if (p.riposte > 0 && st.rip <= 0) hands.press('light');   // the counter strike, as soon as it opens
    st.rip = p.riposte;
    return near(p, e, 2) ? NONE : toward(p, e);
  } };
  return script([{ for: 3, run: ({ p, e }) => toward(p, e) }, ph]);
}

const finisherChain = script([
  { for: 3, run: ({ p, e }) => toward(p, e) },
  { for: 6, run: ({ p, e, hands, t, taps, fired }) => {                                  // landed blows fill Might
    const mash = []; for (let k = 0; k < 14; k++) mash.push(0.2 + k * 0.42);
    taps(hands, fired, 'm', mash, t, 'light');
    return toward(p, e);
  } },
  { for: 10, run: ({ p, e, hands, t, taps, fired }) => {                                 // light, light, heavy... on
    const lights = [], heavies = []; for (let c = 0; c < 8; c++) { lights.push(0.3 + c * 1.1, 0.85 + c * 1.1); heavies.push(1.4 + c * 1.1); }
    taps(hands, fired, 'l', lights, t, 'light');
    taps(hands, fired, 'h', heavies, t, 'heavy');
    if (e && e.state === 'stagger' && near(p, e, 2.5)) hands.press('stun');
    if (p.mightFull()) hands.press('execute');
    return toward(p, e);
  } },
  { for: 1, run: ({ p, e, hands, t }) => { if (p.mightFull()) hands.press('execute'); return toward(p, e); } },
]);

const takingHits = script([
  { for: 4, run: ({ p, e }) => toward(p, e) },
  { for: 5, run: () => NONE },                                                            // stand and take them
  { for: 11, run: ({ p, e }) => (p.isFree() && e ? toward(p, e) : NONE) },                // after a fall: back in
]);

// ---- The run -----------------------------------------------------------------------------

const SCENARIOS = [
  { name: 'movement', boss: 'hollow', kin: [], script: movement, ticks: 18 * 60 },
  { name: 'light-combo', boss: 'hollow', kin: ['hollow'], script: lightCombo, ticks: 17 * 60 },
  { name: 'counter-parry', boss: 'harpooner', kin: ['doorBrute', 'firstMate', 'powderMonkey'], script: reaction(18), ticks: 21 * 60 },
  { name: 'finisher-chain', boss: 'harpooner', kin: ['doorBrute', 'firstMate', 'powderMonkey'], script: finisherChain, ticks: 20 * 60 },
  { name: 'taking-hits', boss: 'hollow', kin: ['hollow', 'hollow'], script: takingHits, ticks: 20 * 60 },
];

function runScenario(def) {
  const { host: sim, late } = createEngine({ seed: SEED });
  sim.addBot('quill'); sim.start('arena', def.boss, def.kin); sim.setPlayers([]);
  const { Game, bots, CONFIG } = sim.inspect();
  const b = [...bots.values()][0];
  const rec = makeRecorder();
  const hands = makeHands(late, CONFIG, rec);
  const foes = Game.enemies.map(e => e.def.id || e.baseDef.id || null);
  const brain = { think(dt, p, enemies) {
    hands.tick(dt);
    let lock = null;
    for (const e of enemies) if (e.alive() && (!lock || Math.hypot(e.x - p.x, e.z - p.z) < Math.hypot(lock.x - p.x, lock.z - p.z))) lock = e;
    const mv = def.script.run({ p, e: lock, enemies, hands });
    return { mv, lock };
  } };
  // A respawn (spawnBot) replaces the bot's brain and body with fresh ones: hold the scripted brain in place and
  // hand the new body the same hands, so the pattern outlives a death.
  Object.defineProperty(b, 'brain', { get: () => brain, set() {}, configurable: true });
  const PS = late.PS;
  for (let t = 0; t < def.ticks; t++) {
    rec.begin(t);
    sim.tick(STEP);
    if (b.body.ctl !== hands) b.body.ctl = hands;
    rec.tick(b.body, Game, PS);   // the body may have changed (a respawn): the recorder follows b.body
  }
  const samples = rec.samples();
  return { name: def.name, boss: def.boss, foes, seed: SEED, ticks: def.ticks, samples };
}

const build = () => SCENARIOS.map(runScenario);
const hashOf = scenarios => crypto.createHash('sha1').update(JSON.stringify(scenarios)).digest('hex');

const verify = process.argv.includes('--verify');
const scenarios = build();
const hash = hashOf(scenarios);
const doc = { note: 'Story mode\'s player-side behaviour, recorded before the migration (tools/player-baseline.cjs; docs/migration/README.md)', step: STEP, every: EVERY, hash, scenarios };
const json = JSON.stringify(doc, null, 1) + '\n';
for (const s of scenarios) console.log(s.name, s.ticks / 60 + ' s,', s.samples.length, 'samples,', s.samples.reduce((n, x) => n + x.ev.length, 0), 'events');
console.log('hash', hash);
if (verify) {
  if (!fs.existsSync(OUT)) { console.error('no baseline to verify against: run node tools/player-baseline.cjs first'); process.exit(1); }
  const before = JSON.parse(fs.readFileSync(OUT, 'utf8'));
  if (before.hash === hash && JSON.stringify(before.scenarios) === JSON.stringify(scenarios)) { console.log('verify: no drift'); process.exit(0); }
  for (let i = 0; i < scenarios.length; i++) {
    const a = (before.scenarios || [])[i], b = scenarios[i];
    if (!a || a.name !== b.name) { console.error(`drift at scenario ${i}: ${a ? a.name : 'missing'} vs ${b.name}`); process.exit(1); }
    for (let j = 0; j < Math.max(a.samples.length, b.samples.length); j++) {
      const x = JSON.stringify(a.samples[j]), y = JSON.stringify(b.samples[j]);
      if (x !== y) { console.error(`drift in ${b.name} at sample ${j} (${b.samples[j].t} s):\n  baseline ${x}\n  fresh    ${y}`); process.exit(1); }
    }
  }
  process.exit(1);   // different hashes but the same scenarios: only possible if this file's shape moved
}
fs.mkdirSync(path.dirname(OUT), { recursive: true });
fs.writeFileSync(OUT, json);
console.log(verify ? '' : 'wrote ' + path.relative(process.cwd(), OUT));