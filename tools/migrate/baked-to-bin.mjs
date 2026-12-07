// One-time move (rebuild stage 7): the baked meshes from base64 inside JS modules (src/game/baked/<file>.js, which the
// codemod moved from js/baked) to binary packs (assets/baked/<file>.bin) and one index (src/game/baked/index.js).
// node tools/migrate/baked-to-bin.mjs
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
const require = createRequire(import.meta.url);
const { writePack, writeIndex } = require('../baked-format.cjs');
const dir = path.resolve(process.argv[2] || path.join(import.meta.dirname, '../../src/game/baked'));   // or the codemod's output of an old tree
const { BAKED } = await import(pathToFileURL(path.join(dir, 'store.js')).href);
const files = fs.readdirSync(dir).filter(f => f.endsWith('.js') && !['store.js', 'index.js'].includes(f));
const meshes = {}, places = {};
let total = 0;
const T = { p: Int16Array, q: Int8Array, t: Uint16Array };
for (const f of files) {
  const before = new Set(Object.keys(BAKED));
  const mod = await import(pathToFileURL(path.join(dir, f)).href);
  if (mod.BAKED_PLACES) places[f.slice(0, -3)] = mod.BAKED_PLACES;
  const own = {};
  for (const name of Object.keys(BAKED)) if (!before.has(name)) {
    const B = BAKED[name], dec = (k, Ty) => { const b = Buffer.from(B[k], 'base64'); return new Ty(b.buffer, b.byteOffset, b.length / Ty.BYTES_PER_ELEMENT); };
    own[name] = { n: B.n, min: B.min, span: B.span, wide: B.wide, p: dec('p', T.p), q: dec('q', T.q), i: dec('i', B.wide ? Uint32Array : Uint16Array), t: B.t ? dec('t', T.t) : undefined };
  }
  const { entries, bytes } = writePack(f.slice(0, -3), own);
  Object.assign(meshes, entries); total += bytes;
  fs.unlinkSync(path.join(dir, f));
}
writeIndex({ meshes, places });
console.log(`${files.length} files, ${Object.keys(meshes).length} meshes -> assets/baked (${(total / 1048576).toFixed(2)} MB binary), places of ${Object.keys(places).join(', ')}`);
