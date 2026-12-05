'use strict';
// Ember Isle's foe figures (pass 437; js/baked/emberisle-foes.js from tools/blender/ei_*.py, worn by
// js/data/emberisle-models.js, fought as js/data/emberisle-kinds.js): every piece faces outward (the game culls back
// faces), every piece a model names is baked and every baked piece worn, each figure inside the project's triangle budget
// (js/data/models.js triBudget; the Firekeeper a miniboss on a boss's), each stands on the floor, and the builds are told
// apart: the Sprite the small one on four legs, the Bearer the broad one, the Firekeeper the tallest. Their fights are
// the plan's (docs/story/emberisle-progress.md "Foes"): the fire-walkers a crowd, the Sprite darts and flanks, the Bearer
// can be stunned, the Firekeeper fed by fire; all fire-proof; every blow blue or red; the island's own blows posed.
// Every kind the island places is its own foe.
// Rebuild: blender -b --factory-startup -P tools/blender/run_asset.py -- ei_<kind> --export; node tools/pack-baked.cjs emberisle-foes
// node tests/emberisle-foe-figures.cjs
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const root = path.join(__dirname, '..');
const ctx = { MODEL_DEFS: {}, ENEMY_DEFS: [], ENEMY_BY_ID: {}, ATTACK_POSES: {}, Math };
vm.createContext(ctx);
for (const f of ['js/baked/emberisle-foes.js', 'js/data/hushfall-kinds.js', 'js/data/emberisle-kinds.js', 'js/data/emberisle-models.js'])
  vm.runInContext(fs.readFileSync(path.join(root, f), 'utf8'), ctx, { filename: f });
const BAKED = vm.runInContext('BAKED', ctx), M = ctx.MODEL_DEFS, D = ctx.ENEMY_BY_ID, P = ctx.ATTACK_POSES;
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

const FIG = { eiWalker: 'eiwalk:', eiSprite: 'eispr:', eiBearer: 'eibear:', eiKeeper: 'eikeep:' };
const size = {};
for (const [id, prefix] of Object.entries(FIG)) {
  const m = M[id], d = D[id]; assert.ok(m && d && d.model === id && !m.extends, `${id}: its own model and a foe`);
  let tris = 0; const lo = [9, 9, 9], hi = [-9, -9, -9];
  for (const part of m.parts) {
    assert.ok(part.mesh.startsWith(prefix) && part.slot in m.materials, `${id}: ${part.mesh} is its own and its slot has a material`);
    const { B, tris: t } = piece(part.mesh); tris += t;
    // (the Firekeeper's censer hangs on its chain from her hand: unposed, her arm straight down, it would sink; the body stands)
    if (!part.weapon) for (let k = 0; k < 3; k++) { lo[k] = Math.min(lo[k], B.min[k]); hi[k] = Math.max(hi[k], B.min[k] + B.span[k]); }
  }
  if (m.skirt) assert.ok(m.skirt.to >= 0 && m.skirt.to < 0.45 && m.skirt.from > m.skirt.to, `${id}: its skirt hangs to above the floor, below the knees (the page's model check)`);
  if (m.edgeTell) assert.ok(m.parts.some(p => p.weapon && p.slot === m.edgeTell.slot) && !('glow' in m.materials[m.edgeTell.slot]), `${id}: its edge tell on a lit weapon slot (a glow slot has no colour to warn in)`);
  const worn = new Set(m.parts.map(p => p.mesh));
  for (const n of Object.keys(BAKED).filter(n => n.startsWith(prefix))) assert.ok(worn.has(n), `${id}: baked piece ${n} is worn`);
  assert.ok(tris <= triBudget[m.budget], `${id}: ${tris} triangles, inside its budget of ${triBudget[m.budget]} (${m.budget})`);
  assert.ok(lo[1] > -0.03 && lo[1] < 0.08, `${id}: stands on the floor at rest (lowest ${lo[1].toFixed(3)})`);
  size[id] = { tris, w: (hi[0] - lo[0]) * d.scale, h: (hi[1] - lo[1]) * d.scale };
}
const S = size;
assert.ok(M.eiSprite.gait === 'four' && S.eiSprite.h < S.eiWalker.h, `the Sprite the small one, on four legs (${S.eiSprite.h.toFixed(2)} m)`);
assert.ok(S.eiBearer.w > Math.max(S.eiWalker.w, S.eiKeeper.w), `the Bearer the broad one (${S.eiBearer.w.toFixed(2)} wide)`);
assert.ok(S.eiKeeper.h > Math.max(S.eiWalker.h, S.eiBearer.h, S.eiSprite.h), `the Firekeeper the tallest (${S.eiKeeper.h.toFixed(2)} m)`);
// Their fights, as the plan asks
assert.ok(D.eiWalker.crowdFoe && D.eiSprite.crowdFoe, 'the fire-walkers and the sprites come in crowds');
assert.ok(D.eiSprite.moves.approach.style === 'dart' && D.eiSprite.moves.flank, 'the Sprite darts and flanks');
assert.ok(D.eiBearer.stun, 'the Bearer can be stunned open');
assert.ok(D.eiKeeper.duel && D.eiKeeper.fireFed && D.eiKeeper.guard, 'the Firekeeper is the miniboss, guarded and fed by fire');
for (const id of Object.keys(FIG)) {
  assert.ok(D[id].fireproof, `${id} walks the burning ground`);
  for (const a of D[id].attacks) {
    assert.ok(['blue', 'red'].includes(a.signal), `${id} ${a.id}: signals blue or red`);
    assert.ok(P[a.pose] && P[a.pose].hits.length === a.hits.length, `${id} ${a.id}: posed, a pose for each hit`);
  }
}
// The island's fights wear them
const src = fs.readFileSync(path.join(root, 'js/levels/emberisle.js'), 'utf8'), KIND = vm.runInNewContext('(' + src.match(/const KIND = (\{[^}]*\})/)[1] + ')');
const F = vm.runInNewContext(fs.readFileSync(path.join(root, 'js/levels/emberisle-foes.js'), 'utf8') + ';EMBERISLE_FOES');
for (const [spot, z] of Object.entries(F)) for (const f of z.foes) assert.ok(KIND[f.kind] in D, `Ember Isle's ${spot}: its ${f.kind} is its own foe (${KIND[f.kind]})`);
console.log('emberisle-foe-figures: ok', Object.entries(S).map(([id, s]) => `${id} ${s.tris} tris ${s.h.toFixed(1)} m`).join(', '));
