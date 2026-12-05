'use strict';
// The Gull Rock yard's straw dummy (pass 315, tools/blender/straw_dummy.py): the baked data's invariants. Every piece faces
// outward (the game culls back faces: signed volume about its centre above 0, as tests/kings-blade-mesh.cjs), the whole
// stays inside an enemy's 3000 triangles, every piece the model names is baked, the stand sits on the sand, and the
// practice arm hangs from its shoulder peg with the red pad at its end (what the swing turns over).
// Rebuild: blender -b --factory-startup -P tools/blender/run_asset.py -- straw_dummy --export; node tools/pack-baked.cjs straw-dummy
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const root = path.join(__dirname, '..');
const V = vm.createContext({});
vm.runInContext(fs.readFileSync(path.join(root, 'js', 'baked', 'straw-dummy.js'), 'utf8'), V);
const BAKED = vm.runInContext('BAKED', V);
const bytes = t => { const b = Buffer.from(t, 'base64'); return b.buffer.slice(b.byteOffset, b.byteOffset + b.length); };
const names = Object.keys(BAKED).filter(n => n.startsWith('straw:'));
let total = 0;
for (const name of names) {
  const B = BAKED[name], raw = new Int16Array(bytes(B.p));
  const index = B.wide ? new Uint32Array(bytes(B.i)) : new Uint16Array(bytes(B.i));
  const p = i => [0, 1, 2].map(k => B.min[k] + (raw[i * 3 + k] + 32767) / 65534 * B.span[k]);
  const c = [0, 0, 0]; for (let i = 0; i < B.n; i++) p(i).forEach((x, k) => c[k] += x / B.n);
  let vol = 0, shell = 0;
  for (let t = 0; t < index.length; t += 3) {
    const [a, b, d] = [index[t], index[t + 1], index[t + 2]].map(i => p(i).map((x, k) => x - c[k]));
    const det = a[0] * (b[1] * d[2] - b[2] * d[1]) - a[1] * (b[0] * d[2] - b[2] * d[0]) + a[2] * (b[0] * d[1] - b[1] * d[0]);
    vol += det / 6; shell += Math.abs(det) / 6;
  }
  assert.ok(vol > 0, `${name}: faces outward (signed volume ${(vol / shell).toFixed(2)} of its unsigned)`);
  total += index.length / 3;
}
assert.ok(total <= 3000, `the straw dummy stays inside an enemy's 3000 triangles (${total})`);
// every piece the model definition names is baked, and nothing baked goes unused
const src = fs.readFileSync(path.join(root, 'js', 'data', 'models-enemies.js'), 'utf8');
const def = (src.match(/MODEL_DEFS\.strawDummy = \{[\s\S]*?parts: Object\.entries\(\{([\s\S]*?)\}\)/) || [])[1];
assert.ok(def, 'MODEL_DEFS.strawDummy names its parts');
const want = [...def.matchAll(/(\w+): \[([^\]]*)\]/g)].flatMap(([, bone, list]) => list.match(/'([\w.]+)'/g).map(q => `straw:${bone}__${q.slice(1, -1)}`));
assert.deepEqual([...want].sort(), [...names].sort(), 'the model names exactly the baked pieces');
const box = n => { const B = BAKED[n]; return { lo: B.min, hi: B.min.map((m, k) => m + B.span[k]) }; };
const stand = box('straw:stand__stone'), foot = box('straw:spin__wood');
assert.ok(stand.lo[1] > -0.05 && stand.lo[1] < 0.03 && stand.hi[1] < 0.2, `the stones lie on the sand (y ${stand.lo[1].toFixed(2)} to ${stand.hi[1].toFixed(2)})`);
assert.ok(foot.lo[1] < 0.02 && foot.hi[1] > 0.95, 'the post runs from the sand up into the body');
const arm = box('straw:armR__wood'), pad = box('straw:armR__pad'), head = box('straw:head__sack');
assert.ok(arm.hi[1] > 1.55 && arm.lo[0] < -0.36, 'the practice arm hangs from the right shoulder peg (x -0.36, y 1.55)');
assert.ok(pad.lo[1] < arm.lo[1] && pad.hi[1] < 1.3 && pad.hi[0] < -0.3, 'the red pad is on the arm\'s end, below the shoulder');
assert.ok(head.hi[1] > 1.9 && head.hi[1] < 2.1, 'the sack head tops the dummy at about 2 m');
console.log(`straw dummy mesh: ${names.length} pieces, ${total} triangles, every piece faces outward, every part named baked`);
