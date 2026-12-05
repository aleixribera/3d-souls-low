'use strict';
// Hushfall's hut (pass 427, tools/blender/hf_hut.py, js/baked/hushfall-places.js): the data's invariants. Every piece
// faces outward (its triangles wind the way its normals point: the game culls back faces), the whole stays a prop's
// budget, it stands on its base (nothing under y 0) at about a hut's size, and every slot it paints has a colour where
// a level places it (Hushfall's harbour.pieceColors).
// Rebuild: blender -b --factory-startup -P tools/blender/run_asset.py -- hf_hut --export; node tools/pack-baked.cjs hushfall-places
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const root = path.join(__dirname, '..');
const V = vm.createContext({});
vm.runInContext(fs.readFileSync(path.join(root, 'js', 'baked', 'hushfall-places.js'), 'utf8'), V);
const BAKED = vm.runInContext('BAKED', V);
const bytes = t => { const b = Buffer.from(t, 'base64'); return b.buffer.slice(b.byteOffset, b.byteOffset + b.length); };
const names = Object.keys(BAKED).filter(n => n.startsWith('hf-hut:'));
assert.deepEqual(names.map(n => n.split('__')[1]).sort(), ['dark', 'plaster', 'roof', 'stone', 'timber'], `the hut's five slots (${names.join(', ')})`);
let total = 0;
const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
for (const name of names) {
  const B = BAKED[name], raw = new Int16Array(bytes(B.p));
  const index = B.wide ? new Uint32Array(bytes(B.i)) : new Uint16Array(bytes(B.i));
  const p = i => [0, 1, 2].map(k => B.min[k] + (raw[i * 3 + k] + 32767) / 65534 * B.span[k]);
  const c = [0, 0, 0]; for (let i = 0; i < B.n; i++) p(i).forEach((x, k) => { c[k] += x / B.n; lo[k] = Math.min(lo[k], x); hi[k] = Math.max(hi[k], x); });
  let vol = 0;
  for (let t = 0; t < index.length; t += 3) {
    const [a, b, d] = [index[t], index[t + 1], index[t + 2]].map(i => p(i).map((x, k) => x - c[k]));
    vol += (a[0] * (b[1] * d[2] - b[2] * d[1]) - a[1] * (b[0] * d[2] - b[2] * d[0]) + a[2] * (b[0] * d[1] - b[1] * d[0])) / 6;
  }
  assert.ok(vol > 0, `${name}: faces outward (signed volume ${vol.toFixed(2)})`);
  total += index.length / 3;
}
assert.ok(total <= 1200, `the hut stays a prop's 1200 triangles (${total})`);
assert.ok(lo[1] > -0.01, `it stands on its base (lowest y ${lo[1].toFixed(2)})`);
const size = [hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]];
assert.ok(size[0] > 3 && size[0] < 7 && size[1] > 3 && size[1] < 6 && size[2] > 3 && size[2] < 6, `about a hut's size (${size.map(s => s.toFixed(1)).join(' x ')} m)`);
// where it is placed, each slot has its colour (js/levels/hushfall.js harbour.pieceColors)
const ctx = vm.createContext({ STORY_LEVELS: [], Math });
for (const f of ['hushfall-foes.js', 'hushfall.js']) vm.runInContext(fs.readFileSync(path.join(root, 'js', 'levels', f), 'utf8').replace(/^const (\w+) =/m, 'var $1 ='), ctx);
const H = vm.runInContext('STORY_LEVELS[0].harbour', ctx);
assert.ok(H.pieces.some(p => p[0] === 'hf-hut'), 'Hushfall places huts');
for (const n of names) assert.ok(Number.isInteger(H.pieceColors[n.split('__')[1]]), `Hushfall paints ${n}`);
console.log(`hf-hut mesh: ${names.length} pieces, ${total} triangles, ${size.map(s => s.toFixed(1)).join(' x ')} m, faces outward; Hushfall places ${H.pieces.length}`);
