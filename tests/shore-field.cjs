'use strict';
// The sea's shore field (js/sea-dress.js shoreField, pass 451): built edge by edge, it is the same texture byte for byte
// as the texel-by-texel build it replaced (kept below as the reference), on every level with a harbour.
// node tests/shore-field.cjs
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
const path = require('node:path');
const { engineContext, root } = require('../server/headless.cjs');

const ctx = engineContext({ seed: 5 });
const src = fs.readFileSync(path.join(root, 'src', 'game', 'sea-dress.js'), 'utf8');
const pick = (from, to) => { const a = src.indexOf(from), b = src.indexOf(to, a); assert.ok(a >= 0 && b > a, `sea-dress.js still has ${from}`); return src.slice(a, b); };
const consts = src.match(/const MAX_HULLS = .*;/)[0];
const outlineOf = src.match(/const outlineOf = .*;/)[0];
const field = pick('  function shoreField(H, L) {', '  function sea(G, S, shore) {');
vm.runInContext(`var __shore = (() => {
  const THREE = { DataTexture: class { constructor(data, w, h) { this.image = { data, width: w, height: h }; } }, Vector4: class { constructor(...a) { this.a = a; } } };
  ${consts}
  ${outlineOf}
  ${field}
  // the build before pass 451: every texel against every outline
  function reference(H, L) {
    const polys = [...(H.land || []).map(outlineOf), ...(H.decks || []).map(d => outlineOf(L.rooms.find(R => R.id === d.room)))];
    const b = polys.reduce((a, P) => { const q = polyBounds(P); return [Math.min(a[0], q[0]), Math.max(a[1], q[1]), Math.min(a[2], q[2]), Math.max(a[3], q[3])]; }, [Infinity, -Infinity, Infinity, -Infinity]);
    const m = SHORE_FAR + 2, x0 = b[0] - m, z0 = b[2] - m, w = b[1] - b[0] + 2 * m, d = b[3] - b[2] + 2 * m;
    const nx = Math.min(SHORE_MAX, Math.ceil(w / SHORE_CELL)), nz = Math.min(SHORE_MAX, Math.ceil(d / SHORE_CELL)), data = new Uint8Array(nx * nz);
    const boxes = polys.map(polyBounds);
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
      const x = x0 + (i + 0.5) * w / nx, z = z0 + (j + 0.5) * d / nz;
      let best = SHORE_FAR;
      for (let k = 0; k < polys.length && best > 0; k++) {
        const q = boxes[k];
        if (x < q[0] - best || x > q[1] + best || z < q[2] - best || z > q[3] + best) continue;
        best = Math.min(best, inPoly(polys[k], x, z) ? 0 : polyDist(polys[k], x, z));
      }
      data[j * nx + i] = Math.round(best / SHORE_FAR * 255);
    }
    return data;
  }
  return { shoreField, reference };
})();`, ctx, { filename: 'shore-field' });

const levels = vm.runInContext('ALL_LEVELS.filter(l => l.harbour && ((l.harbour.land || []).length || (l.harbour.decks || []).length)).map(l => l.id)', ctx);
assert.ok(levels.length >= 2, `levels with a harbour: ${levels}`);
for (const id of levels) {
  const t0 = Date.now();
  const now = vm.runInContext(`(() => { const L = ALL_LEVELS.find(l => l.id === '${id}'); return __shore.shoreField(L.harbour, L).tex.image.data; })()`, ctx);
  const t1 = Date.now();
  const ref = vm.runInContext(`(() => { const L = ALL_LEVELS.find(l => l.id === '${id}'); return __shore.reference(L.harbour, L); })()`, ctx);
  const t2 = Date.now();
  assert.equal(now.length, ref.length, `${id}: the same size`);
  let diff = 0; for (let k = 0; k < ref.length; k++) if (now[k] !== ref[k]) diff++;
  assert.equal(diff, 0, `${id}: ${diff} of ${ref.length} texels differ`);
  console.log(`${id}: ${ref.length} texels the same; ${t1 - t0} ms (was ${t2 - t1} ms)`);
}
console.log('shore field: ok');
