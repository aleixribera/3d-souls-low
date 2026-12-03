'use strict';
// The Pillager Captain's crew (PLAN S4, js/data/corvel-crew.js) in the lobby's simulation, the one Story with friends
// will run: a parried Torchboy runs burning into his friends and sets them alight (`panic`); a counter's reel does not
// light him; the Brute's charge bowls over his own crew in its way (`trample`); a Roof Rat runs when you close in, then
// turns (`flee`). The Rat's sling whirls long (pass 256). And their Blender figures (js/baked/corvel-crew.js): every piece the models name is baked, in budget,
// facing out, and the right height.
// node tests/corvel-crew.cjs
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const { createSimulation } = require('../server/headless.cjs');

const STEP = 1 / 60;
function duel(enemyId) {
  const sim = createSimulation({ seed: 11 });
  sim.addBot();
  sim.start('arena', enemyId); sim.setPlayers([]);
  const { Game } = sim.inspect(), foe = Game.enemies[0], body = [...sim.inspect().bots.values()][0].body;
  return { sim, Game, foe, body, Enemy: foe.constructor };
}
function place(Game, Enemy, def, x, z, yaw = 0) {
  const e = new Enemy(def, { x, y: 0, z, yaw, behavior: 'arena' });
  Game.enemies.push(e); return e;
}
const run = (sim, seconds, each) => { for (let t = 0; t < seconds; t += STEP) { if (each) each(); sim.setPlayers([]); sim.tick(STEP); } };
const hold = (b, x, z) => () => { b.maxHp = Math.max(b.maxHp, 1e6); b.hp = b.maxHp; b.x = b.px = x; b.z = b.pz = z; b.vx = b.vz = 0; };

// ---- the Torchboy's panic --------------------------------------------------------------------------------------------
{
  const { sim, Game, foe, body, Enemy } = duel('torchboy');
  const D = foe.def;
  assert.ok(D.panic && D.model === 'torchboy', 'the Torchboy has his panic and his figure');
  const pin = hold(body, -6, 0);
  foe.x = 0; foe.z = 0;
  const friend = place(Game, Enemy, D, 2, 3, Math.PI);   // off the player's line: he must turn toward him
  run(sim, 0.2, pin);
  // A counter's reel (getParried while not attacking) does not light him.
  foe.beginAttack(D.attacks[0]); run(sim, 0.1, pin); foe.getParried(false);
  assert.equal(foe.panicking, false, 'a counter on him does not set him alight, even mid-attack');
  run(sim, D.parriedTime + 0.1, pin);
  // A parried attack does: he reels, then runs, away from the player and at his friend.
  foe.beginAttack(D.attacks[0]); run(sim, 0.1, pin); foe.getParried();
  assert.equal(foe.panicking, true, 'parried mid-attack, he catches fire');
  const hp0 = foe.hp, x0 = foe.x;
  run(sim, D.panic.after - 0.05, pin);
  assert.ok(Math.abs(foe.x - x0) < 0.3, 'he reels a moment first, open');
  run(sim, 0.6, () => { pin(); friend.x = 2; friend.z = 3; friend.vx = friend.vz = 0; });
  assert.ok(foe.x > x0 + 0.5 && foe.z > 0.5, `he runs away from the player and toward his friend (${x0.toFixed(2)}, 0 -> ${foe.x.toFixed(2)}, ${foe.z.toFixed(2)})`);
  assert.ok(foe.hp < hp0, 'he burns');
  assert.ok(foe.fires.length > 0, 'he leaves a trail of fire');
  run(sim, 0.8, pin);
  assert.ok(friend.panicking || friend.hp < D.hp || !friend.alive(), 'running into his friend sets him alight');
  // Left alone, the run ends (or the fire has burned him down).
  run(sim, D.panic.time + 0.5, pin);
  assert.ok(!foe.alive() || !foe.panicking, 'the run ends');
}

// ---- the Brute's charge through his own crew -------------------------------------------------------------------------
{
  const { sim, Game, foe: brute, body, Enemy } = duel('pillagerBrute');
  assert.ok(brute.def.guard && brute.def.attacks.some(a => a.trample), 'the Brute has his door and his trampling charge');
  const pin = hold(body, -9, 0);
  brute.x = 0; brute.z = 0; brute.yaw = -Math.PI / 2;   // facing the player at -x
  run(sim, 0.1, pin);
  const boy = place(Game, Enemy, duel('torchboy').foe.def, -2.2, 0.1, Math.PI / 2);   // a def is plain data: one from another run will do
  boy.hp = 1000; const hp0 = boy.hp;   // he outlives any number of blows: a count of them, not a death
  brute.cooldown = 0; brute.beginAttack(brute.def.attacks.find(a => a.trample));
  run(sim, 2, () => { pin(); });
  assert.equal(boy.hp, hp0 - 30, `the charge bowls over the Torchboy in its way, once (hp ${hp0} -> ${boy.hp})`);
  assert.ok(boy.alive());
}

// ---- the Roof Rat runs ------------------------------------------------------------------------------------------------
{
  const { sim, Game, foe: rat, body } = duel('roofRat');
  assert.ok(rat.def.flee, 'the Roof Rat flees');
  rat.x = 0; rat.z = 0;
  run(sim, 0.5, hold(body, -8, 0));   // it notices the player and fights
  const near = hold(body, -2, 0);
  run(sim, 0.4, near);
  assert.ok(rat.fleeLeft > 0, 'a player within reach makes it run');
  run(sim, rat.def.flee.time - 0.5, near);
  assert.ok(rat.x > 1.5, `it ran away from the player (x ${rat.x.toFixed(2)})`);
  run(sim, 0.6, near);
  assert.equal(rat.fleeLeft, 0, 'then it stops running');
  assert.ok(rat.fleeRest > 0, 'and won\'t run again for a while');
}

// ---- the figures (tools/blender/torchboy.py, pillager_brute.py, roof_rat.py) -------------------------------------------
{
  const ctx = { BAKED: undefined, MODEL_DEFS: {}, ENEMY_DEFS: [], ENEMY_BY_ID: {}, ATTACK_POSES: {} }; vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(path.join(__dirname, '../js/baked/corvel-crew.js'), 'utf8'), ctx);
  vm.runInContext(fs.readFileSync(path.join(__dirname, '../js/data/corvel-crew.js'), 'utf8'), ctx);
  const bytes = b64 => new Uint8Array(Buffer.from(b64, 'base64'));
  // (pass 248) the Torchboy's pot handle rises over his head: 2.3 at the top
  for (const [model, height] of [['torchboy', [1.95, 2.3]], ['pillagerBrute', [1.8, 2.1]], ['roofRat', [2.0, 2.25]]]) {
    const M = ctx.MODEL_DEFS[model];
    let tris = 0, top = -1, bottom = 9;
    for (const part of M.parts) {
      const B = ctx.BAKED[part.mesh]; assert.ok(B, `${model}: ${part.mesh} is baked`);
      assert.ok(part.slot in M.materials, `${model}: ${part.mesh}'s slot "${part.slot}" has a material`);
      const raw = new Int16Array(bytes(B.p).buffer), nor = new Int8Array(bytes(B.q).buffer);
      const idx = B.wide ? new Uint32Array(bytes(B.i).buffer) : new Uint16Array(bytes(B.i).buffer);
      const P = i => [0, 1, 2].map(k => B.min[k] + (raw[i * 3 + k] + 32767) / 65534 * B.span[k]);
      let agree = 0;
      for (let t = 0; t < idx.length; t += 3) {
        const [a, b, c] = [idx[t], idx[t + 1], idx[t + 2]].map(P), u = [0, 1, 2].map(k => b[k] - a[k]), w = [0, 1, 2].map(k => c[k] - a[k]);
        const f = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]];
        const m = [0, 1, 2].map(k => nor[idx[t] * 3 + k] + nor[idx[t + 1] * 3 + k] + nor[idx[t + 2] * 3 + k]);
        if (f[0] * m[0] + f[1] * m[1] + f[2] * m[2] >= 0) agree++;
      }
      assert.ok(agree >= 0.9 * idx.length / 3, `${part.mesh}: its triangles face out (${agree} of ${idx.length / 3})`);
      tris += idx.length / 3;
      if (part.bone !== 'weapon') { top = Math.max(top, B.min[1] + B.span[1]); bottom = Math.min(bottom, B.min[1]); }
    }
    assert.ok(tris <= 3400, `${model}: ${tris} triangles, within an enemy's budget`);
    assert.ok(bottom >= -0.01 && bottom < 0.05, `${model}: stands on the floor (lowest ${bottom.toFixed(3)})`);
    assert.ok(top >= height[0] && top <= height[1], `${model}: ${top.toFixed(2)} m tall at scale 1`);
    // Every baked piece of the figure is worn: none left out of the model.
    const prefix = M.parts[0].mesh.split(':')[0] + ':', named = new Set(M.parts.map(p => p.mesh));
    for (const n of Object.keys(ctx.BAKED).filter(n => n.startsWith(prefix))) assert.ok(named.has(n), `${model}: baked piece ${n} is worn`);
  }
  // (pass 256, BACKLOG pass 248: the sling unseen at the game's camera) the Rat's cords run long, the coal at their end,
  // and his wind-up whirls them two turns with a ribbon of fire at the coal's reach.
  // Pieces are baked at the rest pose; the weapon bone's origin is the right wrist, 0.95 m up (tools/blender/crew_lib.py WR).
  const R = ctx.MODEL_DEFS.roofRat, WR = 0.95, sling = R.parts.filter(p => p.bone === 'weapon').map(p => ctx.BAKED[p.mesh]);
  const low = Math.min(...sling.map(B => B.min[1])) - WR, coal = ctx.BAKED[R.parts.find(p => p.bone === 'weapon' && p.slot === 'burn').mesh];
  assert.ok(low <= -0.85, `the sling hangs ${(-low).toFixed(2)} m from his wrist (long enough to whirl wide)`);
  const shot = ctx.ENEMY_BY_ID.roofRat.attacks.find(a => a.id === 'slingShot'), W = shot.windupTrail;
  const c0 = coal.min[1] - WR, c1 = c0 + coal.span[1];
  assert.ok(W && W.to[1] <= c1 && W.to[1] >= c0 - 0.15, `the wind-up's ribbon runs at the coal (${W && W.to[1]} in ${c0.toFixed(2)}..${c1.toFixed(2)})`);
  const P = ctx.ATTACK_POSES[shot.pose].hits[0], turns = P.windup.weapon[1] / (2 * Math.PI);
  assert.ok(turns >= 2 && P.via.windup.length >= 6, `the wind-up whirls the sling ${turns} turns`);
}
console.log('corvel-crew: ok');
