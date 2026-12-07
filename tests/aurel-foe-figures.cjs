'use strict';
// Aurel's foes (pass 433; js/baked/aurel-foes.js from tools/blender/au_*.py, worn by js/data/aurel-kinds.js): every piece
// faces outward (the game culls back faces), every piece a model names is baked and every baked piece worn, each figure
// inside its triangle budget and standing on the floor, every blow blue or red. The crowd (the Hireling) the smallest
// of them, the miniboss (the Mint-Master) the biggest.
// Rebuild: blender -b --factory-startup -P tools/blender/run_asset.py -- au_<kind> --export; node tools/pack-baked.cjs aurel-foes
// node tests/aurel-foe-figures.cjs
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const root = path.join(__dirname, '..');
const ctx = { echo: undefined, MODEL_DEFS: {}, ENEMY_DEFS: [], ENEMY_BY_ID: {}, ATTACK_POSES: {}, Math };
vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(root, 'js/baked/aurel-foes.js'), 'utf8'), ctx);
vm.runInContext(fs.readFileSync(path.join(root, 'js/data/aurel-kinds.js'), 'utf8'), ctx);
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

const FIG = { auHireling: 'auhire:', auGuard: 'auguard:', auMerchant: 'aumerch:', auDancer: 'audance:', auMintMaster: 'aumint:' };
const size = {};
for (const [id, prefix] of Object.entries(FIG)) {
  const m = M[id], d = D[id]; assert.ok(m && d && d.model === id, `${id}: a model and a foe`);
  let tris = 0; const lo = [9, 9, 9], hi = [-9, -9, -9];
  for (const part of m.parts) {
    assert.ok(part.mesh.startsWith(prefix) && part.slot in m.materials, `${id}: ${part.mesh} is its own and its slot has a material`);
    const { B, tris: t } = piece(part.mesh); tris += t;
    // the body's bounds (the weapon hangs below the floor only at rest, its arm straight down; its posture holds it up)
    if (part.bone !== 'weapon') for (let k = 0; k < 3; k++) { lo[k] = Math.min(lo[k], B.min[k]); hi[k] = Math.max(hi[k], B.min[k] + B.span[k]); }
  }
  const worn = new Set(m.parts.map(p => p.mesh));
  for (const n of Object.keys(BAKED).filter(n => n.startsWith(prefix))) assert.ok(worn.has(n), `${id}: baked piece ${n} is worn`);
  const budget = triBudget[m.budget];
  assert.ok(tris <= budget, `${id}: ${tris} triangles, inside its budget of ${budget} (${m.budget})`);
  assert.ok(lo[1] > -0.06 && lo[1] < 0.06, `${id}: stands on the floor at rest (lowest ${lo[1].toFixed(3)})`);
  size[id] = { tris, w: (hi[0] - lo[0]) * d.scale, h: (hi[1] - lo[1]) * d.scale };
  // every blow warned: no wind-up under 0.45 s (docs/combat-freeflow.md "Kept from the Souls rework"), and each blow either blue (a parry glint) or red
  for (const a of d.attacks) {
    assert.ok(a.hits[0].startup >= 0.45, `${id} ${a.id}: a wind-up of ${a.hits[0].startup} s`);
    const blue = (a.markers || []).some(k => k.parry), red = !!a.noParry;
    assert.ok(blue !== red, `${id} ${a.id}: one signal, blue (counter) or red (dodge or jump)`);
  }
}
const h = id => size[id].h;
assert.ok(['auGuard', 'auMerchant', 'auMintMaster'].every(id => h('auHireling') < h(id)), `the crowd under the heavy specials, the Dancer a slim mover (${Object.entries(size).map(([k, s]) => `${k} ${s.h.toFixed(2)}`).join(', ')})`);
assert.ok(Object.keys(FIG).every(id => id === 'auMintMaster' || h('auMintMaster') > h(id)), 'the Mint-Master the biggest');
console.log('aurel-foe-figures: ok', Object.entries(size).map(([id, s]) => `${id} ${s.tris} tris ${s.h.toFixed(1)} m x ${s.w.toFixed(1)} m`).join(', '));
