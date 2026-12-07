'use strict';
// Names from other games stay out of the game (VISION: "Everything is original"; PLAN 2026-12-02 item 3): no word of
// docs/old-names.txt in js/ (the changelog's history aside), combat-arena-3d.html, tests/ or server/.
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path');
const root = path.join(__dirname, '..');
const names = fs.readFileSync(path.join(root, 'docs/old-names.txt'), 'utf8').split('\n').map(l => l.trim()).filter(l => l && !l.startsWith('#'));
assert.ok(names.length >= 6, 'the list of old names reads');
const re = new RegExp(`\\b(${names.join('|')})`, 'i');
const skip = new Set([path.join(root, 'src/game/data/changelog.js')]);
const files = [path.join(root, 'combat-arena-3d.html')];
const walk = dir => { for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
  const p = path.join(dir, e.name);
  if (e.isDirectory()) { if (e.name !== 'node_modules') walk(p); } else if (/\.(c?js|html)$/.test(e.name)) files.push(p);
} };
for (const d of ['src', 'tests', 'server']) walk(path.join(root, d));
const found = [];
for (const f of files) {
  if (skip.has(f)) continue;
  fs.readFileSync(f, 'utf8').split('\n').forEach((line, i) => { const m = line.match(re); if (m) found.push(`${path.relative(root, f)}:${i + 1}: ${m[0]}`); });
}
assert.deepEqual(found, [], 'old names in the game');
console.log(`original names: ${files.length - 1} files clear of ${names.length} old names`);
