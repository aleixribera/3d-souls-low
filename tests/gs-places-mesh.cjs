'use strict';
// Gust Strait's stone-place kit (pass 445, tools/blender/gs_places.py, js/baked/guststrait-places.js): the data's
// invariants. Every piece faces outward (its triangles wind the way its normals point: the game culls back faces), each
// model stays a prop's budget and about its own size (a bollard knee high, a gate leaf across a lock chamber and down
// into the water, a booth a little over a man), and every slot the level places is painted (harbour.pieceColors), and
// the level places each of the three.
// Rebuild: blender -b --factory-startup -P tools/blender/run_asset.py -- gs_places --export; node tools/pack-baked.cjs guststrait-places
// node tests/gs-places-mesh.cjs
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const root = path.join(__dirname, '..');
const V = vm.createContext({});
vm.runInContext(fs.readFileSync(path.join(root, 'js', 'baked', 'guststrait-places.js'), 'utf8'), V);
const BAKED = vm.runInContext('BAKED', V);
const bytes = t => { const b = Buffer.from(t, 'base64'); return b.buffer.slice(b.byteOffset, b.byteOffset + b.length); };
const SIZE = { 'gs-bollard': [[0.4, 0.8], [0.7, 1.0], [0.4, 0.8]], 'gs-gate': [[12, 15], [5.5, 7.5], [0.4, 1]], 'gs-booth': [[5, 8], [3, 4], [1.6, 2.6]] };
const out = [];
for (const model of Object.keys(SIZE)) {
  const names = Object.keys(BAKED).filter(n => n.startsWith(model + ':'));
  assert.ok(names.length >= 2, `${model} is baked (${names.join(', ')})`);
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
    assert.ok(vol > 0, `${name}: faces outward (signed volume ${vol.toFixed(3)})`);
    total += index.length / 3;
  }
  assert.ok(total <= 1200, `${model} stays a prop's 1200 triangles (${total})`);
  const size = [0, 1, 2].map(k => hi[k] - lo[k]);
  SIZE[model].forEach(([a, b], k) => assert.ok(size[k] >= a && size[k] <= b, `${model}: about its size (${size.map(s => s.toFixed(1)).join(' x ')} m; axis ${k} ${a}-${b})`));
  out.push(`${model} ${total} tris ${size.map(s => s.toFixed(1)).join('x')} m`);
}
// where it is placed, each slot has its colour, and each model is placed (js/levels/guststrait.js harbour)
const ctx = vm.createContext({ STORY_LEVELS: [], Math });
for (const f of ['guststrait-foes.js', 'guststrait.js']) vm.runInContext(fs.readFileSync(path.join(root, 'js', 'levels', f), 'utf8').replace(/^const (\w+) =/m, 'var $1 ='), ctx);
const H = vm.runInContext('STORY_LEVELS[0].harbour', ctx);
for (const model of Object.keys(SIZE)) assert.ok(H.pieces.some(p => p[0] === model), `Gust Strait places ${model}`);
for (const n of Object.keys(BAKED)) assert.ok(Number.isInteger(H.pieceColors[n.split('__')[1]]), `Gust Strait paints ${n}`);
console.log(`gs-places mesh: ${out.join(', ')}; faces outward; Gust Strait places ${H.pieces.length}`);
