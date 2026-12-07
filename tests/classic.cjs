'use strict';
// A game module's text as the classic script it was before the move to modules (rebuild stage 7), for the old tests that
// run one file's text in a VM of their own making: its imports, exports and late registry entry dropped, and each
// `late.X` back to the bare name X (the names such a test puts in its VM). New tests use server/headless.cjs instead.
//   classic(file)      file: a path, absolute or from the repo root
//   classicText(src)   the same for text already read
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');

function classicText(src) {
  return src.replace(/\r\n/g, '\n')
    .replace(/^import [^\n]*;\n/gm, '')
    .replace(/^late\.register\(\{[^\n]*\n/gm, '')
    .replace(/^export \{[^}]*\};?\n?/gm, '')
    .replace(/^export default [^\n]*\n?/gm, '')
    .replace(/(?<![.\w$])late\.(\w+)/g, '$1');
}

const classic = file => classicText(fs.readFileSync(path.isAbsolute(file) ? file : path.join(root, file), 'utf8'));

/** The engine's files in load order (src/game/engine.js's imports), relative to src/game: for a tool that loads them
 *  as classic scripts into one VM, so each file's additions can be told apart. */
const engineFiles = () => [...fs.readFileSync(path.join(root, 'src', 'game', 'engine.js'), 'utf8').matchAll(/^import '\.\/([^']+)';$/gm)]
  .map(m => m[1]).filter(f => f !== 'engine-host.js');

module.exports = { classic, classicText, engineFiles };
