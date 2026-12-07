'use strict';
// Shared checks for an island's places kit (pass 459; the pattern of tests/gs-places-mesh.cjs): a baked kit's data
// invariants, and where its level places it. Required by tests/frostgate-places.cjs and tests/wreckthrone-places.cjs.
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const root = path.join(__dirname, '..');

// The kit's meshes: every piece faces outward (its triangles wind the way its normals point: the game culls back faces),
// each model within its triangle budget and about its size (SIZE: model -> [[lo, hi] per axis x, y, z] in m).
function checkKit(file, SIZE, budget) {
  const V = vm.createContext({});
  vm.runInContext(fs.readFileSync(path.join(root, 'js', 'baked', file), 'utf8'), V);
  const BAKED = vm.runInContext('BAKED', V);
  const bytes = t => { const b = Buffer.from(t, 'base64'); return b.buffer.slice(b.byteOffset, b.byteOffset + b.length); };
  const out = [];
  for (const model of Object.keys(SIZE)) {
    const names = Object.keys(BAKED).filter(n => n.startsWith(model + ':'));
    assert.ok(names.length >= 1, `${model} is baked (${names.join(', ')})`);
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
    assert.ok(total <= budget, `${model} stays within ${budget} triangles (${total})`);
    const size = [0, 1, 2].map(k => hi[k] - lo[k]);
    SIZE[model].forEach(([a, b], k) => assert.ok(size[k] >= a && size[k] <= b, `${model}: about its size (${size.map(s => s.toFixed(1)).join(' x ')} m; axis ${k} ${a}-${b})`));
    out.push(`${model} ${total}`);
  }
  return { BAKED, out };
}

// The level, built as the game loads it; every slot of every placed model painted, every model placed.
function checkPlaced(L, BAKED, models) {
  const H = L.harbour;
  for (const model of models) assert.ok(H.pieces.some(p => p[0] === model), `${L.name} places ${model}`);
  for (const n of Object.keys(BAKED)) assert.ok(Number.isInteger(H.pieceColors[n.split('__')[1]]), `${L.name} paints ${n}`);
}

const inPoly = (P, x, z) => { let k = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) {
  const [xi, zi] = P[i], [xj, zj] = P[j]; if ((zi > z) !== (zj > z) && x < (xj - xi) * (z - zi) / (zj - zi) + xi) k = !k; } return k; };
// a floor (room or ramp; a turned rect too) holds (x, z)
const onFloor = (R, x, z) => {
  if (R.outline) return inPoly(R.outline, x, z);
  const [x0, x1, z0, z1] = R.rect;
  if (!R.turn) return x > x0 && x < x1 && z > z0 && z < z1;
  const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, c = Math.cos(R.turn), s = Math.sin(R.turn), dx = x - cx, dz = z - cz;
  const lx = dx * c + dz * s, lz = -dx * s + dz * c;
  return Math.abs(lx) < (x1 - x0) / 2 && Math.abs(lz) < (z1 - z0) / 2;
};
const segD = (x, z, [ax, az], [bx, bz]) => { const dx = bx - ax, dz = bz - az, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1))); return Math.hypot(x - ax - dx * t, z - az - dz * t); };
// a placed piece's local point (x across, z its facing) in the world
const toWorld = ([, x, , z, yaw, s = 1], lx, lz) => { const k = Array.isArray(s) ? s : [s, s, s], c = Math.cos(yaw), sn = Math.sin(yaw);
  const ax = lx * k[0], az = lz * k[2]; return [x + ax * c + az * sn, z - ax * sn + az * c]; };

module.exports = { checkKit, checkPlaced, inPoly, onFloor, segD, toWorld, root };
