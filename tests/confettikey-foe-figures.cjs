'use strict';
// Confetti Key's foe figures (pass 440; js/baked/confettikey-foes.js from tools/blender/ck_*.py on
// tools/blender/confettikey_kit.py, worn by js/data/confettikey-models.js): every piece faces outward (the game culls back
// faces), every piece a model names is baked and every baked piece worn, each inside the project's triangle budget
// (js/data/models.js triBudget), each stands on the floor, and the four are told apart by their shapes: the stilt-walker
// the tallest of the three foes, the tumbler the smallest, the Paper Giant the biggest of all, in height and in width.
// Sizes are at each foe's own scale (js/data/confettikey-kinds.js when it is there; else the scales the kinds will use).
// Rebuild: blender -b --factory-startup -P tools/blender/run_asset.py -- ck_<kind> --export; node tools/pack-baked.cjs confettikey-foes
// node tests/confettikey-foe-figures.cjs
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const root = path.join(__dirname, '..');
const ctx = { MODEL_DEFS: {}, ENEMY_DEFS: [], ENEMY_BY_ID: {}, ATTACK_POSES: {}, Math };
vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(root, 'js/baked/confettikey-foes.js'), 'utf8'), ctx);
vm.runInContext(fs.readFileSync(path.join(root, 'js/data/confettikey-models.js'), 'utf8'), ctx);
const kinds = path.join(root, 'js/data/confettikey-kinds.js');
if (fs.existsSync(kinds)) vm.runInContext(fs.readFileSync(kinds, 'utf8'), ctx);
const BAKED = vm.runInContext('BAKED', ctx), M = ctx.MODEL_DEFS;
const SCALE = { ckReveller: 1.35, ckTumbler: 1.25, ckStilt: 1.9, ckGiant: 2.6 };   // until the kinds are written
const scaleOf = id => { const d = Object.values(ctx.ENEMY_BY_ID).find(e => e.model === id) || ctx.ENEMY_DEFS.find(e => e.model === id); return d ? d.scale : SCALE[id]; };
const triBudget = vm.runInNewContext('(' + fs.readFileSync(path.join(root, 'js/data/models.js'), 'utf8').match(/triBudget: (\{[^}]*\})/)[1] + ')');
const bytes = t => { const b = Buffer.from(t, 'base64'); return b.buffer.slice(b.byteOffset, b.byteOffset + b.length); };
const HIP = 0.9, FOOT_Y = 0.12;   // js/bodykit.js: the shared skeleton's hips, and where a stature's stretch starts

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

const FIG = { ckReveller: 'ckrev:', ckTumbler: 'cktumb:', ckStilt: 'ckstilt:', ckGiant: 'ckgiant:' };
const S = {};
for (const [id, prefix] of Object.entries(FIG)) {
  const m = M[id], scale = scaleOf(id); assert.ok(m && scale > 0, `${id}: a model and a scale`);
  let tris = 0; const lo = [9, 9, 9], hi = [-9, -9, -9];
  for (const part of m.parts) {
    assert.ok(part.mesh.startsWith(prefix) && part.slot in m.materials, `${id}: ${part.mesh} is its own and its slot has a material`);
    const { B, tris: t } = piece(part.mesh); tris += t;
    if (!part.weapon) for (let k = 0; k < 3; k++) { lo[k] = Math.min(lo[k], B.min[k]); hi[k] = Math.max(hi[k], B.min[k] + B.span[k]); }   // the body (a weapon is held up by the posture)
  }
  const worn = new Set(m.parts.map(p => p.mesh));
  for (const n of Object.keys(BAKED).filter(n => n.startsWith(prefix))) assert.ok(worn.has(n), `${id}: baked piece ${n} is worn`);
  assert.ok(tris <= triBudget[m.budget], `${id}: ${tris} triangles, inside its budget of ${triBudget[m.budget]} (${m.budget})`);
  assert.ok(lo[1] > -0.06 && lo[1] < 0.08, `${id}: stands on the floor at rest (lowest ${lo[1].toFixed(3)})`);
  const legs = (m.stature && m.stature.legs) || 1;   // a stature's longer legs lift everything above the hips
  S[id] = { tris, w: (hi[0] - lo[0]) * scale, h: (hi[1] - lo[1] + (legs - 1) * (HIP - FOOT_Y)) * scale };
}
const f = id => `${S[id].h.toFixed(2)} m`;
assert.ok(S.ckStilt.h > S.ckReveller.h && S.ckStilt.h > S.ckTumbler.h, `the stilt-walker the tallest of the three foes (${f('ckStilt')} to ${f('ckReveller')}, ${f('ckTumbler')})`);
assert.ok(S.ckTumbler.h < S.ckReveller.h, `the tumbler the smallest (${f('ckTumbler')} to the reveller's ${f('ckReveller')})`);
for (const id of ['ckReveller', 'ckTumbler', 'ckStilt'])
  assert.ok(S.ckGiant.h > S[id].h && S.ckGiant.w > S[id].w, `the Paper Giant the biggest (${f('ckGiant')}, ${S.ckGiant.w.toFixed(2)} m wide, to ${id}'s ${f(id)}, ${S[id].w.toFixed(2)} m)`);
assert.ok(M.ckTumbler.posture.chest[0] > 0.15 && M.ckTumbler.posture.kneeL[0] > 0.3, 'the tumbler crouches to spring');
// Their fights (js/data/confettikey-kinds.js), each its own way, and the parade's (js/parade.js)
const fs2 = require('node:fs'), path2 = require('node:path'), vm2 = require('node:vm'), root2 = path2.join(__dirname, '..');
const K = { ENEMY_DEFS: [], ENEMY_BY_ID: {}, Math }; vm2.createContext(K);
vm2.runInContext(fs2.readFileSync(path2.join(root2, 'js/data/confettikey-kinds.js'), 'utf8'), K);
const D = K.ENEMY_BY_ID, style = id => D[id].moves && D[id].moves.approach && D[id].moves.approach.style;
assert.ok(new Set(Object.keys(FIG).map(style)).size === 4, `each moves its own way (${Object.keys(FIG).map(id => `${id} ${style(id)}`).join(', ')})`);
assert.ok(D.ckTumbler.moves.pounce && style('ckTumbler') === 'dart', 'the tumbler is the mover: cartwheels and springs');
assert.ok(D.ckGiant.duel && D.ckGiant.parade && D.ckGiant.parade.near < 4, 'the Paper Giant, the miniboss, breaks step for nobody far off');
for (const id of Object.keys(FIG)) {
  const sig = new Set(D[id].attacks.map(a => a.signal));
  assert.ok(sig.has('blue') && sig.has('red'), `${id}: a blow to counter and one to dodge`);
  assert.equal(D[id].model, id, `${id} wears its own figure`);
}
const src = fs2.readFileSync(path2.join(root2, 'js/levels/confettikey.js'), 'utf8'), KIND = vm2.runInNewContext('(' + src.match(/const KIND = (\{[^}]*\})/)[1] + ')');
const F = vm2.runInNewContext(fs2.readFileSync(path2.join(root2, 'js/levels/confettikey-foes.js'), 'utf8') + ';CONFETTIKEY_FOES');
for (const [spot, z] of Object.entries(F)) for (const q of z.foes) assert.ok(KIND[q.kind] in FIG, `Confetti Key's ${spot}: its ${q.kind} is its own foe (${KIND[q.kind]})`);
console.log('confettikey-foe-figures: ok', Object.entries(S).map(([id, s]) => `${id} ${s.tris} tris ${s.h.toFixed(1)} m`).join(', '));
