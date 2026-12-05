'use strict';
// Hushfall's foe figures (pass 395; js/baked/hushfall-foes.js from tools/blender/hf_*.py, worn by js/data/hushfall-kinds.js):
// every piece faces outward (the game culls back faces), every piece a model names is baked and every baked piece worn,
// each figure inside the project's triangle budget (js/data/models.js triBudget: an enemy's 3,000, the Carillon a
// miniboss on a boss's), each stands on the floor, and the four builds are told apart by their shapes (VISION: "wildly
// different"): the Echo the slim one, the Timekeeper stooped and wide at the hem, the Temple Dog on four legs, the
// Carillon the biggest with his bell frame over his head. Every kind Hushfall places is its own foe, and each foe's moves
// are the sheet's: the Dogs circle as a pack and pounce, the Timekeeper keeps a beat and guards on it, the Carillon's
// heavy tolls a bell, and none of them backs off (kite 0).
// Rebuild: blender -b --factory-startup -P tools/blender/run_asset.py -- hf_<kind> --export; node tools/pack-baked.cjs hushfall-foes
// node tests/hushfall-foe-figures.cjs
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const root = path.join(__dirname, '..');
const ctx = { MODEL_DEFS: {}, ENEMY_DEFS: [], ENEMY_BY_ID: {}, ATTACK_POSES: {}, Math };
vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(root, 'js/baked/hushfall-foes.js'), 'utf8'), ctx);
vm.runInContext(fs.readFileSync(path.join(root, 'js/data/hushfall-kinds.js'), 'utf8'), ctx);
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

const FIG = { hfEcho: 'hfecho:', hfTimekeeper: 'hftime:', hfDog: 'hfdog:', hfCarillon: 'hfcar:' };
const BODIES = {};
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
// The builds, as the game draws them, in metres (at rest; the Dog and the Timekeeper stand pitched by their posture: their
// rest heights are an upper bound).
const S = size;
assert.ok(S.hfEcho.w < S.hfTimekeeper.w && S.hfEcho.h > 2.2, `the Echo the slim one (${S.hfEcho.w.toFixed(2)} wide, ${S.hfEcho.h.toFixed(2)} m)`);
assert.ok(M.hfTimekeeper.posture.chest[0] >= 0.25, 'the Timekeeper stooped');
assert.ok(M.hfDog.gait === 'four' && M.hfDog.posture.chest[0] > 1.2, 'the Temple Dog stands on four legs, its chest level');
assert.ok(S.hfCarillon.h > 3.4 && S.hfCarillon.w > S.hfEcho.w * 1.6 && S.hfCarillon.h > Math.max(S.hfEcho.h, S.hfTimekeeper.h) + 0.6, `the Carillon the biggest (${S.hfCarillon.h.toFixed(2)} m)`);
// Their fights, as the sheet asks
assert.ok(D.hfDog.moves.approach.style === 'circle' && D.hfDog.moves.pack && D.hfDog.moves.pounce, 'the Dogs circle as a pack and pounce');
assert.ok(D.hfTimekeeper.beat && D.hfTimekeeper.beat.blows > 0 && D.hfTimekeeper.guard && D.hfTimekeeper.beat.guard > 0, 'the Timekeeper keeps a beat that fills bells, and guards on it');
assert.ok(D.hfCarillon.duel && D.hfCarillon.attacks.some(a => a.hits.some(h => h.bell === 'toll')), 'the Carillon is the miniboss, and a blow of his tolls a bell');
for (const d of Object.keys(FIG).map(id => D[id])) assert.ok(d.kite === 0, `${d.id} never backs off (kite 0)`);
// Hushfall's fights wear them: every kind the island places is its own foe now
const src = fs.readFileSync(path.join(root, 'js/levels/hushfall.js'), 'utf8'), KIND = vm.runInNewContext('(' + src.match(/const KIND = (\{[^}]*\})/)[1] + ')');
const F = vm.runInNewContext(fs.readFileSync(path.join(root, 'js/levels/hushfall-foes.js'), 'utf8') + ';HUSHFALL_FOES');
let count = 0;
for (const [spot, z] of Object.entries(F)) for (const f of z.foes) { count++; assert.ok(KIND[f.kind] in D, `Hushfall's ${spot}: its ${f.kind} is its own foe (${KIND[f.kind]})`); }
assert.ok(count >= 25, `Hushfall keeps 25 foes or more (${count})`);
console.log('hushfall-foe-figures: ok', Object.entries(S).map(([id, s]) => `${id} ${s.tris} tris ${s.h.toFixed(1)} m`).join(', '));
