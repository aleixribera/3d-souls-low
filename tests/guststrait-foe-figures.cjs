'use strict';
// Gust Strait's foe figures (pass 432; js/baked/guststrait-foes.js from tools/blender/gs_*.py on gs_kit.py, worn by
// js/data/guststrait-kinds.js): every piece faces outward (the game culls back faces), every piece a model names is baked
// and every baked piece worn, each figure inside the project's triangle budget (the Weathervane a miniboss on a boss's),
// each stands on the floor, and the four builds are told apart: the Clerk the small one, the Stiltman a head over
// him on his stilts, the Kite Runner with a sail on his back wider than his shoulders, the Weathervane the biggest with his
// vane over his head. Each fights its own way, each taken by the wind its own way (`wind`): the clerk thrown furthest,
// the Stiltman toppled, the Runner riding it, the Weathervane calling it. Every attack carries its signal.
// Rebuild: blender -b --factory-startup -P tools/blender/run_asset.py -- gs_<kind> --export; node tools/pack-baked.cjs guststrait-foes
// node tests/guststrait-foe-figures.cjs
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const root = path.join(__dirname, '..');
const ctx = { MODEL_DEFS: {}, ENEMY_DEFS: [], ENEMY_BY_ID: {}, ATTACK_POSES: {}, Math, CONFIG: { wind: { rise: 0.5 } } };
vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(root, 'js/baked/guststrait-foes.js'), 'utf8'), ctx);
vm.runInContext(fs.readFileSync(path.join(root, 'js/data/guststrait-kinds.js'), 'utf8'), ctx);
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

const FIG = { gsClerk: 'gsclerk:', gsStilt: 'gsstilt:', gsKite: 'gskite:', gsVane: 'gsvane:' };
const S = {};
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
  assert.ok(tris <= triBudget[m.budget], `${id}: ${tris} triangles, inside its budget of ${triBudget[m.budget]} (${m.budget})`);
  assert.ok(lo[1] > -0.03 && lo[1] < 0.06, `${id}: stands on the floor at rest (lowest ${lo[1].toFixed(3)})`);
  const legs = (m.stature && m.stature.legs) || 1;   // a stature's legs stretch the figure below the hips (0.9 m)
  S[id] = { tris, w: (hi[0] - lo[0]) * d.scale, h: (hi[1] - lo[1] + 0.9 * (legs - 1)) * d.scale };
  for (const a of d.attacks) assert.ok(a.signal === 'blue' || a.signal === 'red', `${id} ${a.id}: its signal`);
  assert.ok(d.kite === 0 || d.kite === undefined, `${id} never backs off`);
}
assert.ok(S.gsClerk.h < S.gsStilt.h - 0.4, `the Stiltman a head over the clerk (${S.gsStilt.h.toFixed(2)} m to ${S.gsClerk.h.toFixed(2)})`);
assert.ok(S.gsKite.w > S.gsClerk.w, `the Kite Runner's sail wider than a clerk (${S.gsKite.w.toFixed(2)} m)`);
assert.ok(S.gsVane.h > Math.max(S.gsClerk.h, S.gsKite.h) + 0.6, `the Weathervane the biggest, his vane over his head (${S.gsVane.h.toFixed(2)} m)`);
// Their wind
const W = id => D[id].wind || {};
assert.ok(D.gsClerk.crowdFoe && W('gsClerk').catch > Math.max(W('gsStilt').catch, W('gsKite').catch, W('gsVane').catch), 'the clerk, the crowd, is thrown furthest');
assert.ok(W('gsStilt').topple > 0, 'the Stiltman topples');
assert.ok(W('gsKite').ride > 0 && D.gsKite.moves.approach.style === 'dart', 'the Kite Runner darts and rides the wind');
assert.ok(D.gsVane.duel && D.gsVane.attacks.some(a => a.wind === 'call'), 'the Weathervane is the miniboss and calls the wind');
// The island's fights wear them
const F = vm.runInNewContext(fs.readFileSync(path.join(root, 'js/levels/guststrait-foes.js'), 'utf8') + ';GUSTSTRAIT_FOES');
const KIND = vm.runInContext('GUSTSTRAIT_KINDS', ctx);
for (const [spot, z] of Object.entries(F)) for (const f of z.foes) assert.ok(KIND[f.kind] in D, `Gust Strait's ${spot}: its ${f.kind} is its own foe`);
console.log('guststrait-foe-figures: ok', Object.entries(S).map(([id, s]) => `${id} ${s.tris} tris ${s.h.toFixed(1)} m`).join(', '));
