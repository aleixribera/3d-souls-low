'use strict';
// The open world's data files as the sim wants them (path -> parsed JSON), read from src/ow/data in Node. The page gets
// the same from Vite's glob (src/ow/data/files.ts). `dir` lets a test load a changed copy.
const fs = require('node:fs'), path = require('node:path');
function readData(dir = path.join(__dirname, '../../src/ow/data')) {
  const out = {};
  const walk = d => { for (const f of fs.readdirSync(d, { withFileTypes: true })) {
    const p = path.join(d, f.name);
    if (f.isDirectory()) walk(p); else if (f.name.endsWith('.json')) out['/data/' + path.relative(dir, p).replace(/\\/g, '/')] = JSON.parse(fs.readFileSync(p, 'utf8'));
  } };
  walk(dir);
  return out;
}
module.exports = { readData };
