'use strict';
// Starspire's foe figures (pass 447; js/baked/starspire-foes.js from tools/blender/ss_*.py on tools/blender/starspire_kit.py,
// worn by js/data/starspire-kinds.js): every piece faces outward, every piece a model names is baked and every baked piece
// worn, each inside the project's triangle budget, each stands on the floor; the four told apart by shape (the Flicker
// leaning into its dart, the Sentinel and the Lamplighter the big ones, the Lamplighter carrying his lit lamp); every one a
// reflection (`glass`, js/lamp-light.js), the Lamplighter's with its own light; every attack blue or red. Every kind
// Starspire places is its own foe.
// Rebuild: blender -b --factory-startup -P tools/blender/run_asset.py -- ss_<kind> --export; node tools/pack-baked.cjs starspire-foes
// node tests/starspire-foe-figures.cjs
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const root = path.join(__dirname, '..');
const ctx = { MODEL_DEFS: {}, ENEMY_DEFS: [], ENEMY_BY_ID: {}, ATTACK_POSES: {}, Math };
vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(root, 'js/baked/starspire-foes.js'), 'utf8'), ctx);
vm.runInContext(fs.readFileSync(path.join(root, 'js/data/starspire-kinds.js'), 'utf8'), ctx);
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

const FIG = { ssGlassling: 'ssglass:', ssFlicker: 'ssflick:', ssSentinel: 'sssent:', ssLamplighter: 'sslamp:' };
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
  assert.ok(d.glass, `${id}: a reflection (glass)`);
  for (const a of d.attacks) assert.ok(a.signal === 'blue' || a.signal === 'red', `${id}: ${a.id} signals blue or red`);
  S[id] = { tris, w: (hi[0] - lo[0]) * d.scale, h: (hi[1] - lo[1]) * d.scale };
}
assert.ok(S.ssSentinel.h > S.ssGlassling.h + 0.4 && S.ssLamplighter.h > S.ssGlassling.h + 0.3, `the Sentinel and the Lamplighter tower over the glass (${S.ssSentinel.h.toFixed(2)}, ${S.ssLamplighter.h.toFixed(2)} m to ${S.ssGlassling.h.toFixed(2)})`);
assert.ok(M.ssFlicker.posture.chest[0] > 0.15 && D.ssFlicker.moves.approach.style === 'dart', 'the Flicker leans into its dart: the mover');
assert.ok(D.ssSentinel.moves.hide.as === 'still', 'the Sentinel stands as a statue until you come near');
assert.ok(D.ssLamplighter.duel && D.ssLamplighter.glass.carry && M.ssLamplighter.parts.some(p => p.slot === 'lamp') && M.ssLamplighter.materials.lamp.glow, 'the Lamplighter, the miniboss, carries his lit lamp');
const src = fs.readFileSync(path.join(root, 'js/levels/starspire.js'), 'utf8'), KIND = vm.runInNewContext('(' + src.match(/const KIND = (\{[^}]*\})/)[1] + ')');
const F = vm.runInNewContext(fs.readFileSync(path.join(root, 'js/levels/starspire-foes.js'), 'utf8') + ';STARSPIRE_FOES');
for (const [spot, z] of Object.entries(F)) for (const f of z.foes) assert.ok(KIND[f.kind] in FIG, `Starspire's ${spot}: its ${f.kind} is its own foe (${KIND[f.kind]})`);
console.log('starspire-foe-figures: ok', Object.entries(S).map(([id, s]) => `${id} ${s.tris} tris ${s.h.toFixed(1)} m`).join(', '));
