// commit-msg hook: a release subject ("v7.230.0: ...") goes only on a commit of the release files.
// Why: pass 179's work went out as "v7.229.0" after a caps-hook retry reused .git/COMMIT_EDITMSG (retro 180).
// Install (once per clone): .git/hooks/commit-msg holding
//   #!/bin/sh
//   node tools/commit-msg.cjs "$1"
'use strict';
const fs = require('fs');
const { execFileSync } = require('child_process');

const RELEASE_FILES = new Set([
  'combat-arena-3d.html', 'src/game/config.js', 'src/game/data/changelog.js',
  'package.json', 'package-lock.json', 'server/package.json', 'server/package-lock.json',
]);

const subject = fs.readFileSync(process.argv[2], 'utf8').split('\n')[0];
if (!/^v\d+\.\d+\.\d+:/.test(subject)) process.exit(0);
const staged = execFileSync('git', ['diff', '--cached', '--name-only'], { encoding: 'utf8' }).split('\n').filter(Boolean);
const other = staged.filter((f) => !RELEASE_FILES.has(f));
if (other.length) {
  console.error(`commit-msg: "${subject}" is a release subject, but this commit also holds ${other.slice(0, 5).join(', ')}` +
    `${other.length > 5 ? ' and more' : ''}.\nWrite this commit's own message (a stale .git/COMMIT_EDITMSG?), or release with tools/release.cjs.`);
  process.exit(1);
}
