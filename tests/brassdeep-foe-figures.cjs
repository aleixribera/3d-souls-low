'use strict';
// Brassdeep's foe figures (pass 446; js/baked/brassdeep-foes.js from tools/blender/bd_*.py on tools/blender/brassdeep_kit.py,
// worn by js/data/brassdeep-kinds.js): every piece faces outward, every piece a model names is baked and every baked
// piece worn, each inside the project's triangle budget, each stands on the floor, and the five are told apart by their
// shapes: the tender the small quick one, the bellhead a head over the mudlarks, Old Ironlung the biggest of all; the
// helmets' ports lit. Every kind Brassdeep places is its own foe, each fights its own way: every attack blue or red, the
// tender a mover, the craneman's load a mark on the floor, Ironlung's crank the pump (js/airline.js).
// Rebuild: blender -b --factory-startup -P tools/blender/run_asset.py -- bd_<kind> --export; node tools/pack-baked.cjs brassdeep-foes
// node tests/brassdeep-foe-figures.cjs
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const root = path.join(__dirname, '..');
const ctx = { MODEL_DEFS: {}, ENEMY_DEFS: [], ENEMY_BY_ID: {}, ATTACK_POSES: {}, Math };
vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(root, 'js/baked/brassdeep-foes.js'), 'utf8'), ctx);
vm.runInContext(fs.readFileSync(path.join(root, 'js/data/brassdeep-kinds.js'), 'utf8'), ctx);
const BAKED = vm.runInContext('BAKED', ctx), M = ctx.MODEL_DEFS, D = ctx.ENEMY_BY_ID;
const triBudget = vm.runInNewContext('(' + fs.readFileSync(path.join(root, 'js/data/models.js'), 'utf8').match(/triBudget: (\{[^}]*\})/)[1] + ')');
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

const FIG = { bdMudlark: 'bdmud:', bdBellhead: 'bdbell:', bdTender: 'bdtend:', bdCraneman: 'bdcrane:', bdIronlung: 'bdiron:' };
const S = {};
for (const [id, prefix] of Object.entries(FIG)) {
  const m = M[id], d = D[id]; assert.ok(m && d && d.model === id, `${id}: a model and a foe`);
  let tris = 0; const lo = [9, 9, 9], hi = [-9, -9, -9];
  for (const part of m.parts) {
    assert.ok(part.mesh.startsWith(prefix) && part.slot in m.materials, `${id}: ${part.mesh} is its own and its slot has a material`);
    const { B, tris: t } = piece(part.mesh); tris += t;
    if (!part.weapon) for (let k = 0; k < 3; k++) { lo[k] = Math.min(lo[k], B.min[k]); hi[k] = Math.max(hi[k], B.min[k] + B.span[k]); }
  }
  const worn = new Set(m.parts.map(p => p.mesh));
  for (const n of Object.keys(BAKED).filter(n => n.startsWith(prefix))) assert.ok(worn.has(n), `${id}: baked piece ${n} is worn`);
  assert.ok(tris <= triBudget[m.budget], `${id}: ${tris} triangles, inside its budget of ${triBudget[m.budget]} (${m.budget})`);
  assert.ok(lo[1] > -0.06 && lo[1] < 0.08, `${id}: stands on the floor at rest (lowest ${lo[1].toFixed(3)})`);
  S[id] = { tris, w: (hi[0] - lo[0]) * d.scale, h: (hi[1] - lo[1]) * d.scale };
  for (const a of d.attacks) assert.ok(a.signal === 'blue' || a.signal === 'red', `${id} ${a.id}: signals blue or red`);
}
assert.ok(S.bdTender.h < S.bdMudlark.h, `the tender the small one (${S.bdTender.h.toFixed(2)} m to the mudlark's ${S.bdMudlark.h.toFixed(2)})`);
assert.ok(S.bdBellhead.h > S.bdMudlark.h + 0.3 && S.bdBellhead.w > S.bdMudlark.w, `the bellhead a head over the mudlarks (${S.bdBellhead.h.toFixed(2)} m)`);
assert.ok(S.bdIronlung.h > S.bdBellhead.h && S.bdIronlung.w > S.bdBellhead.w, `Old Ironlung the biggest (${S.bdIronlung.h.toFixed(2)} m)`);
assert.ok(M.bdBellhead.materials.glow.glow && M.bdIronlung.materials.glow.glow, "the helmets' ports lit");
assert.ok(D.bdMudlark.crowdFoe && D.bdMudlark.moves.pack, 'the mudlark the crowd, a pack');
assert.ok(D.bdTender.moves.approach.style === 'dart' && D.bdTender.moves.flank, 'the tender the mover: darts and flanks');
assert.ok(D.bdCraneman.attacks.some(a => a.hits.some(h => h.bolt)) && D.bdCraneman.moves.approach.style === 'still', 'the craneman drops the load where you stand, from where he stands');
assert.ok(D.bdBellhead.flinchTime === 0 && D.bdBellhead.attacks.some(a => a.heavy && a.signal === 'red'), 'the bellhead never flinches and stamps');
assert.ok(D.bdIronlung.duel && D.bdIronlung.attacks.some(a => a.signal === 'blue' && a.hits.some(h => h.pump)), 'Old Ironlung, the miniboss, cranks the pump (blue: counter it)');
// Brassdeep's fights wear them, every foe on a line
const src = fs.readFileSync(path.join(root, 'js/levels/brassdeep.js'), 'utf8'), KIND = vm.runInNewContext('(' + src.match(/const KIND = (\{[^}]*\})/)[1] + ')');
const F = vm.runInNewContext(fs.readFileSync(path.join(root, 'js/levels/brassdeep-foes.js'), 'utf8') + ';BRASSDEEP_FOES');
for (const [spot, z] of Object.entries(F)) for (const f of z.foes) {
  assert.ok(KIND[f.kind] in FIG, `Brassdeep's ${spot}: its ${f.kind} is its own foe (${KIND[f.kind]})`);
  assert.ok(f.line && z.foes.filter(o => o.line === f.line).length >= 2, `Brassdeep's ${spot}: its ${f.kind} is on a line with a partner`);
}
console.log('brassdeep-foe-figures: ok', Object.entries(S).map(([id, s]) => `${id} ${s.tris} tris ${s.h.toFixed(1)} m`).join(', '));
