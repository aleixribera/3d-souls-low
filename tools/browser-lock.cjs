'use strict';
// The browser lock shared by the loop's passes (docs/two-tracks.md): BROWSER_SLOTS browsers at once (default 2, the
// owner's cap for this PC; why: with one slot, passes 216-218 waited 80 min on it, one 21.7-min hold blocking two
// passes 18-19 min each, coach 220). Every pass calls this script; nothing else creates or removes a slot folder (why: pass 108 deleted another pass's lock and pass 118 overwrote pass 117's
// after a bare 30-minute age rule, so two browsers ran at once).
//
//   node tools/browser-lock.cjs run <pass> -- <command ...>   take (waiting), run the command, release: the usual way
//   node tools/browser-lock.cjs take <pass> [--lease <min>]   hold it across several commands (a keeper beats for it)
//   node tools/browser-lock.cjs renew <pass> [--lease <min>]  extend your own hold
//   node tools/browser-lock.cjs release <pass>                drop your own hold (never someone else's)
//   node tools/browser-lock.cjs status
//   node tools/browser-lock.cjs log [hours]                    every hold in the last hours (default 24): wait, hold, command
//
// A pass holds at most one slot: a `run` or `acquire` by a pass that already holds one runs inside that hold.
// A lock is live while its holder's process (the `run` process or the `take` keeper) is alive or its heartbeat is
// under BEAT_STALE old. Only a lock whose holder is dead AND whose heartbeat stopped may be taken over. A `take` hold
// ends by itself when its lease runs out (default 20 min), so a pass that dies holding it frees the browser. A lock
// without a heartbeat (the old `owner.txt` rule) is never broken: the script waits and says who holds it.
const fs = require('node:fs');
const path = require('node:path');
const { spawn, execFileSync } = require('node:child_process');

const BEAT_EVERY = 10e3, BEAT_STALE = 60e3, POLL = 1e3;
const root = (() => {   // the main checkout, shared by every worktree
  try {
    const common = execFileSync('git', ['rev-parse', '--path-format=absolute', '--git-common-dir'], { cwd: __dirname, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
    return path.dirname(common);
  } catch { return null; }   // a copy with no git: the laptop's remote-test workspaces
})();
// On the Fedora laptop (a remote-test run, or a copy with no git) every workspace shares one lock in the home folder,
// with as many slots as the laptop sustains: LAPTOP_SLOTS game browsers at once (tools/laptop-browsers.cjs, pass 377:
// page loads per minute flat past 4, frames per minute +17% from 4 to 6 and +13% from 6 to 8, under other passes' load;
// 6 keeps each check under 2.5x its time alone). This PC keeps the owner's two.
const LAPTOP_SLOTS = 6;
const onLaptop = process.env.REMOTE_TEST === '1' || (!root && process.platform !== 'win32');
if (!root && !onLaptop) throw new Error('browser-lock: git found no checkout here, so the shared lock has no home');
const LOCK = process.env.BROWSER_LOCK || (onLaptop ? path.join(require('node:os').homedir(), '.cache', 'arena-browser-lock', 'browser.lock') : path.join(root, '.scratch', 'browser.lock'));
if (onLaptop) { try { fs.mkdirSync(path.dirname(LOCK), { recursive: true }); } catch {} }
const SLOTS = Math.max(1, Math.floor(Number(process.env.BROWSER_SLOTS)) || (onLaptop ? LAPTOP_SLOTS : 2));
const slotDirs = Array.from({ length: SLOTS }, (_, i) => i === 0 ? LOCK : `${LOCK}-${i + 1}`);
const OWNER = d => path.join(d, 'owner.json'), BEAT = d => path.join(d, 'beat');
// One line per hold, kept beside the lock: when it was asked for, taken and let go, so a retro measures where browser
// time went instead of guessing (why: rounds took 5 to 25 min in passes 160-169 and nothing said how much was waiting,
// retro 170).
const HISTORY = path.join(path.dirname(LOCK), 'browser-lock.log');
const minutes = ms => (ms / 60e3).toFixed(1);

const alive = pid => { try { process.kill(pid, 0); return true; } catch (e) { return e.code === 'EPERM'; } };
const read = d => { try { return JSON.parse(fs.readFileSync(OWNER(d), 'utf8')); } catch { return null; } };
const beatAge = d => { try { return Date.now() - fs.statSync(BEAT(d)).mtimeMs; } catch { return Infinity; } };
const beat = d => { try { const t = new Date(); fs.utimesSync(BEAT(d), t, t); } catch { try { fs.writeFileSync(BEAT(d), ''); } catch {} } };

// Every slot: free when one is.
function describe() {
  const all = slotDirs.map(describeSlot);
  return { free: all.some(s => s.free), text: SLOTS === 1 ? all[0].text : all.map((s, i) => `slot ${i + 1} ${s.text}`).join('; ') };
}

function describeSlot(LOCK) {
  if (!fs.existsSync(LOCK)) return { free: true, text: 'free' };
  const o = read(LOCK);
  if (!o) {
    let legacy = '';
    try { legacy = fs.readFileSync(path.join(LOCK, 'owner.txt'), 'utf8').trim(); } catch {}
    // A folder just made by take() has no owner.json for a moment: treat as live.
    return { free: false, stale: false, text: `held by ${legacy ? 'pass ' + legacy : 'someone'} (no heartbeat: never broken, waits for its holder)` };
  }
  const age = beatAge(LOCK), live = alive(o.pid) || age < BEAT_STALE;
  const lease = o.until ? `, lease to ${new Date(o.until).toTimeString().slice(0, 8)}` : '';
  const what = o.what ? `, ${minutes(Date.now() - o.since)} min so far: ${o.what}` : '';
  return { free: false, stale: !live, owner: o, text: `held by pass ${o.pass} (pid ${o.pid} ${alive(o.pid) ? 'alive' : 'gone'}, beat ${Math.round(age / 1000)}s ago${lease}${what})` };
}

// One attempt: mkdir is atomic, so of two takers only one wins. A stale lock is renamed away first (also atomic), so
// two passes can't both break it and both win.
function tryTake(pass, pid, until, asked = Date.now(), what = '') {
  for (const dir of slotDirs) if (tryTakeSlot(dir, pass, pid, until, asked, what).took) return { took: true, dir };
  return describe();
}

function tryTakeSlot(LOCK, pass, pid, until, asked, what) {
  const d = describeSlot(LOCK);
  if (!d.free) {
    if (!d.stale) return d;
    const grave = `${LOCK}.stale-${process.pid}-${Date.now()}`;
    try { fs.renameSync(LOCK, grave); } catch { return describeSlot(LOCK); }
    // Another pass may have broken the same dead lock and taken a fresh one between our look and our rename: if what
    // we moved isn't the dead lock we saw, put it back.
    let moved = null; try { moved = JSON.parse(fs.readFileSync(path.join(grave, 'owner.json'), 'utf8')); } catch {}
    if (!moved || moved.since !== d.owner.since || moved.pid !== d.owner.pid) {
      try { fs.renameSync(grave, LOCK); } catch {}
      return describeSlot(LOCK);
    }
    fs.rmSync(grave, { recursive: true, force: true });
    console.log(`browser-lock: took over a dead lock (${d.text})`);
  }
  try { fs.mkdirSync(LOCK); } catch { return describeSlot(LOCK); }
  fs.writeFileSync(OWNER(LOCK), JSON.stringify({ pass: String(pass), pid, since: Date.now(), until, asked, what: what.replace(/\s+/g, ' ').slice(0, 120) }));
  beat(LOCK);
  return { took: true };
}

// Waiters queue first come, first served: each holds a ticket in QUEUE (named by when it asked) and may take a slot only
// while fewer waiters asked before it than slots are free. Why: a pass running commands back to back took the slot again
// within a millisecond of letting it go, while the others polled every 5 s; pass 368 waited a minute behind one pass's
// eight short holds, and 419 min went to waiting in one day.
const QUEUE = `${LOCK}.queue`, TICKET_STALE = 15e3;
const tickets = () => {
  let names = [];
  try { names = fs.readdirSync(QUEUE).sort(); } catch { return []; }
  return names.filter(n => {
    // A waiter touches its ticket every poll: one left untouched is a waiter killed outright (no exit handler ran),
    // whatever its pid (Windows reuses them), and would hold up everyone behind it.
    const f = path.join(QUEUE, n);
    let age = Infinity; try { age = Date.now() - fs.statSync(f).mtimeMs; } catch { return false; }
    if (age < TICKET_STALE) return true;
    try { fs.rmSync(f, { force: true }); } catch {}
    return false;
  });
};
const freeSlots = () => slotDirs.map(describeSlot).filter(d => d.free || d.stale).length;

async function waitTake(pass, pid, until, timeoutMin, what = '') {
  const asked = Date.now(), end = asked + timeoutMin * 60e3;
  // No one waiting: try at once, with no ticket.
  if (!tickets().length) { const r = tryTake(pass, pid, until, asked, what); if (r.took) return r.dir; }
  const ticket = path.join(QUEUE, `${String(asked).padStart(15, '0')}-${String(pass).replace(/[^\w.]/g, '_')}-${process.pid}`);
  try { fs.mkdirSync(QUEUE, { recursive: true }); fs.writeFileSync(ticket, ''); } catch {}
  const drop = () => { try { fs.rmSync(ticket, { force: true }); } catch {} };
  process.on('exit', drop);
  let said = '';
  try {
    for (;;) {
      beat0(ticket);
      const ahead = tickets().indexOf(path.basename(ticket));
      const r = ahead < 0 || ahead < freeSlots() ? tryTake(pass, pid, until, asked, what) : describe();
      if (r.took) return r.dir;
      const text = `${r.text}${ahead > 0 ? `; ${ahead} waiting ahead` : ''}`;
      if (text !== said) { console.log(`browser-lock: waiting, ${text}`); said = text; }
      if (Date.now() > end) { const e = new Error(`browser-lock: gave up after ${timeoutMin} min; ${r.text}`); e.code = 3; throw e; }
      await new Promise(res => setTimeout(res, POLL));
    }
  } finally { drop(); process.removeListener('exit', drop); }
}
const beat0 = f => { try { const t = new Date(); fs.utimesSync(f, t, t); } catch { try { fs.writeFileSync(f, ''); } catch {} } };

// This pass's slot: { o, dir }, or null.
function mine(pass) {
  for (const dir of slotDirs) { const o = read(dir); if (o && o.pass === String(pass)) return { o, dir }; }
  return null;
}
// Held and live: a run inside it needs no slot of its own.
const holding = pass => { const m = mine(pass); return m && (alive(m.o.pid) || beatAge(m.dir) < BEAT_STALE) ? m : null; };

function release(pass) {
  const m = mine(pass), o = m && m.o;
  if (o && o.kind === 'hold') { console.log(`browser-lock: pass ${pass}'s slot is held by ${o.what || 'a long-lived holder'}: stop it instead (node tools/warm-browser.cjs stop)`); return false; }
  if (!o) { console.log(`browser-lock: not yours to release (${describe().text})`); return false; }
  if (o.pid !== process.pid && alive(o.pid)) { try { process.kill(o.pid); } catch {} }
  return releaseDir(m.dir, o);
}
function releaseDir(LOCK, o) {
  const pass = o.pass;
  const now = Date.now(), asked = o.asked || o.since;
  try {
    fs.appendFileSync(HISTORY, [new Date(asked).toISOString(), o.pass, minutes(o.since - asked), minutes(now - o.since), o.what || ''].join('\t') + '\n');
  } catch {}
  const grave = `${LOCK}.done-${process.pid}-${Date.now()}`;
  try { fs.renameSync(LOCK, grave); fs.rmSync(grave, { recursive: true, force: true }); } catch {}
  console.log(`browser-lock: released by pass ${pass}`);
  return true;
}

// For a script that opens Edge itself (style-frames, pc-bench): waits for the lock, beats for it while this process
// lives, and returns the release. Under `run`, which already holds it for the command, it does nothing.
async function acquire(tag, timeoutMin = 90) {
  if (process.env.BROWSER_LOCK_HELD || holding(tag)) return () => {};
  const dir = await waitTake(tag, process.pid, null, timeoutMin, path.basename(process.argv[1] || tag));
  const t = setInterval(() => beat(dir), BEAT_EVERY); t.unref();
  let done = false;
  const free = () => { if (done) return; done = true; clearInterval(t); release(tag); };
  process.on('exit', free);
  return free;
}
// For a long-lived process that holds a slot for a pass in its own name (tools/warm-browser.cjs): it takes one whatever
// the pass already holds (a run of the same pass then runs inside it), beats while it lives and lets it go on exit.
async function hold(tag, what, timeoutMin = 90) {
  // One slot per pass: a pass that already holds one (a take, a run) lets it go first.
  if (holding(tag)) { const e = new Error(`browser-lock: pass ${tag} already holds a slot; release it first (${describe().text})`); e.code = 3; throw e; }
  const dir = await waitTake(tag, process.pid, null, timeoutMin, what);
  const o = read(dir); if (o) { o.kind = 'hold'; fs.writeFileSync(OWNER(dir), JSON.stringify(o)); }
  const t = setInterval(() => beat(dir), BEAT_EVERY); t.unref();
  let done = false;
  const free = () => { if (done) return; done = true; clearInterval(t); const o = read(dir); if (o && o.pid === process.pid) releaseDir(dir, o); };
  free.dir = dir;
  process.on('exit', free);
  return free;
}
module.exports = { acquire, describe, hold };
if (require.main !== module) return;

const args = process.argv.slice(2);
const [cmd, pass] = args;
const opt = (name, dflt) => { const i = args.indexOf(name); return i > 0 && args[i + 1] ? Number(args[i + 1]) : dflt; };
const timeout = opt('--timeout', 90);

(async () => {
  if (cmd === 'status' || !cmd) { console.log(`browser-lock: ${describe().text}`); return; }
  if (cmd === 'log') {   // the holds of the last hours, and each pass's minutes waited and held
    const since = Date.now() - (Number(pass) || 24) * 3600e3, per = new Map();
    let lines = [];
    try { lines = fs.readFileSync(HISTORY, 'utf8').split('\n').filter(Boolean); } catch {}
    for (const l of lines) {
      const [at, who, waited, held, what = ''] = l.split('\t');
      if (!(Date.parse(at) >= since) || !(+waited >= 0) || !(+held >= 0)) continue;
      console.log(`${at.slice(0, 16)}  pass ${who}  waited ${waited} min  held ${held} min  ${what}`);
      const t = per.get(who) || [0, 0, 0]; per.set(who, [t[0] + 1, t[1] + +waited, t[2] + +held]);
    }
    for (const [who, [n, w, h]] of per) console.log(`pass ${who}: ${n} holds, waited ${w.toFixed(1)} min, held ${h.toFixed(1)} min`);
    return;
  }
  if (!pass) { console.error('usage: node tools/browser-lock.cjs run|take|renew|release <pass> ...'); process.exit(2); }

  if (cmd === 'run') {
    const sep = args.indexOf('--'), command = sep > 0 ? args.slice(sep + 1) : [];
    if (!command.length) { console.error('browser-lock run: give the command after --'); process.exit(2); }
    const env = { ...process.env, BROWSER_LOCK_HELD: String(pass) };
    const inside = holding(pass);
    if (inside) console.log(`browser-lock: pass ${pass} already holds a slot; running inside it`);
    const dir = inside ? null : await waitTake(pass, process.pid, null, timeout, command.join(' '));
    // Riding another holder's slot (the warm browser's), touch its ride file while the command lives, so the holder
    // doesn't take its idle for no use and let the slot go under this command's own browser.
    const ride = () => { try { const f = path.join(inside.dir, 'ride'), t = new Date(); try { fs.utimesSync(f, t, t); } catch { fs.writeFileSync(f, ''); } } catch {} };
    if (inside) ride();
    const t = setInterval(() => dir ? beat(dir) : ride(), BEAT_EVERY);
    // The arguments pass through as they are, with no shell between (why: on Windows a joined cmd.exe line broke
    // `run <pass> -- bash -c '...'`'s quoting and ran nothing, pass 233). Only a .cmd/.bat (npm, npx), which Windows
    // starts through cmd.exe alone, goes through a shell, each argument quoted.
    // A whole command given as one string (`-- "a && b"`) keeps its shell too, and on Windows so does a name that is a
    // .cmd shim on PATH (tsc, playwright from node_modules/.bin).
    const shim = name => { try { return /\.(cmd|bat)\s*$/im.test(execFileSync('where', [name], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).split(/\r?\n/)[0]); } catch (e) { return false; } };
    const viaCmd = command.length === 1 && /\s/.test(command[0]) ? true
      : process.platform === 'win32' && (/\.(cmd|bat)$/i.test(command[0]) || /^(npm|npx|pnpm|yarn)$/i.test(command[0]) || (command[0] !== 'node' && !/\.exe$/i.test(command[0]) && shim(command[0])));
    const child = command[0] === 'node' ? spawn(process.execPath, command.slice(1), { stdio: 'inherit', env })
      : viaCmd ? spawn(command.length === 1 ? command[0] : command.map(a => /^[\w.:\/\=-]+$/.test(a) ? a : '"' + a.replace(/"/g, '""') + '"').join(' '), { stdio: 'inherit', shell: true, env })
      : spawn(command[0], command.slice(1), { stdio: 'inherit', env });
    const done = code => { clearInterval(t); if (dir) release(pass); process.exit(code); };
    for (const s of ['SIGINT', 'SIGTERM', 'SIGHUP']) process.on(s, () => { child.kill(); done(130); });
    child.on('exit', code => done(code ?? 1));
    child.on('error', e => { console.error(e.message); done(1); });
    return;
  }

  if (cmd === 'take') {
    const lease = opt('--lease', 20);
    // The keeper owns the hold: it beats while the lease runs and the lock is still this pass's, then lets it go.
    if (holding(pass)) { console.error(`browser-lock: pass ${pass} already holds a slot (renew or release it)`); process.exit(1); }
    const dir = await waitTake(pass, process.pid, Date.now() + lease * 60e3, timeout, 'take');
    const keeper = spawn(process.execPath, [__filename, 'keep', pass], { detached: true, stdio: 'ignore', windowsHide: true });
    keeper.unref();
    const o = read(dir); o.pid = keeper.pid; fs.writeFileSync(OWNER(dir), JSON.stringify(o));
    console.log(`browser-lock: pass ${pass} holds it for ${lease} min (keeper pid ${keeper.pid}); release when Edge is closed`);
    return;
  }

  if (cmd === 'keep') {   // internal: the take keeper
    const t = setInterval(() => {
      const dir = slotDirs.find(d => { const o = read(d); return o && o.pid === process.pid; }), m = dir && { dir, o: read(dir) };
      if (!m) { clearInterval(t); return; }
      if (Date.now() > m.o.until) { releaseDir(m.dir, m.o); clearInterval(t); return; }
      beat(m.dir);
    }, BEAT_EVERY);
    return;
  }

  if (cmd === 'renew') {
    const m = mine(pass), o = m && m.o;
    if (!o) { console.error(`browser-lock: not yours (${describe().text})`); process.exit(1); }
    o.until = Date.now() + opt('--lease', 20) * 60e3; fs.writeFileSync(OWNER(m.dir), JSON.stringify(o)); beat(m.dir);
    console.log(`browser-lock: pass ${pass} renewed to ${new Date(o.until).toTimeString().slice(0, 8)}`);
    return;
  }

  if (cmd === 'release') { process.exit(release(pass) ? 0 : 1); }
  console.error(`browser-lock: unknown command ${cmd}`); process.exit(2);
})().catch(e => { console.error(e.message); process.exit(e.code === 3 ? 3 : 1); });
