'use strict';
// The baked meshes for Node tests, from the packs the page fetches (assets/baked/<file>.bin + src/game/baked/index.js,
// format: tools/baked-format.cjs):
//   bakedTable([files])  { name: { min, span, n, wide?, p, q, i, t? } } with each array as base64, as the old BAKED table
//                        held them (the figure tests decode them so); `files`: only those packs (default: all)
//   bakedBuffers()       { file: ArrayBuffer } for an engine's bakedPack
const fs = require('node:fs');
const path = require('node:path');
const { readIndex, BIN_DIR, KEYS } = require('../tools/baked-format.cjs');

const bins = new Map();
const bin = f => { if (!bins.has(f)) bins.set(f, fs.readFileSync(path.join(BIN_DIR, `${f}.bin`))); return bins.get(f); };

function bakedTable(files) {
  const only = files ? new Set([].concat(files)) : null, out = {};
  for (const [name, e] of Object.entries(readIndex().meshes)) {
    if (only && !only.has(e.f)) continue;
    const m = { min: e.min, span: e.span, n: e.n };
    if (e.wide) m.wide = 1;
    for (const k of KEYS) if (e[k]) m[k] = bin(e.f).subarray(e[k][0], e[k][0] + e[k][1]).toString('base64');
    out[name] = m;
  }
  return out;
}

function bakedBuffers() {
  const out = {};
  for (const f of new Set(Object.values(readIndex().meshes).map(e => e.f))) { const b = bin(f); out[f] = b.buffer.slice(b.byteOffset, b.byteOffset + b.length); }
  return out;
}

/** The placements packed with the meshes ({ file: places }). */
const bakedPlaces = () => readIndex().places;

module.exports = { bakedTable, bakedBuffers, bakedPlaces };
