// pre-push hook: a code push to main, or a release tag, is refused while main's CI is red two runs running, so the
// next pass fixes it before stacking more work on it. One red run only warns (a flake: rerun its failed jobs).
// Passes: a commit whose subject says "red CI" (the fix), or a newer run in flight for one, or ARENA_PUSH_ON_RED=1.
// Why: main's CI failed almost every run for three hours (2026-12-03, shard 9 and the reconnect smoke) while passes
// pushed v7.258.0-v7.260.0 on it; none reached players (container.yaml waits on green), Aleix couldn't play the new
// first level, and pass 237 spent 66 min and $12 untangling three stacked breaks (coach 240).
// Install (once per clone; worktrees share it): .git/hooks/pre-push holding
//   #!/bin/sh
//   [ -f tools/pre-push.cjs ] || exit 0   # a worktree older than this file
//   exec node tools/pre-push.cjs "$@"
'use strict';
const { execFileSync } = require('node:child_process');

const NOTES = /(\.md$|^\.claude\/|^docs\/[^/]+\.csv$)/; // files that never change what CI tests
const ZERO = /^0+$/;

// runs: newest first, as `gh run list --json status,conclusion,displayTitle,url,databaseId`; a run in flight may carry
// `subjects` (its push's commit subjects: its title is only the head's). Returns { block, warn, text }.
function decide(runs, subjects, env = {}) {
  if (env.ARENA_PUSH_ON_RED === '1') return { block: false, text: '' };
  const done = runs.filter(r => r.status === 'completed' && r.conclusion !== 'cancelled' && r.conclusion !== 'skipped');
  let red = 0;
  while (red < done.length && done[red].conclusion !== 'success') red++;
  if (red === 0) return { block: false, text: '' };
  const first = done[red - 1], newest = done[0];
  const fixing = runs.find(r => r.status !== 'completed' && [r.displayTitle, ...(r.subjects || [])].some(s => /red CI/i.test(s)));
  const ownFix = subjects.some(s => /red CI/i.test(s));
  const where = `"${newest.displayTitle}" ${newest.url}`;
  if (red === 1) {
    return { block: false, warn: true, text: `pre-push: main's last CI run failed (${where}). A flake? ` +
      `gh run rerun ${newest.databaseId} --failed. Two red in a row stops every push to main.` };
  }
  if (ownFix || fixing) {
    return { block: false, warn: true, text: `pre-push: main's CI is red ${red} runs running; ` +
      (ownFix ? 'this push says it fixes it.' : `a fix is in flight ("${fixing.displayTitle}").`) };
  }
  return { block: true, text: [
    `pre-push: refused. main's CI has failed ${red} runs running, since "${first.displayTitle}"; newest ${where}.`,
    'No release reaches players until it is green (container.yaml waits on it).',
    'Fix it first (step 2 Broken): gh run view <id> --log-failed; put "red CI" in the fix\'s subject.',
    'Meanwhile your work can wait on its branch: git push origin HEAD:wip/pass-<n>.',
    'Override (a push that cannot wait): ARENA_PUSH_ON_RED=1 git push ...',
  ].join('\n') };
}

function gitOut(args) { return execFileSync('git', args, { encoding: 'utf8' }); }

function main() {
  if (process.argv[2] && process.argv[2] !== 'origin') return; // only origin's CI is read
  const lines = require('node:fs').readFileSync(0, 'utf8').split('\n').map(l => l.trim().split(/\s+/)).filter(p => p.length === 4);
  const subjects = [];
  let matters = false;
  for (const [, local, remoteRef, remote] of lines) {
    if (ZERO.test(local)) continue; // a delete
    if (/^refs\/tags\/v\d/.test(remoteRef)) { matters = true; continue; }
    if (remoteRef !== 'refs/heads/main') continue;
    const range = ZERO.test(remote) ? [local, '--not', '--remotes=origin'] : [`${remote}..${local}`];
    let files;
    try {
      files = gitOut(['log', '--format=', '--name-only', ...range]).split('\n').filter(Boolean);
      subjects.push(...gitOut(['log', '--format=%s', ...range]).split('\n').filter(Boolean));
    } catch { files = ['?']; } // the remote tip isn't here: treat it as code
    if (files.some(f => !NOTES.test(f))) matters = true;
  }
  if (!matters) return;
  let runs;
  try {
    runs = JSON.parse(execFileSync('gh', ['run', 'list', '-w', 'ci.yaml', '-b', 'main', '--event', 'push', '-L', '15',
      '--json', 'status,conclusion,displayTitle,url,databaseId,headSha'], { encoding: 'utf8', timeout: 20000 }));
  } catch (e) {
    console.error(`pre-push: couldn't read main's CI (${String(e.message).split('\n')[0]}); pushing anyway.`);
    return;
  }
  for (const r of runs) {
    if (r.status === 'completed') continue;
    try { r.subjects = gitOut(['log', '--format=%s', '-20', r.headSha]).split('\n'); } catch { /* not fetched */ }
  }
  const verdict = decide(runs, subjects, process.env);
  if (verdict.text) console.error(verdict.text);
  if (verdict.block) process.exitCode = 1;
}

if (require.main === module) {
  try { main(); } catch (e) { console.error(`pre-push: ${e.message}; pushing anyway.`); }
}
module.exports = { decide, NOTES };
