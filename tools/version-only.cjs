// Exit 0 when <head> differs from <base> only by a release bump (tools/release.cjs) and notes CI ignores: then CI's
// green run on <base> tested the code <head> publishes, and the container need not wait ~10 min for a run of its own.
//   node tools/version-only.cjs <base> <head>        (git revisions; prints why not, exit 1)
// The bump: VERSION (js/config.js), LOAD_STAMP (combat-arena-3d.html), "version" in both package and lock files,
// each line changed only by the old version turning into the new one, and one new entry on top of js/data/changelog.js
// that evaluates. Why: v7.296.0 took 25+ min from tag to players, most of it CI on code already tested (pass 302).
'use strict';
const { execFileSync } = require('node:child_process');
const vm = require('node:vm');

const git = (...args) => execFileSync('git', args, { encoding: 'utf8', maxBuffer: 64 << 20, stdio: ['ignore', 'pipe', 'pipe'] });
const show = (rev, file) => { try { return git('show', `${rev}:${file}`); } catch { return null; } };
const versionAt = rev => /const VERSION = 'v(\d+\.\d+\.\d+)'/.exec(show(rev, 'js/config.js') ?? '')?.[1];
// Same as ci.yaml's paths-ignore.
const NOTES = [/\.md$/, /^\.claude\//, /^docs\/[^/]*\.csv$/, /^docs\/scorecard\//];
const BUMPED = ['js/config.js', 'combat-arena-3d.html', 'package.json', 'package-lock.json', 'server/package.json',
  'server/package-lock.json'];

function check(base, head) {
  const from = versionAt(base), to = versionAt(head);
  if (!from || !to) return 'no VERSION in js/config.js';
  if (from === to) return `VERSION is ${to} on both`;
  const files = git('diff', '--name-only', base, head).split('\n').filter(Boolean);
  for (const file of files) {
    if (NOTES.some(re => re.test(file))) continue;
    const a = show(base, file), b = show(head, file);
    if (a === null || b === null) return `${file} added or removed`;
    if (BUMPED.includes(file)) {
      const al = a.split('\n'), bl = b.split('\n');
      if (al.length !== bl.length) return `${file}: lines added or removed`;
      const bad = al.findIndex((line, i) => line !== bl[i] && line.split(from).join(to) !== bl[i]);
      if (bad >= 0) return `${file}:${bad + 1} changed beyond the version`;
    } else if (file === 'js/data/changelog.js') {
      const al = a.split('\n'), bl = b.split('\n');
      const at = bl.findIndex((line, i) => line !== al[i]);
      if (bl.length !== al.length + 1 || bl.slice(at + 1).join('\n') !== al.slice(at).join('\n')) {
        return 'js/data/changelog.js: more than one line added';
      }
      // The whole line is the entry and nothing else: no code can ride in behind it.
      const str = "'(?:[^'\\\\]|\\\\.)*'";
      const entry = `^\\s*\\{ version: 'v${to.replace(/\./g, '\\.')}', title: ${str}, text: ${str} \\},\\s*$`;
      if (!new RegExp(entry).test(bl[at])) {
        return 'js/data/changelog.js: the new line is not the release entry';
      }
      let list;
      try { list = vm.runInNewContext(`${b}\n;CHANGELOG`, {}, { timeout: 1000 }); } catch (e) { return `changelog.js: ${e.message}`; }
      if (list?.[0]?.version !== `v${to}` || typeof list[0].title !== 'string' || typeof list[0].text !== 'string') {
        return `changelog.js: its first entry is not v${to} with a title and text`;
      }
    } else {
      return `${file} changed`;
    }
  }
  return null;
}

if (require.main === module) {
  const [base, head] = process.argv.slice(2);
  if (!base || !head) { console.error('usage: node tools/version-only.cjs <base> <head>'); process.exit(2); }
  let why;
  try { why = check(base, head); } catch (e) { why = e.message.split('\n')[0]; }
  if (why) { console.log(`not version-only: ${why}`); process.exit(1); }
  console.log(`version-only: ${head} is ${base} plus the release bump`);
}
module.exports = { check };
