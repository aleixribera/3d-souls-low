'use strict';
// The Wreck Throne's foe figures (pass 436; js/baked/wreckthrone-foes.js from tools/blender/wt_*.py, worn by
// js/data/wreckthrone-kinds.js): every piece faces outward (the game culls back faces), every piece a model names is baked
// and every baked piece worn, each figure inside the project's triangle budget (js/data/models.js triBudget; the Surgeon a
// miniboss on a boss's), each stands on the floor, and the builds are told apart (VISION: "wildly different"): the Topman
// the slim one, the Elder bent double, the Surgeon the tallest. Their fights are the sheet's
// (docs/story/wreckthrone-progress.md): the Deckhands a crowd that packs in, the Topman darts and pounces, the Elder
// guards, the Surgeon raises the fallen (moves.raise); none backs off (kite 0). Every kind the island places is its own foe.
// Rebuild: blender -b --factory-startup -P tools/blender/run_asset.py -- wt_<kind> --export; node tools/pack-baked.cjs wreckthrone-foes
// node tests/wreckthrone-foe-figures.cjs
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const root = path.join(__dirname, '..');
const ctx = { MODEL_DEFS: {}, ENEMY_DEFS: [], ENEMY_BY_ID: {}, ATTACK_POSES: {}, Math };
vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(root, 'js/baked/wreckthrone-foes.js'), 'utf8'), ctx);
vm.runInContext(fs.readFileSync(path.join(root, 'js/data/wreckthrone-kinds.js'), 'utf8'), ctx);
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

const FIG = { wtDeckhand: 'wtdeck:', wtTopman: 'wttop:', wtElder: 'wtelder:', wtSurgeon: 'wtsurg:' };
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
  assert.ok(tris <= triBudget[m.budget], `${id}: ${tris} triangles, inside its budget of ${triBudget[m.budget]} (${m.budget})`);
  assert.ok(lo[1] > -0.03 && lo[1] < 0.06, `${id}: stands on the floor at rest (lowest ${lo[1].toFixed(3)})`);
  size[id] = { tris, w: (hi[0] - lo[0]) * d.scale, h: (hi[1] - lo[1]) * d.scale };
}
const S = size;
assert.ok(S.wtTopman.w < S.wtDeckhand.w, `the Topman the slim one (${S.wtTopman.w.toFixed(2)} wide, the Deckhand ${S.wtDeckhand.w.toFixed(2)})`);
assert.ok(M.wtElder.posture.chest[0] >= 0.6, 'the Elder bent double');
assert.ok(S.wtSurgeon.h > Math.max(S.wtDeckhand.h, S.wtTopman.h, S.wtElder.h), `the Surgeon the tallest (${S.wtSurgeon.h.toFixed(2)} m)`);
// Their fights, as the sheet asks
assert.ok(D.wtDeckhand.crowdFoe && D.wtDeckhand.moves.pack, 'the Deckhands a crowd that packs in');
assert.ok(D.wtTopman.moves.approach.style === 'dart' && D.wtTopman.moves.pounce, 'the Topman darts and pounces');
assert.ok(D.wtElder.guard, 'the Elder guards');
assert.ok(D.wtSurgeon.duel && D.wtSurgeon.moves.raise, 'the Surgeon is the miniboss, and raises the fallen');
for (const id of Object.keys(FIG)) assert.ok(D[id].kite === 0, `${id} never backs off (kite 0)`);
for (const id of Object.keys(FIG)) for (const a of D[id].attacks) assert.ok(['blue', 'red'].includes(a.signal), `${id} ${a.id}: signals blue or red`);
// The island's fights wear them
const src = fs.readFileSync(path.join(root, 'js/levels/wreckthrone.js'), 'utf8'), KIND = vm.runInNewContext('(' + src.match(/const KIND = (\{[^}]*\})/)[1] + ')');
const F = vm.runInNewContext(fs.readFileSync(path.join(root, 'js/levels/wreckthrone-foes.js'), 'utf8') + ';WRECKTHRONE_FOES');
for (const [spot, z] of Object.entries(F)) for (const f of z.foes) assert.ok(KIND[f.kind] in D, `the Wreck Throne's ${spot}: its ${f.kind} is its own foe (${KIND[f.kind]})`);
console.log('wreckthrone-foe-figures: ok', Object.entries(S).map(([id, s]) => `${id} ${s.tris} tris ${s.h.toFixed(1)} m`).join(', '));
