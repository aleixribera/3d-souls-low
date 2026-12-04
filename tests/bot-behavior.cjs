'use strict';
// Real Player/Enemy regression: a waiting opponent must not leave a bot circling forever.
// node tests/bot-behavior.cjs
const assert = require('node:assert/strict');
const { createSimulation } = require('../server/headless.cjs');
const dt = 1 / 60;
function seeded(seed) {
  return () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; };
}
function waiting(boss, profile, hurt = false, seed = 17) {
  const sim = createSimulation(); sim.addBot(profile); sim.start('arena', boss); sim.setPlayers([]);
  const { Game, bot, bots } = sim.inspect(), b = [...bots.values()][0], p = b.body, e = Game.enemies[0];
  b.brain = bot.create(b.profile, seeded(seed)); p.ctl = b.brain.hands;
  // Freeze only the opponent's initiative: its real moves/phase, collision, damage and combat still apply.
  e.chooseAttack = e.react = e.breakOff = () => null; e.def = { ...e.def, speed: 0, approach: 0 }; e.cooldown = 0;
  p.x = e.x; p.z = e.z + e.radius + p.radius + 2.2; p.y = e.y; p.savePrev(); e.wake(p);
  if (hurt) p.hp = p.maxHp * 0.4;
  return { sim, b, p, e };
}

// Build up patience without moving the bodies, as when collision or a wary opponent stops an approach.
function observe(b, p, enemies, seconds) {
  for (let i = 0; i < seconds * 60; i++) { b.brain.think(dt, p, enemies, []); b.brain.hands.clear(); }
}

// The file's four parts run as parallel jobs in the node group (tests/run-all.cjs, ARENA_PART=k/n); alone, all four run.
const partOf = /^(\d+)\/(\d+)$/.exec(process.env.ARENA_PART || '');
if (process.env.ARENA_PART && !partOf) throw new Error(`ARENA_PART must be k/n, not "${process.env.ARENA_PART}"`);
const part = (k, body) => { if (!partOf || (k - 1) % +partOf[2] === partOf[1] - 1) body(); };

const profiles = ['quill', 'maren', 'tobin'];
const bosses = createSimulation().catalog().bosses.map(b => b.id);

part(1, () => {
  const stalled = []; let count = 0, slowest = 0;
  for (const boss of bosses) for (const profile of profiles) for (const hurt of [false, true]) {
    const { sim, p, e } = waiting(boss, profile, hurt);
    const hp = e.hp; let time = 0;
    for (; time < 14; time += dt) {
      sim.setPlayers([]); sim.tick(dt);
      if (e.hp < hp) break;
    }
    if (e.hp >= hp) stalled.push(boss + '/' + profile + (hurt ? '/hurt' : ''));
    slowest = Math.max(slowest, time); count++;
  }
  assert.deepEqual(stalled, [], 'bots must initiate real damage against a waiting boss, including while looking for a heal');
  console.log('Bot initiative: ' + count + ' boss/profile/health combinations, slowest first damage ' + slowest.toFixed(2) + 's.');

  // Observe movement with an intentionally short hypothetical opening. Each companion should hold a distinct
  // plan for a useful interval, then change it, instead of re-rolling its approach every fixed step.
  const movement = {};
  for (const profile of profiles) {
    const { sim, b, p, e } = waiting('kingsBlade', profile);
    b.brain = sim.inspect().bot.create(b.profile, () => 0.5); p.ctl = b.brain.hands;
    const to = { x: e.x - p.x, z: e.z - p.z }, dist = Math.hypot(to.x, to.z);
    const first = b.brain.think(dt, p, [e], []).mv;
    movement[profile] = { inward: (first.x * to.x + first.z * to.z) / dist,
      sideways: Math.abs(first.x * to.z - first.z * to.x) / dist };
    const plan = b.brain.tactic;
    for (let i = 0; i < 60; i++) { b.brain.hands.clear(); b.brain.think(dt, p, [e], []); }
    assert.equal(b.brain.tactic, plan, profile + ' keeps its movement plan for more than a frame');
    for (let i = 0; i < 150; i++) { b.brain.hands.clear(); b.brain.think(dt, p, [e], []); }
    assert.notEqual(b.brain.tactic, plan, profile + ' varies its plan after a few seconds');
  }
  assert.ok(movement.maren.inward > movement.quill.inward && movement.quill.inward > 0 && movement.tobin.inward < 0,
    'Maren pressures, Quill closes on a flank, and Tobin first baits at range');
  assert.ok(movement.quill.sideways > movement.maren.sideways, 'Quill circles more strongly than Maren');
  {
    const { b, p, e } = waiting('kingsBlade', 'quill');
    p.z = e.z + e.radius + p.radius + 0.7;
    observe(b, p, [e], 10);
    for (let i = 0; i < 30 && !b.brain.hands.peek('light'); i++) b.brain.think(dt, p, [e], []);
    assert.ok(b.brain.hands.peek('light'), 'a rested bot probes even when the theoretical counter window is too short');
  }
  {
    const { sim, b, p, e } = waiting('kingsBlade', 'quill', false, 18);   // a seed whose bot does not slip this roll (CONFIG.bot.slip)
    p.z = e.z + e.radius + p.radius + 0.7;
    observe(b, p, [e], 10);
    // A different boss is a threat too: probing the target must never override defence against its partner.
    const other = createSimulation();
    other.addBot(); other.start('arena', 'giant');
    const threat = other.inspect().Game.enemies[0];
    threat.x = p.x; threat.z = p.z - 2; threat.y = p.y; threat.yaw = 0;
    const attack = threat.baseDef.attacks.find(a => !a.projectile && a.hits.length === 1 && !a.hits[0].leap && !a.hits[0].blink);
    assert.ok(attack, 'the defence fixture uses a real single-hit boss attack');
    threat.beginAttack(attack); threat.stateTime = attack.hits[0].startup - 0.01;
    let defended = false;
    for (let i = 0; i < 20; i++) {
      b.brain.think(dt, p, [e, threat], []);
      assert.ok(!b.brain.hands.peek('light') && !b.brain.hands.peek('heavy'), 'a known incoming blow vetoes a probe');
      if (b.brain.hands.peek('roll') || b.brain.hands.peek('parry')) { defended = true; break; }
    }
    assert.ok(defended, 'the impatient bot still rolls or parries an actual blow');
    b.brain.hands.clear();
    const bolt = { x: p.x, z: p.z - 1, vx: 0, vz: 10, size: 0.1 };
    b.brain.think(dt, p, [e], [], [bolt]);
    assert.ok(b.brain.hands.peek('roll') && !b.brain.hands.peek('light'), 'an incoming bolt also vetoes a probe');
  }
  console.log('Bot personalities: distinct movement, persistent and varied plans, partner defence and projectile defence passed.');

  // Arena tracking covers every corner, even when the opponent is idle and facing away.
  for (const profile of profiles) {
    for (const enemy of ['hollow', ...bosses]) {
      const sim = createSimulation(); sim.addBot(profile); sim.start('arena', enemy); sim.setPlayers([]);
      const { Game, bots } = sim.inspect(), b = [...bots.values()][0], p = b.body, e = Game.duel;
      assert.equal(Game.level.fullTracking, true, enemy + ' arena enables full tracking');
      p.x = -16; p.z = -11; p.y = e.y; p.savePrev();
      e.x = 16; e.z = 11; e.yaw = Math.atan2(e.x - p.x, e.z - p.z); e.setState('idle'); e.savePrev();
      const decision = b.brain.think(dt, p, [e], []);
      assert.equal(decision.lock, e, profile + ' notices ' + enemy + ' across the arena');
      sim.setPlayers([]); sim.tick(dt);
      assert.ok(!e.in('unaware'), enemy + ' notices the bot across the arena while facing away');
      assert.equal(e.netTarget, p.id, 'server targeting keeps the arena-wide opponent');
    }
    const sim = createSimulation(); sim.addBot(profile); sim.start('arena', 'giant', ['pillagerCaptain']); sim.setPlayers([]);
    const { Game, bots } = sim.inspect(), b = [...bots.values()][0], p = b.body, first = Game.duel;
    const next = Game.enemies.find(e => e !== first);
    p.x = -16; p.z = -11; p.savePrev();
    first.x = p.x + 2; first.z = p.z; first.savePrev();
    next.x = 16; next.z = 11; next.setState('idle'); next.savePrev();
    b.brain.think(dt, p, Game.enemies, []);
    assert.equal(b.brain.target, first, 'the bot starts on the nearby boss');
    first.deplete();
    const distance = Math.hypot(p.x - next.x, p.z - next.z);
    for (let i = 0; i < 120; i++) { sim.setPlayers([]); sim.tick(dt); }
    assert.equal(b.brain.target, next, profile + ' picks up the distant survivor after a kill');
    assert.ok(Math.hypot(p.x - next.x, p.z - next.z) < distance - 2, 'the bot rejoins the fight');
  }
  {
    const { sim, b, p, e } = waiting('giant', 'quill');
    const { Game } = sim.inspect();
    Game.level = { ...Game.level, fullTracking: false };
    p.x = -16; p.z = -11; e.x = 16; e.z = 11;
    e.yaw = Math.atan2(e.x - p.x, e.z - p.z); e.setState('idle');
    assert.equal(b.brain.think(dt, p, [e], []).lock, null, 'ordinary level detection keeps its distance limit');
    sim.setPlayers([]); sim.tick(dt);
    assert.ok(e.in('unaware'), 'ordinary level enemies retain their sight cone and notice range');
  }
  console.log('Arena tracking: all profiles and 13 enemy/boss definitions, far survivor reacquisition and ordinary detection passed.');
});

part(2, () => {
  // Repeated rolls against the same real strike should use several directions, rather than a fixed side.
  for (const profile of profiles) {
    const directions = new Set();
    for (let seed = 1; seed <= 48; seed++) {
      const { b, p, e, sim } = waiting('hollow', profile, false, seed);
      b.brain = sim.inspect().bot.create({ ...b.profile, parry: 0 }, seeded(seed)); p.ctl = b.brain.hands;
      p.x = e.x; p.z = e.z + e.radius + p.radius + 1.2; e.yaw = 0;
      const attack = e.baseDef.attacks.find(a => !a.projectile && !a.box.ring && a.hits.length === 1 && !a.hits[0].leap);
      e.beginAttack(attack); e.stateTime = attack.hits[0].startup - 0.01;
      for (let i = 0; i < 20; i++) {
        const decision = b.brain.think(dt, p, [e], []);
        if (b.brain.hands.peek('roll')) {
          directions.add(Math.round(Math.atan2(decision.mv.x, decision.mv.z) * 4 / Math.PI)); break;
        }
      }
    }
    assert.ok(directions.size >= 3, profile + ' varies roll direction against the same strike (' + [...directions] + ')');
  }
  console.log('Bot rolls: each personality used at least three dodge directions against the same attack.');
});

part(3, () => {
  // A large theoretical opening must not erase a deliberate bait/reposition plan.
  {
    const { sim, b, p, e } = waiting('giant', 'quill');
    b.brain = sim.inspect().bot.create({ ...b.profile, patterns: { bait: 1 } }, seeded(40)); p.ctl = b.brain.hands;
    e.cooldown = 30;
    const to = { x: e.x - p.x, z: e.z - p.z };
    const decision = b.brain.think(dt, p, [e], []);
    assert.ok(decision.mv.x * to.x + decision.mv.z * to.z < 0, 'a baiting bot backs out even with a long safe opening');
    assert.ok(!b.brain.hands.peek('light') && !b.brain.hands.peek('heavy'), 'baiting does not automatically become a swing');
    e.setState('parried'); e.stateTime = 0; p.z = e.z + e.radius + p.radius + 0.7; p.riposte = 1;
    b.brain.think(dt, p, [e], []);
    assert.ok(b.brain.hands.peek('heavy') || b.brain.hands.peek('light'), 'a real riposte opportunity immediately overrides baiting');
  }
  {
    const { sim, b, p, e } = waiting('giant', 'quill');
    b.brain = sim.inspect().bot.create({ ...b.profile, patterns: { pressure: 1 }, burst: [1, 1], reset: [1, 1], heavy: 0, jump: 0 }, seeded(83)); p.ctl = b.brain.hands;
    e.cooldown = 30;
    let wasAttacking = false, finished = false, retreatFrames = 0, lastDistance = Math.hypot(p.x - e.x, p.z - e.z), hits = 0, lastHp = e.hp;
    for (let i = 0; i < 12 * 60; i++) {
      sim.setPlayers([]); sim.tick(dt);
      if (e.hp < lastHp) hits++; lastHp = e.hp;
      if (wasAttacking && !p.isAttacking()) finished = true;
      const distance = Math.hypot(p.x - e.x, p.z - e.z);
      if (finished && !p.isAttacking() && p.state !== 'roll' && distance > lastDistance + 0.01) retreatFrames++;
      lastDistance = distance; wasAttacking = p.isAttacking();
    }
    assert.ok(retreatFrames >= 15, 'a completed attack burst is followed by a visible retreat');
    assert.ok(hits >= 2, 'the bot returns to attack after regrouping');
  }

  // Combo decisions are made once per swing. A declined chain must not be retried every frame until it succeeds.
  {
    let declined = false;
    for (let seed = 1; seed < 30 && !declined; seed++) {
      const { sim, b, p, e } = waiting('giant', 'quill', false, seed);
      e.cooldown = 30;
      p.z = e.z + e.radius + p.radius + 0.7;
      p.attack = p.def.moveset.attacks.light; p.attackT = p.attack.hits[0].startup + 0.01; p.setState('attack');
      b.brain.think(dt, p, [e], []);
      if (b.brain.hands.peek('light')) continue;
      declined = true;
      for (let i = 0; i < 30; i++) {
        b.brain.hands.clear(); b.brain.think(dt, p, [e], []);
        assert.ok(!b.brain.hands.peek('light'), 'a declined combo remains declined for this swing');
      }
    }
    assert.ok(declined, 'ordinary openings sometimes end after one attack');
  }
  console.log('Bot tempo: baiting survives safe windows, key openings override it, bursts retreat and re-engage, and combos are chosen once.');

  // Check the requested reduction across repeated eligible parry opportunities, without player animation hiding a parry.
  for (const profile of profiles) {
    const { sim, b, p, e } = waiting('hollow', profile);
    b.brain = sim.inspect().bot.create({ ...b.profile, evade: 0, jumpDodge: 0 }, seeded(514)); p.ctl = b.brain.hands;
    p.z = e.z + e.radius + p.radius + 0.7; e.yaw = 0;
    const attack = e.baseDef.attacks.find(a => !a.noParry && !a.rollOnly && !a.projectile && a.hits.length === 1);
    let parries = 0, responses = 0;
    for (let sample = 0; sample < 2000; sample++) {
      b.brain.hands.clear(); e.beginAttack(attack); e.stateTime = attack.hits[0].startup - 0.01;
      for (let i = 0; i < 20; i++) {
        b.brain.think(dt, p, [e], []);
        if (b.brain.hands.peek('parry') || b.brain.hands.peek('roll')) {
          parries += Number(b.brain.hands.peek('parry')); responses++; break;
        }
      }
    }
    // A slipped roll (BOT_MOODS[].slip, v7.52.0) can be late: in this frozen fixture the blow never opens, so it never fires.
    // Without the old last-stand forward rolls (pass 32), which never slip, about 3-5% of rolls slipped late here; with
    // the slips doubled in v7.65.0 (bots that fall in Boss Rush), about 7%; with three in four slips late and no steadier rolls when hurt (v7.69.0), about 13%.
    assert.ok(responses >= 2000 * 0.82, 'every eligible blow but a rare late slip gets a defensive response: ' + responses);
    const rate = parries / responses;
    assert.ok(Math.abs(rate - b.profile.parry * 0.1) < 0.025, profile + ' parry rate is one tenth of its former preference (' + (rate * 100).toFixed(1) + '%)');
    console.log(profile + ': parried ' + parries + '/' + responses + ' eligible blows.');
  }

  // Defensive jumping uses ordinary Player physics and low hitboxes; it is not a free invulnerability state.
  {
    const { sim, b, p, e } = waiting('giant', 'maren');
    b.brain = sim.inspect().bot.create({ ...b.profile, parry: 0, evade: 0, jumpDodge: 1 }, seeded(7)); p.ctl = b.brain.hands;
    p.z = e.z + e.radius + p.radius + 0.5; p.vx = p.vz = 0; e.yaw = 0;
    const attack = e.baseDef.attacks.find(a => a.id === 'stomp');
    e.beginAttack(attack); e.holdLeft = 0;
    const hp = p.hp; let jumped = false, cleared = false;
    for (let i = 0; i < 3 * 60; i++) {
      sim.setPlayers([]); sim.tick(dt);
      if (p.state === 'jump' || p.state === 'fall') jumped = true;
      if (e.hitbox && e.hitbox.overlaps({ ...p, y: e.y, grounded: true }) && !e.hitbox.overlaps(p) && p.y > e.y) cleared = true;
      if (e.state === 'recover') break;
    }
    assert.ok(jumped && cleared, 'the bot jumps and physically clears the stomp while a grounded body would be hit');
    assert.equal(p.hp, hp, 'the jump avoids the real attack damage');
  }
  {
    const { sim, b, p, e } = waiting('hollow', 'maren');
    b.brain = sim.inspect().bot.create({ ...b.profile, parry: 0, evade: 0, jumpDodge: 1 }, seeded(7)); p.ctl = b.brain.hands;
    p.z = e.z + e.radius + p.radius + 0.7; e.yaw = 0;
    const attack = e.baseDef.attacks.find(a => !a.projectile && a.hits.length === 1);
    e.beginAttack(attack);
    let rolled = false;
    for (let i = 0; i < 2 * 60; i++) {
      const decision = b.brain.think(dt, p, [e], []);
      assert.ok(!b.brain.hands.peek('jump'), 'a tall swing never gets a defensive jump');
      if (b.brain.hands.peek('roll')) { rolled = true; break; }
      e.stateTime += dt;
    }
    assert.ok(rolled, 'an unjumpable attack keeps its roll response');
  }
  console.log('Bot jump defence: real clearance and no damage against a low stomp; tall attacks retain rolls.');

  {
    const { sim, b, p, e } = waiting('giant', 'quill');
    b.brain = sim.inspect().bot.create({ ...b.profile, patterns: { bait: 1 }, greed: 0, parry: 0, evade: 1, jumpDodge: 0 }, seeded(21)); p.ctl = b.brain.hands;
    p.z = e.z + e.radius + p.radius + 1.2; e.yaw = 0;
    const attack = e.baseDef.attacks.find(a => a.id === 'sweep');
    e.beginAttack(attack);
    const hp = p.hp; let rolled = false, movedOut = false, farthest = 0;
    for (let i = 0; i < 3 * 60; i++) {
      sim.setPlayers([]); sim.tick(dt);
      if (p.state === 'roll') rolled = true;
      if (e.hitbox && !e.hitbox.overlaps(p)) movedOut = true;
      farthest = Math.max(farthest, Math.hypot(p.x - e.x, p.z - e.z));
      if (e.state === 'recover') break;
    }
    assert.ok(movedOut && !rolled && p.hp === hp, 'with enough room and wind-up, the bot walks clear and stays out until the swing closes');
    assert.ok(farthest < 7, 'walking evasion stops once clear instead of retreating for the whole wind-up');
  }
  {
    const { sim, p, e } = waiting('giant', 'maren'), brain = sim.inspect().bot;
    const stomp = e.baseDef.attacks.find(a => a.id === 'stomp'), low = stomp.hits[0];
    assert.ok(brain.jumpLead(e, { attack: stomp, hit: low, index: 0 }, p), 'a low stomp can physically be cleared');
    const chain = { ...stomp, hits: [low, { startup: 0.1, active: 0.15, box: { w: 4, d: 4, h: 4, fwd: 1, y: 2 } }] };
    assert.equal(brain.jumpLead(e, { attack: chain, hit: low, index: 0 }, p), null, 'a quick follow-up vetoes a jump commitment');
    const bolt = { ...stomp, projectile: { speed: 20 } };
    assert.equal(brain.jumpLead(e, { attack: bolt, hit: low, index: 0 }, p), null, 'projectiles do not acquire jump evasion');
  }
  console.log('Bot spacing: a safe walking escape avoids damage without a roll; fast follow-ups and projectiles veto jumping.');

  // Pass 38 (Aleix, after v7.57.0: "they roll when the hitbox is nowhere near them, e.g. behind the boss"): a bot rolls
  // only at a blow whose real reach and arc (box, dash, lunge, how far the boss can still turn) can cover where it
  // stands. Behind the Pillager Captain, its dashing thrust (tracking hard, then a 6 m dash) goes the other way: no
  // roll, and standing there takes no damage. Its double spin reaches all round: a roll. In front, the thrust: a roll.
  {
    const firstResponse = (attackId, behind) => {
      const { sim, b, p, e } = waiting('pillagerCaptain', 'maren');
      b.brain = sim.inspect().bot.create({ ...b.profile, parry: 0, evade: 0, jumpDodge: 0 }, seeded(5)); p.ctl = b.brain.hands;
      e.yaw = 0; p.z = e.z + (behind ? -1 : 1) * (e.radius + p.radius + 1.2);
      const attack = e.baseDef.attacks.find(a => a.id === attackId);
      e.beginAttack(attack); e.holdLeft = 0;
      for (let i = 0; i < 2 * 60 && e.state === 'windup'; i++) {
        b.brain.hands.clear(); b.brain.think(dt, p, [e], []);
        if (b.brain.hands.peek('roll')) return 'roll';
        e.stateTime += dt;
      }
      return 'none';
    };
    assert.equal(firstResponse('captainThrust', true), 'none', 'behind the boss, a frontal dashing thrust gets no roll');
    assert.equal(firstResponse('captainWheel', true), 'roll', 'behind the boss, a wheel that reaches all round gets a roll');
    assert.equal(firstResponse('captainThrust', false), 'roll', 'in front of the boss, the same thrust gets a roll');
    // The real thing: the thrust plays out with the bot free to act behind the boss. It never rolls and is never hit.
    const { sim, b, p, e } = waiting('pillagerCaptain', 'maren');
    b.brain = sim.inspect().bot.create({ ...b.profile, parry: 0, evade: 0, jumpDodge: 0 }, seeded(5)); p.ctl = b.brain.hands;
    e.yaw = 0; p.z = e.z - (e.radius + p.radius + 1.2); p.savePrev();
    e.beginAttack(e.baseDef.attacks.find(a => a.id === 'captainThrust')); e.holdLeft = 0;
    const hp = p.hp; let rolled = false;
    for (let i = 0; i < 3 * 60 && e.state !== 'recover'; i++) {
      sim.setPlayers([]); sim.tick(dt);
      if (p.state === 'roll') rolled = true;
    }
    assert.ok(!rolled && p.hp === hp, 'a bot behind the boss lets the thrust go by, unhurt (rolled ' + rolled + ', hp ' + hp + ' > ' + p.hp + ')');
  }
  console.log('Bot reach: behind the boss a frontal dash gets no roll and does no harm; a spin that reaches all round, or the thrust in front, gets one.');

  for (const profile of profiles) {
    let jumps = 0, rolls = 0;
    for (let seed = 1; seed <= 40; seed++) {
      const { sim, b, p, e } = waiting('giant', profile);
      b.brain = sim.inspect().bot.create({ ...b.profile, parry: 0, evade: 0 }, seeded(seed * 131)); p.ctl = b.brain.hands;
      p.z = e.z + e.radius + p.radius + 0.5; p.vx = p.vz = 0; e.yaw = 0;
      // Late in the wind-up: given the whole of it, a bot now walks out past the stomp's reach instead (v7.52.0).
      e.beginAttack(e.baseDef.attacks.find(a => a.id === 'stomp')); e.holdLeft = 0; e.stateTime = e.attack.hits[0].startup - 0.55;   // 0.55 s before it lands (pass 72: from its end, as its wind-up changes)
      for (let i = 0; i < 2 * 60; i++) {
        sim.setPlayers([]); sim.tick(dt);
        if (p.state === 'jump') { jumps++; break; }
        if (p.state === 'roll') { rolls++; break; }
      }
    }
    assert.ok(jumps > 0 && rolls > jumps && jumps + rolls === 40, `${profile} sometimes jumps a low stomp, usually rolls, and never gets stuck deciding (${jumps} jumps, ${rolls} rolls)`);
    console.log(profile + ': ' + jumps + ' jumps and ' + rolls + ' rolls over 40 eligible low attacks.');
  }
});

part(4, () => {
  {
    const { sim, b, p, e } = waiting('giant', 'maren');
    b.brain = sim.inspect().bot.create({ ...b.profile, parry: 0, evade: 0, jumpDodge: 1 }, seeded(7)); p.ctl = b.brain.hands;
    p.z = e.z + e.radius + p.radius + 0.5; p.vx = p.vz = 0; e.yaw = 0;
    const otherSim = createSimulation(); otherSim.addBot(); otherSim.start('arena', 'hollow');
    const other = otherSim.inspect().Game.duel;
    other.x = p.x; other.z = p.z + 1.7; other.yaw = Math.PI;
    const tall = other.baseDef.attacks.find(a => !a.projectile && a.hits.length === 1);
    e.beginAttack(e.baseDef.attacks.find(a => a.id === 'stomp')); e.holdLeft = 0; e.stateTime = e.attack.hits[0].startup - 0.4;
    other.beginAttack(tall); other.stateTime = tall.hits[0].startup - 0.3;
    let rolled = false;
    for (let i = 0; i < 40; i++) {
      b.brain.think(dt, p, [e, other], []);
      assert.ok(!b.brain.hands.peek('jump'), 'another incoming attack vetoes a jump over the low attack');
      if (b.brain.hands.peek('roll')) { rolled = true; break; }
      e.stateTime += dt; other.stateTime += dt;
    }
    assert.ok(rolled, 'overlapping threats retain a grounded emergency dodge');
  }

  {
    const { sim, b, p, e } = waiting('giant', 'tobin');
    b.brain = sim.inspect().bot.create({ ...b.profile, patterns: { bait: 1 }, heavy: 0, jump: 0 }, seeded(19)); p.ctl = b.brain.hands;
    p.z = e.z + 6; p.vx = p.vz = 0;
    e.attack = e.baseDef.attacks.find(a => a.id === 'sweep'); e.setState('recover'); e.stateTime = 0;
    const hp = e.hp;
    for (let i = 0; i < 2 * 60 && e.hp === hp; i++) { sim.setPlayers([]); sim.tick(dt); }
    assert.ok(e.hp < hp, 'a bot pursues a recovery opening long enough to close and hit, rather than abandoning it mid-approach');
  }

  {
    const choice = atEdge => {
      const { sim, b, p, e } = waiting('giant', 'maren');
      b.brain = sim.inspect().bot.create({ ...b.profile, parry: 0, evade: 0, jumpDodge: 1 }, () => 0.5); p.ctl = b.brain.hands;
      e.x = atEdge ? 15.7 : 0; e.z = 0; e.yaw = Math.PI / 2;
      p.x = e.x + 1.8; p.z = 0; p.vx = 1.1; p.vz = 0;
      e.beginAttack(e.baseDef.attacks.find(a => a.id === 'stomp')); e.holdLeft = 0; e.stateTime = e.attack.hits[0].startup - 0.18;
      for (let i = 0; i < 20; i++) {
        b.brain.think(dt, p, [e], []);
        if (b.brain.hands.peek('jump')) return 'jump';
      }
      e.stateTime = e.attack.hits[0].startup - 0.05;
      for (let i = 0; i < 10; i++) b.brain.think(dt, p, [e], []);
      return b.brain.hands.peek('roll') ? 'roll' : 'none';
    };
    assert.equal(choice(false), 'jump', 'a clear landing path permits the eligible jump');
    assert.equal(choice(true), 'roll', 'drift beyond the arena edge vetoes a jump and falls back to a roll');
  }


  // Greed is a bounded choice, and the resulting trade goes through ordinary Player/Enemy hitboxes.
  function trade(greed) {
    const { sim, b, p, e } = waiting('giant', 'quill');
    b.brain = sim.inspect().bot.create({ ...b.profile, patterns: { pressure: 1 }, greed, forward: 0,
      heavy: 0, jump: 0, parry: 0, evade: 0, jumpDodge: 0 }, () => (greed ? 0.1 : 0.55)); p.ctl = b.brain.hands;   // careful at 0.55: above every mood's slip chance (0.5 at most since v7.65.0)
    p.z = e.z + e.radius + p.radius + 0.5; p.vx = p.vz = 0; e.yaw = 0; e.cooldown = 30;
    observe(b, p, [e], 2.9);
    e.beginAttack(e.baseDef.attacks.find(a => a.id === 'sweep')); e.stateTime = e.attack.hits[0].startup - 0.55;   // pass 308: a light needs 0.34 s to come out (was 0.2), so the trade opens earlier
    const hp = p.hp, bossHp = e.hp; let attacked = false;
    for (let i = 0; i < 60; i++) {
      sim.setPlayers([]); sim.tick(dt); attacked ||= p.isAttacking();
      if (p.hp < hp) {
        // The server resumes the brain after the normal hit-pause.
        for (let j = 0; j < 30; j++) { sim.setPlayers([]); sim.tick(dt); }
        break;
      }
    }
    return { hp: p.hp, initialHp: hp, damage: bossHp - e.hp, attacked, risking: b.brain.risking };
  }
  const carefulTrade = trade(0), greedyTrade = trade(1);
  assert.equal(carefulTrade.hp, carefulTrade.initialHp, 'ordinary defence still avoids the telegraphed sweep');
  assert.ok(greedyTrade.attacked && greedyTrade.damage > 0, 'greed takes a real extra hit before the boss recovers');
  assert.ok(greedyTrade.hp < greedyTrade.initialHp, 'the boss can punish a greedy swing with real damage');
  assert.equal(greedyTrade.risking, false, 'being hit ends the greedy exchange');

  // A greed decision can extend a combo that no longer fits the fully safe window.
  for (const greed of [0, 1]) {
    const { sim, b, p, e } = waiting('giant', 'quill');
    b.brain = sim.inspect().bot.create({ ...b.profile, patterns: { pressure: 1 }, greed, forward: 0,
      heavy: 0, jump: 0, parry: 0, evade: 0, jumpDodge: 0 }, () => 0.1); p.ctl = b.brain.hands;
    p.z = e.z + e.radius + p.radius + 0.5; e.yaw = 0; e.cooldown = 30;
    observe(b, p, [e], 2.9);
    p.attack = p.def.moveset.attacks.light; p.attackT = 0.45; p.setState('attack');
    e.beginAttack(e.baseDef.attacks.find(a => a.id === 'sweep')); e.stateTime = e.attack.hits[0].startup - 0.6;
    b.brain.think(dt, p, [e], []);
    assert.equal(b.brain.hands.peek('light'), !!greed, 'only the greedy exchange squeezes in the unsafe combo extension');
  }

  // A forward dodge may collide with the boss or land in the swing. It still cannot choose a wall/ledge path.
  for (const atWall of [false, true]) {
    const { sim, b, p, e } = waiting('giant', 'quill');
    b.brain = sim.inspect().bot.create({ ...b.profile, greed: 0, forward: 1, parry: 0, evade: 0, jumpDodge: 0 }, () => 0.1);
    p.ctl = b.brain.hands;
    e.x = atWall ? 17.3 : 0; e.z = 0; e.yaw = -Math.PI / 2;
    p.x = e.x - 1.8; p.z = 0; p.vx = p.vz = 0;
    e.beginAttack(e.baseDef.attacks.find(a => a.id === 'sweep')); e.stateTime = e.attack.hits[0].startup - 0.05;
    let direction;
    for (let i = 0; i < 20; i++) {
      const result = b.brain.think(dt, p, [e], []);
      if (b.brain.hands.peek('roll')) { direction = result.mv; break; }
    }
    assert.ok(direction, 'the forward-roll fixture makes a defensive choice');
    assert.ok(atWall ? direction.x < 0.1 : direction.x > 0.9,
      atWall ? 'a forward path into the arena wall falls back to an escape' : 'the bot sometimes rolls straight toward the boss');
  }

  // An aid, not a carry (pass 32): a lone bot does not press harder once its party has fallen, and a hurt bot with no
  // flask left, or the boss's mark while someone else can fight it, takes no greedy trade.
  function riskOver(seconds, { allies = [], hp = 1, flasks = null, target, person = false } = {}) {
    const { sim, b, p, e } = waiting('giant', 'tobin');
    if (person) allies = [{ botId: null, x: e.x, z: e.z - e.radius - 2, radius: 0.4, alive: () => true }];
    b.brain = sim.inspect().bot.create({ ...b.profile, greed: 1, forward: 0 }, seeded(5)); p.ctl = b.brain.hands;
    p.z = e.z + e.radius + p.radius + 0.5; e.cooldown = 30; p.hp = p.maxHp * hp;
    if (flasks !== null) p.item('flask').count = flasks;
    e.netTarget = target === undefined ? null : target === 'me' ? p.botId : target;
    let risked = false, late = false;
    for (let i = 0; i < seconds * 60; i++) {
      b.brain.think(dt, p, [e], allies); b.brain.hands.clear();
      risked ||= b.brain.risking; if (i >= 12 * 60) late ||= b.brain.risking;
    }
    return { risked, late };
  }
  {
    const alone = riskOver(18), withHuman = riskOver(18, { allies: [{ botId: null, alive: () => true }] });
    assert.ok(alone.risked && withHuman.risked, 'a healthy greedy bot takes greedy trades');
    assert.equal(riskOver(18).late, withHuman.late, 'a bot with no living person beside it is no greedier than one with');
    assert.equal(riskOver(18, { hp: 0.15 }).risked, false, 'a badly hurt bot takes no greedy trade');
    assert.equal(riskOver(18, { hp: 0.3, flasks: 0 }).risked, false, 'a hurt bot with no flask left takes no greedy trade');
    assert.equal(riskOver(18, { target: 'me', person: true }).risked, false, "the boss's mark gives way when someone else can fight it");
    assert.ok(riskOver(18, { target: 'me' }).risked, "alone, the boss's mark still fights");
  }
  // Room: a bot steps out of a person's lane to the boss, and never stands on top of them.
  {
    const { sim, b, p, e } = waiting('giant', 'quill');
    e.cooldown = 30;
    const front = e.radius + 1.0;
    const person = { id: 'p0', x: e.x, y: e.y, z: e.z + front + 0.4, yaw: Math.PI, hp: 100, state: 'idle', stateTime: 0, grounded: true };
    p.x = e.x + 0.3; p.z = person.z + 1.4; p.vx = p.vz = 0; p.savePrev();
    let worstLane = Infinity, closest = Infinity;
    for (let i = 0; i < 6 * 60; i++) {
      sim.setPlayers([person]); sim.tick(dt); e.cooldown = 30;
      if (i >= 3 * 60) {
        const lane = Math.abs(Math.atan2(Math.sin(Math.atan2(p.x - e.x, p.z - e.z) - Math.atan2(person.x - e.x, person.z - e.z)), Math.cos(Math.atan2(p.x - e.x, p.z - e.z) - Math.atan2(person.x - e.x, person.z - e.z))));
        worstLane = Math.min(worstLane, lane); closest = Math.min(closest, Math.hypot(p.x - person.x, p.z - person.z));
      }
    }
    assert.ok(worstLane > 0.45, `the bot leaves the person's lane to the boss (closest ${worstLane.toFixed(2)} rad off it)`);
    assert.ok(closest > 1.6, `the bot keeps its distance from the person (closest ${closest.toFixed(2)} m)`);
    console.log(`Bot room: ${worstLane.toFixed(2)} rad off the person's lane at worst, ${closest.toFixed(2)} m from them at closest.`);
  }
  // A thick ring touches a body when its outer edge arrives, not its middle (pass 32: bots used to roll after Hollis's
  // ring burst had already caught them, at full health; since pass 44 it is The Gilt Cracks).
  for (const dist of [3.8, 6]) {
    const { sim, b, p, e } = waiting('hollis', 'maren');
    b.brain = sim.inspect().bot.create({ ...b.profile, parry: 0, evade: 0, jumpDodge: 0, forward: 0 }, () => 0.5); p.ctl = b.brain.hands;
    e.cooldown = 30; e.yaw = 0; p.x = e.x; p.z = e.z + dist; p.vx = p.vz = 0; p.savePrev();
    e.beginAttack(e.baseDef.attacks.find(a => a.id === 'giltCracks'));
    const hp = p.hp;
    for (let i = 0; i < 5 * 60; i++) { sim.setPlayers([]); sim.tick(dt); }
    assert.equal(p.hp, hp, `a bot ${dist} m out rolls through The Gilt Cracks' ring`);
  }
  console.log('Bot risk: real punishable trades, greedy combo extensions, forward dodges, wall vetoes and caution passed.');


  // Forward rolls are not secretly given extra i-frames: a wide sweep can catch their early roll/blocked landing.
  const rollHits = {}, slipped = [0, 0];
  for (const forward of [0, 1]) {
    let hits = 0;
    for (let seed = 1; seed <= 32; seed++) {
      const { sim, b, p, e } = waiting('giant', 'quill');
      b.brain = sim.inspect().bot.create({ ...b.profile, greed: 0, forward, parry: 0, evade: 0, jumpDodge: 0 }, seeded(seed));
      p.ctl = b.brain.hands; p.z = e.z + e.radius + p.radius + 0.5; p.vx = p.vz = 0; e.yaw = 0;
      e.beginAttack(e.baseDef.attacks.find(a => a.id === 'sweep')); e.stateTime = e.attack.hits[0].startup - 0.5;   // room for the notice (CONFIG.bot.notice) before an early roll
      for (let i = 0; i < 70; i++) {
        sim.setPlayers([]); sim.tick(dt);
        if (e.state === 'recover') break;
      }
      // A slipped roll (BOT_MOODS[].slip) is meant to be caught sometimes; this checks the rolls that went as planned.
      if (b.brain.tally.slips) slipped[forward]++; else hits += Number(p.hp < p.maxHp);
    }
    rollHits[forward] = hits;
  }
  assert.ok(slipped[0] < 32, 'most of these rolls go as planned (' + slipped[0] + ' slipped)');
  assert.equal(rollHits[0], 0, 'the ordinary geometric escape still clears the sweep');
  assert.ok(rollHits[1] > 0 && rollHits[1] < 32, `forward gambles can succeed or be punished by the same real sweep (${rollHits[1]} of ${32 - slipped[1]} caught)`);
  console.log('Forward rolls: ' + rollHits[1] + '/32 punished; ordinary escapes ' + rollHits[0] + '/32 (' + slipped[0] + ' slipped, not counted).');

  // Greed against one target must still react to a different attacker or an incoming bolt.
  {
    const { sim, b, p, e } = waiting('giant', 'quill');
    b.brain = sim.inspect().bot.create({ ...b.profile, greed: 1, parry: 0, evade: 0, jumpDodge: 0 }, () => 0.1);
    p.ctl = b.brain.hands; p.z = e.z + e.radius + p.radius + 0.5; e.cooldown = 30;
    observe(b, p, [e], 2.9);
    assert.ok(b.brain.risking, 'the fixture has committed to a risky exchange');
    const other = waiting('hollow', 'quill').e;
    other.x = p.x; other.z = p.z - 1.7; other.y = p.y; other.yaw = 0;
    other.beginAttack(other.baseDef.attacks.find(a => !a.projectile && a.hits.length === 1));
    other.stateTime = other.attack.hits[0].startup - 0.01;
    let defended = false;
    for (let i = 0; i < 20; i++) {
      b.brain.think(dt, p, [e, other], []);
      assert.ok(!b.brain.hands.peek('light') && !b.brain.hands.peek('heavy'), 'a second attacker vetoes the greedy swing');
      if (b.brain.hands.peek('roll')) { defended = true; break; }
    }
    assert.ok(defended, 'the greedy bot still defends against another opponent');
    b.brain.hands.clear();
    b.brain.think(dt, p, [e], [], [{ x: p.x, z: p.z - 1, vx: 0, vz: 10, size: 0.1 }]);
    assert.ok(b.brain.hands.peek('roll') && !b.brain.hands.peek('light'), 'a bolt interrupts the risky play');
  }

  // Fire on the floor (pass 66, the Pillager Captain's `fire`): a bot standing in a burning fire walks out of it, and one
  // walking in to fight keeps clear of a fire between it and the boss instead of standing in it.
  {
    for (const profile of profiles) {
      const { sim, p, e } = waiting('pillagerCaptain', profile);
      e.fires.push({ x: p.x, y: p.y, z: p.z, r: 1.2, time: 8, dps: 12, age: 1, no: 1 });
      const f = e.fires[0], hp = p.hp; let out = -1;
      for (let t = 0; t < 3; t += dt) { sim.setPlayers([]); sim.tick(dt); if (Math.hypot(p.x - f.x, p.z - f.z) > f.r + p.radius * 0.5) { out = t; break; } }
      assert.ok(out >= 0 && out < 1.5, profile + ' walks out of the fire it stands in (out after ' + out.toFixed(2) + ' s)');
      assert.ok(hp - p.hp < 20, profile + ' loses little to it (' + (hp - p.hp).toFixed(1) + ')');
    }
    const { sim, p, e } = waiting('pillagerCaptain', 'maren');
    p.z = e.z + e.radius + p.radius + 5;
    e.fires.push({ x: e.x, y: e.y, z: e.z + e.radius + 1.6, r: 1.1, time: 8, dps: 12, age: 1, no: 1 });
    const f = e.fires[0]; let inside = 0;
    for (let t = 0; t < 4; t += dt) { sim.setPlayers([]); sim.tick(dt); if (Math.hypot(p.x - f.x, p.z - f.z) < f.r + p.radius * 0.5) inside += dt; }
    assert.ok(inside < 0.3, 'a bot going in keeps out of a fire in its way (' + inside.toFixed(2) + ' s in it)');
    console.log('Bot fire: out of a fire in under 1.5 s for every temperament; ' + inside.toFixed(2) + ' s in one on the way in.');
  }
});
