'use strict';
// Corvel's foe figures built in Blender (pass 314; js/baked/corvel-foes.js from tools/blender/harpooner.py and
// mate_axe.py, worn by js/data/corvel-officers.js): every piece the models name is baked and faces out, every baked piece
// is worn, the Harpooner stands on the floor at his height in an enemy's budget, and both weapons are held in two hands
// (`grip`, `held`) with a haft long enough for the left hand's span.
// node tests/corvel-foe-figures.cjs
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');

const ctx = { BAKED: undefined, MODEL_DEFS: {}, ENEMY_DEFS: [], ENEMY_BY_ID: {}, ATTACK_POSES: {} }; vm.createContext(ctx);
for (const f of ['../js/baked/corvel-foes.js']) vm.runInContext(fs.readFileSync(path.join(__dirname, f), 'utf8'), ctx);
// The figure data only: the Brute's def and the executioner's figure are what corvel-officers.js builds on.
ctx.MODEL_DEFS.ashExecutioner = { materials: { blade: {}, iron: {}, leather: {}, sash: {} }, parts: [] };
ctx.MODEL_DEFS.paleDuelist = { materials: {}, parts: [] };
ctx.ENEMY_BY_ID.pillagerBrute = { attacks: [], guard: {} };
vm.runInContext(fs.readFileSync(path.join(__dirname, '../js/data/corvel-officers.js'), 'utf8'), ctx);

const bytes = b64 => new Uint8Array(Buffer.from(b64, 'base64'));
function mesh(name) {
  const B = ctx.BAKED[name]; assert.ok(B, `${name} is baked`);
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
  assert.ok(agree >= 0.9 * idx.length / 3, `${name}: its triangles face out (${agree} of ${idx.length / 3})`);
  return { B, tris: idx.length / 3 };
}

for (const [model, prefix] of [['crewHarpooner', 'harp:'], ['crewMate', 'mateaxe:']]) {
  const M = ctx.MODEL_DEFS[model], mine = M.parts.filter(p => p.mesh.startsWith(prefix));
  assert.ok(mine.length > 0, `${model} wears its Blender pieces`);
  let tris = 0, top = -1, bottom = 9, zMin = 9, zMax = -9;
  for (const part of mine) {
    assert.ok(part.slot in M.materials, `${model}: ${part.mesh}'s slot "${part.slot}" has a material`);
    const { B, tris: t } = mesh(part.mesh); tris += t;
    if (part.bone === 'weapon') { zMin = Math.min(zMin, B.min[2]); zMax = Math.max(zMax, B.min[2] + B.span[2]); }
    else { top = Math.max(top, B.min[1] + B.span[1]); bottom = Math.min(bottom, B.min[1]); }
  }
  const named = new Set(M.parts.map(p => p.mesh));
  for (const n of Object.keys(ctx.BAKED).filter(n => n.startsWith(prefix))) assert.ok(named.has(n), `${model}: baked piece ${n} is worn`);
  // Both hands on the haft, in the guard too; the haft runs past the left hand's whole span ahead of the right fist.
  assert.ok(M.weapon === null && M.grip && M.grip.held === true, `${model}: the weapon is the figure's, held in both hands`);
  assert.ok(zMax >= M.grip.span[1] + 0.2, `${model}: the haft reaches ${zMax.toFixed(2)} m ahead of the fist, past the left hand's ${M.grip.span[1]}`);
  if (model === 'crewHarpooner') {
    assert.ok(tris <= 3400, `${model}: ${tris} triangles, within an enemy's budget`);
    assert.ok(bottom >= -0.01 && bottom < 0.05, `${model}: stands on the floor (lowest ${bottom.toFixed(3)})`);
    assert.ok(top >= 1.95 && top <= 2.2, `${model}: ${top.toFixed(2)} m tall at scale 1`);
    assert.ok(zMax >= 1.5 && zMin <= -0.5, `${model}: a long harpoon (${zMin.toFixed(2)} to ${zMax.toFixed(2)} m along it)`);
  } else assert.ok(tris <= 700 && zMax >= 0.9, `${model}: the axe ${tris} triangles, its head ${zMax.toFixed(2)} m up the haft`);
}
// Every pose they strike with says where the haft points (a pose without one leaves it at rest through the blow).
for (const id of ['harpooner', 'firstMate']) for (const a of ctx.ENEMY_BY_ID[id].attacks) {
  const P = ctx.ATTACK_POSES[a.pose];
  if (!P) continue;   // the Captain's and Agathe's poses (loaded before this file in the game) carry their own `haft`
  for (const h of P.hits) assert.ok(h.windup.haft && h.strike.haft, `${id} ${a.id}: pose ${a.pose} points the haft`);
}
console.log('corvel-foe-figures: ok');
