#!/usr/bin/env node
// A loop pass's own git worktree, ready to test (.claude/iterate.md "Tracks").
//
//   node tools/pass-worktree.cjs add <n> [base]   .claude/worktrees/pass-<n> on branch pass-<n>, off origin/main (or
//                                                 <base>, e.g. origin/wip/pass-201), with server/node_modules linked
//                                                 to the main checkout's; prints the folder
//   node tools/pass-worktree.cjs remove <n>       unlinks it, removes the worktree and deletes the branch
//
// Why the link: Node finds the root node_modules by walking up from a worktree, but not server/node_modules (`ws`),
// so the node group failed wholesale on a worktree's first run (passes 202, 206, 207) until each pass linked it by
// hand (coach 205). The link is a junction: `git worktree remove` leaves its target alone (tried), and `remove` here
// unlinks it first anyway.
'use strict';
const { execFileSync } = require('child_process');
const fs = require('fs');
const path = require('path');

const git = (args, cwd) => execFileSync('git', args, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit'] }).trim();
const [cmd, n, base = 'origin/main'] = process.argv.slice(2);
if (!['add', 'remove'].includes(cmd) || !/^\d+$/.test(n || '')) {
  console.error('usage: node tools/pass-worktree.cjs add <n> [base] | remove <n>');
  process.exit(2);
}
const main = path.resolve(git(['rev-parse', '--git-common-dir'], process.cwd()), '..');
const dir = path.join(main, '.claude', 'worktrees', `pass-${n}`);
const link = path.join(dir, 'server', 'node_modules');

if (cmd === 'add') {
  git(['fetch', '-q', 'origin'], main);
  git(['worktree', 'add', '-q', dir, '-b', `pass-${n}`, base], main);
  const target = path.join(main, 'server', 'node_modules');
  if (!fs.existsSync(target)) console.error(`warning: ${target} is missing: run npm run setup in the main checkout`);
  else if (!fs.existsSync(link)) fs.symlinkSync(target, link, 'junction');
  console.log(dir.replace(/\\/g, '/'));
} else {
  try { if (fs.lstatSync(link).isSymbolicLink()) fs.unlinkSync(link); } catch (e) { if (e.code !== 'ENOENT') throw e; }
  if (fs.existsSync(dir)) git(['worktree', 'remove', dir], main);
  try { git(['branch', '-D', `pass-${n}`], main); } catch { /* already gone */ }
  console.log(`removed pass-${n}`);
}
