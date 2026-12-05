'use strict';
// Frostgate's foe figures (pass 431; js/baked/frostgate-foes.js from tools/blender/fg_*.py on tools/blender/frostgate_kit.py,
// worn by js/data/frostgate-kinds.js): every piece faces outward (the game culls back faces), every piece a model names is
// baked and every baked piece worn, each inside the project's triangle budget (js/data/models.js triBudget), each stands on
// the floor, and the four are told apart by their shapes: the marine with his shield, the drummer the small one with his
// drum, the skater low and leaning on his blades, the Drum Major the biggest, his bearskin over everyone. Every kind
// Frostgate places is its own foe, and the drill (js/drill.js) is theirs: marines march in a rank, drummers and the Major call.
// Rebuild: blender -b --factory-startup -P tools/blender/run_asset.py -- fg_<kind> --export; node tools/pack-baked.cjs frostgate-foes
// node tests/frostgate-foe-figures.cjs
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const root = path.join(__dirname, '..');
const ctx = { MODEL_DEFS: {}, ENEMY_DEFS: [], ENEMY_BY_ID: {}, ATTACK_POSES: {}, Math };
vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(root, 'js/baked/frostgate-foes.js'), 'utf8'), ctx);
vm.runInContext(fs.readFileSync(path.join(root, 'js/data/frostgate-kinds.js'), 'utf8'), ctx);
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

const FIG = { fgMarine: 'fgmarine:', fgDrummer: 'fgdrum:', fgSkater: 'fgskate:', fgDrumMajor: 'fgmajor:' };
const S = {};
for (const [id, prefix] of Object.entries(FIG)) {
  const m = M[id], d = D[id]; assert.ok(m && d && d.model === id, `${id}: a model and a foe`);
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
  S[id] = { tris, w: (hi[0] - lo[0]) * d.scale, h: (hi[1] - lo[1]) * d.scale };
}
assert.ok(S.fgDrummer.h < S.fgMarine.h, `the drummer the small one (${S.fgDrummer.h.toFixed(2)} m to the marine's ${S.fgMarine.h.toFixed(2)})`);
assert.ok(S.fgDrumMajor.h > S.fgMarine.h + 0.4 && S.fgDrumMajor.w > S.fgMarine.w, `the Drum Major the biggest (${S.fgDrumMajor.h.toFixed(2)} m)`);
assert.ok(M.fgSkater.posture.chest[0] > 0.15, 'the skater leans into his glide');
assert.ok(M.fgMarine.parts.some(p => p.slot === 'shield'), 'the marine carries his shield');
// Their fights: the drill
assert.ok(D.fgMarine.drill.role === 'rank' && D.fgMarine.guard && D.fgMarine.drill.volleys.length >= 2, 'the marine marches in a rank behind his shield, with more than one volley');
assert.ok(D.fgDrummer.drill.role === 'caller' && D.fgDrumMajor.drill.role === 'caller' && D.fgDrumMajor.duel, 'the drummer calls a rank; the Drum Major, the miniboss, calls his');
for (const id of D.fgMarine.drill.volleys) assert.ok(D.fgMarine.attacks.find(a => a.id === id && a.when === 'volley'), `${id} is a volley`);
assert.ok(new Set(D.fgMarine.drill.volleys.map(id => D.fgMarine.attacks.find(a => a.id === id).signal)).size === 2, 'the volleys are one blue, one red: one counter, one dodge');
// Frostgate's fights wear them
const src = fs.readFileSync(path.join(root, 'js/levels/frostgate.js'), 'utf8'), KIND = vm.runInNewContext('(' + src.match(/const KIND = (\{[^}]*\})/)[1] + ')');
const F = vm.runInNewContext(fs.readFileSync(path.join(root, 'js/levels/frostgate-foes.js'), 'utf8') + ';FROSTGATE_FOES');
for (const [spot, z] of Object.entries(F)) for (const f of z.foes) assert.ok(KIND[f.kind] in FIG, `Frostgate's ${spot}: its ${f.kind} is its own foe (${KIND[f.kind]})`);
console.log('frostgate-foe-figures: ok', Object.entries(S).map(([id, s]) => `${id} ${s.tris} tris ${s.h.toFixed(1)} m`).join(', '));
