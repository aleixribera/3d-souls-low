// pre-push hook: a code push to main, or a release tag, is refused while main's CI is red two runs running, so the
// next pass fixes it before stacking more work on it. One red run only warns (a flake: rerun its failed jobs).
// Passes while red: a push whose every code commit's subject starts "Fix red CI" and that carries no release tag, or
// ARENA_PUSH_ON_RED=1. A run in flight with a failed job already counts as red.
// Why: main's CI failed almost every run for three hours (2026-12-03, shard 9 and the reconnect smoke) while passes
// pushed v7.258.0-v7.260.0 on it; none reached players (container.yaml waits on green), Aleix couldn't play the new
// first level, and pass 237 spent 66 min and $12 untangling three stacked breaks (coach 240). Then red from v7.271.0
// while v7.272.0-v7.278.0 went out anyway: runs take ~25 min so the first reds weren't finished (3 pushes), an old
// "Fix red CI" within 20 commits of any run in flight counted as a fix in flight (v7.274.0), and a fix's push carried
// a feature and a release, or a State line saying "red CI fixed" (v7.275.0-v7.278.0) (coach 260).
// Install (once per clone; worktrees share it): .git/hooks/pre-push holding
//   #!/bin/sh
//   [ -f tools/pre-push.cjs ] || exit 0   # a worktree older than this file
//   exec node tools/pre-push.cjs "$@"
'use strict';
const { execFileSync } = require('node:child_process');

const NOTES = /(\.md$|^\.claude\/|^docs\/[^/]+\.csv$)/; // files that never change what CI tests
const ZERO = /^0+$/;

const FIX = /^Fix red CI\b/i;

// runs: newest first, as `gh run list --json status,conclusion,displayTitle,url,databaseId`; a run in flight may carry
// `failedJob: true`. commits: the push's commits as { subject, code } (code: touches a file CI tests); tag: the push
// carries a release tag. Returns { block, warn, text }.
function decide(runs, commits, env = {}, tag = false) {
  if (env.ARENA_PUSH_ON_RED === '1') return { block: false, text: '' };
  const done = runs.filter(r => r.status === 'completed' ? r.conclusion !== 'cancelled' && r.conclusion !== 'skipped' : r.failedJob);
  let red = 0;
  while (red < done.length && done[red].conclusion !== 'success') red++;
  if (red === 0) return { block: false, text: '' };
  const first = done[red - 1], newest = done[0];
  const where = `"${newest.displayTitle}" ${newest.url}` + (newest.status === 'completed' ? '' : ' (in flight, a job failed)');
  if (red === 1) {
    return { block: false, warn: true, text: `pre-push: main's last CI run failed (${where}). A flake? ` +
      `gh run rerun ${newest.databaseId} --failed. Two red in a row stops every push to main.` };
  }
  const code = commits.filter(c => c.code);
  const other = code.filter(c => !FIX.test(c.subject));
  if (code.length && !other.length && !tag) {
    return { block: false, warn: true, text: `pre-push: main's CI is red ${red} runs running; this push is the fix.` };
  }
  const fixing = runs.find(r => r.status !== 'completed' && FIX.test(r.displayTitle));
  return { block: true, text: [
    `pre-push: refused. main's CI has failed ${red} runs running, since "${first.displayTitle}"; newest ${where}.`,
    'No release reaches players until it is green (container.yaml waits on it).',
    tag ? 'No release tag while it is red.' : `Not the fix: "${(other[0] || code[0] || { subject: '?' }).subject}".`,
    fixing ? `A fix is in flight: gh run watch ${fixing.databaseId}; push once it is green.`
      : 'Fix it first (step 2 Broken): gh run view <id> --log-failed; push the fix alone, its subject starting "Fix red CI".',
    'Meanwhile your work can wait on its branch: git push origin HEAD:wip/pass-<n>.',
    'Override (a push that cannot wait): ARENA_PUSH_ON_RED=1 git push ...',
  ].join('\n') };
}

function gitOut(args) { return execFileSync('git', args, { encoding: 'utf8' }); }

function main() {
  if (process.argv[2] && process.argv[2] !== 'origin') return; // only origin's CI is read
  const lines = require('node:fs').readFileSync(0, 'utf8').split('\n').map(l => l.trim().split(/\s+/)).filter(p => p.length === 4);
  const commits = [];
  let tag = false;
  for (const [, local, remoteRef, remote] of lines) {
    if (ZERO.test(local)) continue; // a delete
    if (/^refs\/tags\/v\d/.test(remoteRef)) { tag = true; continue; }
    if (remoteRef !== 'refs/heads/main') continue;
    const range = ZERO.test(remote) ? [local, '--not', '--remotes=origin'] : [`${remote}..${local}`];
    try {
      // One record per commit: \x01, its subject, then its files.
      for (const rec of gitOut(['log', '--format=%x01%s', '--name-only', ...range]).split('\x01').slice(1)) {
        const [subject, ...files] = rec.split('\n').filter(Boolean);
        commits.push({ subject, code: files.some(f => !NOTES.test(f)) });
      }
    } catch { commits.push({ subject: '?', code: true }); } // the remote tip isn't here: treat it as code
  }
  if (!tag && !commits.some(c => c.code)) return;
  let runs;
  try {
    runs = JSON.parse(execFileSync('gh', ['run', 'list', '-w', 'ci.yaml', '-b', 'main', '--event', 'push', '-L', '15',
      '--json', 'status,conclusion,displayTitle,url,databaseId,headSha'], { encoding: 'utf8', timeout: 20000 }));
  } catch (e) {
    console.error(`pre-push: couldn't read main's CI (${String(e.message).split('\n')[0]}); pushing anyway.`);
    return;
  }
  for (const r of runs.filter(x => x.status === 'in_progress').slice(0, 4)) { // a queued run has no failed job
    try {
      r.failedJob = JSON.parse(execFileSync('gh', ['run', 'view', String(r.databaseId), '--json', 'jobs'],
        { encoding: 'utf8', timeout: 15000 })).jobs.some(j => j.conclusion === 'failure');
    } catch { /* unknown: not counted */ }
  }
  const verdict = decide(runs, commits, process.env, tag);
  if (verdict.text) console.error(verdict.text);
  if (verdict.block) process.exitCode = 1;
}

if (require.main === module) {
  try { main(); } catch (e) { console.error(`pre-push: ${e.message}; pushing anyway.`); }
}
module.exports = { decide, NOTES, FIX };
