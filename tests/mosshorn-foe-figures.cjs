'use strict';
// Mosshorn's foe figures (pass 396; js/baked/mosshorn-foes.js from tools/blender/mh_*.py, worn by js/data/mosshorn-kinds.js):
// every piece faces outward (the game culls back faces), every piece a model names is baked and every baked piece worn,
// each figure inside the project's triangle budget (js/data/models.js triBudget: an enemy's 3,000, the Yearling a
// miniboss on a boss's), each stands on the floor, and the four builds are wildly different (VISION): the Crew the tall
// thin one under its antler crown, the Barrelback wider than tall on splayed legs, the Capman's cap the widest thing on
// the island over a stem, the Yearling on four legs, the biggest. Its moves: the Barrelback only moves sideways, the
// Capman never takes a step and hides as a cap, the Crew learns what you escape.
// Rebuild: blender -b --factory-startup -P tools/blender/run_asset.py -- mh_<kind> --export; node tools/pack-baked.cjs mosshorn-foes
// node tests/mosshorn-foe-figures.cjs
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const root = path.join(__dirname, '..');
const ctx = { MODEL_DEFS: {}, ENEMY_DEFS: [], ENEMY_BY_ID: {}, ATTACK_POSES: {}, Math };
vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(root, 'js/baked/mosshorn-foes.js'), 'utf8'), ctx);
vm.runInContext(fs.readFileSync(path.join(root, 'js/data/mosshorn-kinds.js'), 'utf8'), ctx);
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

const FIG = { mhCrew: 'mhcrew:', mhBarrelback: 'mhbarrel:', mhCapman: 'mhcap:', mhYearling: 'mhyear:' };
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
  const budget = triBudget[m.budget];
  assert.ok(tris <= budget, `${id}: ${tris} triangles, inside its budget of ${budget} (${m.budget})`);
  assert.ok(lo[1] > -0.05 && lo[1] < 0.06, `${id}: stands on the floor at rest (lowest ${lo[1].toFixed(3)})`);
  size[id] = { tris, w: (hi[0] - lo[0]) * d.scale, h: (hi[1] - lo[1]) * d.scale, l: (hi[2] - lo[2]) * d.scale };
}
const S = size;
assert.ok(S.mhCrew.h > 2.2 && S.mhCrew.w < S.mhCapman.w * 0.6, `the Crew tall and thin under its crown (${S.mhCrew.h.toFixed(2)} m, ${S.mhCrew.w.toFixed(2)} wide)`);
assert.ok(S.mhBarrelback.w > S.mhBarrelback.h * 0.9 && S.mhBarrelback.w > 2.4, `the Barrelback wide on splayed legs (${S.mhBarrelback.w.toFixed(2)} wide, ${S.mhBarrelback.h.toFixed(2)} tall)`);
assert.ok(S.mhCapman.w > 2.8 && S.mhCapman.h > 2.6, `the Capman's cap 3 m across (${S.mhCapman.w.toFixed(2)} wide, ${S.mhCapman.h.toFixed(2)} tall)`);
assert.ok(M.mhYearling.gait === 'four' && D.mhYearling.duel, 'the Yearling on four legs, fought alone');
// their ways of moving, as data (js/foe-moves.js): the mover, the rooted one, the one that learns
assert.equal(D.mhBarrelback.moves.approach.style, 'sidestep', 'the Barrelback only moves sideways');
assert.equal(D.mhCapman.moves.approach.style, 'still', 'the Capman never takes a step');
assert.equal(D.mhCapman.moves.hide.as, 'still', 'the Capman stands as one cap among many');
assert.ok(D.mhCrew.attacks.filter(a => a.learns).length >= 2, 'the Crew learns what you escape');
// every attack's wind-up in the combat rework's band (docs/combat-freeflow.md "Kept from the Souls rework"): no blow under 0.43 s of warning
for (const d of Object.values(D)) for (const a of d.attacks) assert.ok(a.hits[0].startup >= 0.45, `${d.id} ${a.id}: a wind-up of ${a.hits[0].startup} s`);
// Mosshorn's fights wear them: no stand-in left, more foes than Corvel's 15
const L = vm.createContext({});
vm.runInContext(fs.readFileSync(path.join(root, 'js/levels/mosshorn-foes.js'), 'utf8') + ';this.F = MOSSHORN_FOES', L);
const placed = Object.values(L.F).flatMap(f => f.foes.map(x => x.enemy));
for (const id of placed) assert.ok(id in FIG, `Mosshorn places only its own foes (${id})`);
assert.ok(placed.length > 15, `more foes than Corvel's 15 (${placed.length})`);
console.log('mosshorn-foe-figures: ok', Object.entries(S).map(([id, s]) => `${id} ${s.tris} tris ${s.h.toFixed(1)} m x ${s.w.toFixed(1)} m`).join(', '));
