'use strict';
// Corvel's freeflow foes (pass 413; js/baked/corvel-kinds.js from tools/blender/cv_*.py, worn by js/data/corvel-kinds.js;
// docs/story/corvel-foes-freeflow.md): every piece faces outward (the game culls back faces), every piece a model names
// is baked and every baked piece worn, each figure inside an enemy's triangle budget and standing on the floor. The Dock
// Thug is the crowd foe: smaller than the specials, quick to beat, a small hit. The Anchor Hauler replaces the door Brute
// and is never a wall: no guard, his front open, every red blow followed by an opening, a counter and the stun that open
// him (Aleix, 2026-12-05: "the door shield, I hate that enemy").
// Rebuild: blender -b --factory-startup -P tools/blender/run_asset.py -- cv_<kind> --export; node tools/pack-baked.cjs corvel-kinds
// node tests/corvel-kinds.cjs
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const root = path.join(__dirname, '..');
const ctx = { MODEL_DEFS: {}, ENEMY_DEFS: [], ENEMY_BY_ID: {}, ATTACK_POSES: {}, Math };
vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(root, 'js/baked/corvel-kinds.js'), 'utf8'), ctx);
vm.runInContext(fs.readFileSync(path.join(root, 'js/data/corvel-kinds.js'), 'utf8'), ctx);
const BAKED = vm.runInContext('BAKED', ctx), M = ctx.MODEL_DEFS, D = ctx.ENEMY_BY_ID;
const triBudget = vm.runInNewContext(fs.readFileSync(path.join(root, 'js/data/models.js'), 'utf8').match(/triBudget: (\{[^}]*\})/)[1].replace(/^/, '(') + ')');
const bytes = t => { const b = Buffer.from(t, 'base64'); return b.buffer.slice(b.byteOffset, b.byteOffset + b.length); };

function piece(name) {
  const B = BAKED[name]; assert.ok(B, `${name} is baked`);
  const raw = new Int16Array(bytes(B.p)), index = B.wide ? new Uint32Array(bytes(B.i)) : new Uint16Array(bytes(B.i));
  const p = i => [0, 1, 2].map(k => B.min[k] + (raw[i * 3 + k] + 32767) / 65534 * B.span[k]);
  const c = [0, 0, 0]; for (let i = 0; i < B.n; i++) p(i).forEach((x, k) => c[k] += x / B.n);
  let vol = 0;
  for (let t = 0; t < index.length; t += 3) {
    const [a, b, d] = [index[t], index[t + 1], index[t + 2]].map(i => p(i).map((x, k) => x - c[k]));
    vol += (a[0] * (b[1] * d[2] - b[2] * d[1]) - a[1] * (b[0] * d[2] - b[2] * d[0]) + a[2] * (b[0] * d[1] - b[1] * d[0])) / 6;
  }
  assert.ok(vol > 0, `${name}: faces outward (${vol})`);
  return { B, tris: index.length / 3 };
}

const FIG = { cvThug: 'cvthug:', cvHauler: 'cvhaul:' };
const size = {};
for (const [id, prefix] of Object.entries(FIG)) {
  const m = M[id], d = D[id]; assert.ok(m && d && d.model === id, `${id}: a model and a foe`);
  let tris = 0; const lo = [9, 9, 9], hi = [-9, -9, -9];
  for (const part of m.parts) {
    assert.ok(part.mesh.startsWith(prefix) && part.slot in m.materials, `${id}: ${part.mesh} is its own and its slot has a material`);
    const { B, tris: t } = piece(part.mesh); tris += t;
    // the body's bounds (the weapon hangs below the floor only at rest, its arm straight down; its posture holds it up)
    if (part.bone !== 'weapon') for (let k = 0; k < 3; k++) { lo[k] = Math.min(lo[k], B.min[k]); hi[k] = Math.max(hi[k], B.min[k] + B.span[k]); }
  }
  const worn = new Set(m.parts.map(p => p.mesh));
  for (const n of Object.keys(BAKED).filter(n => n.startsWith(prefix))) assert.ok(worn.has(n), `${id}: baked piece ${n} is worn`);
  const budget = triBudget[m.budget];
  assert.ok(tris <= budget, `${id}: ${tris} triangles, inside its budget of ${budget} (${m.budget})`);
  assert.ok(lo[1] > -0.06 && lo[1] < 0.06, `${id}: stands on the floor at rest (lowest ${lo[1].toFixed(3)})`);
  size[id] = { tris, w: (hi[0] - lo[0]) * d.scale, h: (hi[1] - lo[1]) * d.scale };
  // every blow warned: no wind-up under 0.45 s (docs/combat-freeflow.md "Kept from the Souls rework"), and each blow either blue (a parry glint) or red
  for (const a of d.attacks) {
    assert.ok(a.hits[0].startup >= 0.45, `${id} ${a.id}: a wind-up of ${a.hits[0].startup} s`);
    const blue = (a.markers || []).some(k => k.parry), red = !!a.noParry;
    assert.ok(blue !== red, `${id} ${a.id}: one signal, blue (counter) or red (dodge or jump)`);
  }
}
const T = D.cvThug, H = D.cvHauler;
// the crowd foe: small, quick to beat, a small hit
// (pass 413, judges 3/3: "half the Harpooner, a cabin boy") a grown bruiser well over the player's 1.95 m, under the Harpooner's 3.05
assert.ok(size.cvThug.h > 2.6 && size.cvThug.h < 3.0 && size.cvThug.h < size.cvHauler.h * 0.93, `the Thug a man, a head under the specials (${size.cvThug.h.toFixed(2)} m to the Hauler's ${size.cvHauler.h.toFixed(2)})`);
assert.ok(T.hp < H.hp && Math.max(...T.attacks.map(a => a.damage)) < Math.min(...H.attacks.map(a => a.damage)), `the Thug quicker to beat than the Hauler (hp ${T.hp} to ${H.hp}) and his hit smaller than any of the Hauler's`);
assert.ok(T.moves && T.moves.pack, 'Thugs spread round you as a pack');
// the door Brute's replacement: never a wall
assert.ok(!H.guard, 'the Hauler has no guard: his front takes every blow');
assert.ok(H.attacks.some(a => a.markers) && H.attacks.some(a => a.noParry), 'the Hauler has blue blows to counter and red ones to dodge');
assert.ok(!H.attacks.some(a => a.when === 'behind' || (a.followUps || []).some(f => f.if === 'behind')), 'his back is open: no blow or follow-up punishes a vault round him');
const sweep = H.attacks.find(a => a.id === 'haulSweep');
assert.ok(sweep.box.y + sweep.box.h / 2 <= 0.55 && sweep.hits[0].active <= 0.2, 'the Anchor Sweep is shin high and brief: a jump clears it');
assert.ok(H.turnRate <= 2, `slow to turn (${H.turnRate} rad/s): a vault to his back gives a moment of free strikes`);
const drop = H.attacks.find(a => a.id === 'haulDrop');
assert.ok(drop.recovery >= 2, `Drop Anchor pins him (${drop.recovery} s hauling it free)`);
assert.ok(H.parriedTime >= 2, 'a counter puts him down long enough to strike');
assert.ok(H.stun && H.stun.time > 0 && !H.stun.after, 'the stun staggers him at once (pass 426)');
assert.ok(T.crowdFoe, 'the Thug keeps his own small bar in Story (crowdFoe, pass 426)');
assert.ok(size.cvHauler.w > 1.4 && size.cvHauler.h > 2.7, `the Hauler big (${size.cvHauler.h.toFixed(2)} m tall, ${size.cvHauler.w.toFixed(2)} wide)`);
console.log('corvel-kinds: ok', Object.entries(size).map(([id, s]) => `${id} ${s.tris} tris ${s.h.toFixed(1)} m x ${s.w.toFixed(1)} m`).join(', '));
