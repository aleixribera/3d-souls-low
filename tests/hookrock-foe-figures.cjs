'use strict';
// Hook Rock's foe figures (pass 380; js/baked/hookrock-foes.js from tools/blender/hr_*.py, worn by js/data/hookrock-kinds.js):
// every piece faces outward (the game culls back faces), every piece a model names is baked and every baked piece worn,
// each figure inside the project's triangle budget (js/data/models.js triBudget: an enemy's 3,000 a body, the Chain
// Gang two bodies, the Trusty a miniboss on a boss's), each stands on the floor, and the five builds are told apart by
// their shapes, not their stripes (critique 367): the Turnkey tall and thin, the Chain Gang the widest, the Hound on
// four legs with its chest level, the Bolter crouched (his posture) with arms to his knees, the Trusty the biggest.
// Rebuild: blender -b --factory-startup -P tools/blender/run_asset.py -- hr_<kind> --export; node tools/pack-baked.cjs hookrock-foes
// node tests/hookrock-foe-figures.cjs
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const root = path.join(__dirname, '..');
const ctx = { MODEL_DEFS: {}, ENEMY_DEFS: [], ENEMY_BY_ID: {}, ATTACK_POSES: {}, Math };
vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(root, 'js/baked/hookrock-foes.js'), 'utf8'), ctx);
vm.runInContext(fs.readFileSync(path.join(root, 'js/data/hookrock-kinds.js'), 'utf8'), ctx);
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
  assert.ok(vol > 0, `${name}: faces outward`);
  return { B, tris: index.length / 3 };
}

const FIG = { hrBolter: 'hrbolt:', hrTurnkey: 'hrturn:', hrChainGang: 'hrgang:', hrHound: 'hrhound:', hrTrusty: 'hrtrusty:' };
const BODIES = { hrChainGang: 2 };
const size = {};
for (const [id, prefix] of Object.entries(FIG)) {
  const m = M[id], d = D[id]; assert.ok(m && d && d.model === id, `${id}: a model and a foe`);
  let tris = 0; const lo = [9, 9, 9], hi = [-9, -9, -9];
  for (const part of m.parts) {
    assert.ok(part.mesh.startsWith(prefix) && part.slot in m.materials, `${id}: ${part.mesh} is its own and its slot has a material`);
    const { B, tris: t } = piece(part.mesh); tris += t;
    for (let k = 0; k < 3; k++) { lo[k] = Math.min(lo[k], B.min[k]); hi[k] = Math.max(hi[k], B.min[k] + B.span[k]); }
  }
  const worn = new Set(m.parts.map(p => p.mesh));
  for (const n of Object.keys(BAKED).filter(n => n.startsWith(prefix))) assert.ok(worn.has(n), `${id}: baked piece ${n} is worn`);
  const budget = BODIES[id] ? triBudget.enemy * BODIES[id] : triBudget[m.budget];
  assert.ok(tris <= budget, `${id}: ${tris} triangles, inside its budget of ${budget} (${m.budget}${BODIES[id] ? ', two bodies' : ''})`);
  assert.ok(lo[1] > -0.03 && lo[1] < 0.06, `${id}: stands on the floor at rest (lowest ${lo[1].toFixed(3)})`);
  size[id] = { tris, w: (hi[0] - lo[0]) * d.scale, h: (hi[1] - lo[1]) * d.scale, l: (hi[2] - lo[2]) * d.scale };
}
// The builds, as the game draws them (at rest; the Hound and the Bolter stand in their posture, which pitches them: their
// rest heights are an upper bound). Widths and heights in metres.
const S = size;
assert.ok(S.hrTurnkey.h > 2.6 && S.hrTurnkey.h > S.hrBolter.h && S.hrTurnkey.w < S.hrChainGang.w / 2, `the Turnkey the tall thin one (${S.hrTurnkey.h.toFixed(2)} m, ${S.hrTurnkey.w.toFixed(2)} wide)`);
assert.ok(S.hrChainGang.w > 1.8 && S.hrChainGang.w > S.hrChainGang.h * 0.75, `the Chain Gang wide and low (${S.hrChainGang.w.toFixed(2)} wide, ${S.hrChainGang.h.toFixed(2)} tall)`);
assert.ok(M.hrHound.gait === 'four' && M.hrHound.posture.chest[0] > 1.2, 'the Hound stands on four legs, its chest level');
assert.ok(M.hrBolter.posture.chest[0] > 0.6 && M.hrBolter.limbs.armL.len > 1.3, 'the Bolter crouched, his arms to his knees');
// (pass 401) the Turnkey 1.25x, not 1.5x: his fuller coat, the key's bow and his lamp widen him (judges 383: "thin")
assert.ok(S.hrTrusty.h > 2.8 && S.hrTrusty.w > S.hrTurnkey.w * 1.25, `the Trusty the biggest (${S.hrTrusty.h.toFixed(2)} m, ${S.hrTrusty.w.toFixed(2)} wide; the Turnkey ${S.hrTurnkey.w.toFixed(2)})`);
// Hook Rock's fights wear them: every kind the island places is its own foe now
const L = vm.createContext({ ENEMY_BY_ID: D });
vm.runInContext(fs.readFileSync(path.join(root, 'js/levels/hookrock-foes.js'), 'utf8') + ';this.K = HOOKROCK_KINDS', L);
for (const [kind, k] of Object.entries(L.K)) assert.ok(k.enemy in D, `Hook Rock's ${kind} is its own foe (${k.enemy})`);
console.log('hookrock-foe-figures: ok', Object.entries(S).map(([id, s]) => `${id} ${s.tris} tris ${s.h.toFixed(1)} m`).join(', '));
