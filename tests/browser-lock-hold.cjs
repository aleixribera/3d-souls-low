'use strict';
// tools/browser-lock.cjs: a long-lived holder (the warm browser, tools/warm-browser.cjs) takes the pass's slot in its own
// name, a `run` of the same pass runs inside it, and the slot is free again when the holder exits. On the laptop (a
// remote-test run) the lock has the laptop's slot count. Pass 377.
const assert = require('node:assert');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawn, execFileSync } = require('node:child_process');

const tool = path.join(__dirname, '..', 'tools', 'browser-lock.cjs');
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'lock-hold-'));
const env = { ...process.env, BROWSER_LOCK: path.join(dir, 'browser.lock'), BROWSER_SLOTS: '2' };
delete env.BROWSER_LOCK_HELD; delete env.REMOTE_TEST;
const status = (extra = {}) => execFileSync(process.execPath, [tool, 'status'], { env: { ...env, ...extra }, encoding: 'utf8' });

(async () => {
  try {
    // The holder: takes the slot for pass 9001, says so, and lives until told to go.
    const holder = spawn(process.execPath, ['-e', `require(${JSON.stringify(tool)}).hold('9001', 'warm test').then(() => { console.log('held'); process.stdin.on('end', () => process.exit(0)); process.stdin.resume(); })`], { env, stdio: ['pipe', 'pipe', 'inherit'] });
    await new Promise((res, rej) => { holder.stdout.on('data', d => /held/.test(d) && res()); holder.on('exit', () => rej(new Error('holder died'))); });
    assert.match(status(), /slot 1 held by pass 9001/);
    // A run of the same pass rides the hold: no second slot.
    const out = execFileSync(process.execPath, [tool, 'run', '9001', '--', 'node', '-e', 'console.log("inside")'], { env, encoding: 'utf8' });
    assert.match(out, /already holds a slot; running inside it/);
    assert.match(status(), /slot 2 free/);
    // Its slot is not released by `release <pass>` (that would kill it without its cleanup), and it takes no second.
    const rel = (() => { try { return execFileSync(process.execPath, [tool, 'release', '9001'], { env, encoding: 'utf8' }); } catch (e) { return 'refused ' + e.stdout; } })();
    assert.match(rel, /refused .*stop it instead/s);
    const twice = (() => { try { execFileSync(process.execPath, ['-e', `require(${JSON.stringify(tool)}).hold('9001', 'second').then(() => process.exit(0), e => { console.log(e.message); process.exit(1); })`], { env, encoding: 'utf8' }); return 'held twice'; } catch (e) { return e.stdout; } })();
    assert.match(twice, /already holds a slot/);
    // The holder exits (its exit handler runs): the slot is free at once.
    holder.removeAllListeners('exit'); holder.stdin.end(); await new Promise(r => holder.on('exit', r));
    assert.match(status(), /slot 1 free/);
    // The laptop: six slots unless BROWSER_SLOTS says otherwise.
    const laptop = status({ REMOTE_TEST: '1', BROWSER_SLOTS: '' });
    assert.match(laptop, /slot 6 /);
    assert.doesNotMatch(laptop, /slot 7 /);
    console.log('browser-lock hold: ok');
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
})().catch(e => { console.error(e); process.exit(1); });
