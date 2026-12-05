'use strict';
// A second player's load into a running Boss Rush, timed by phase and profiled (pass 352, Track: Speed).
// reconnect-browser's "friend joins" and "reload" steps are this load: ~140 s each on CI's software GL.
//
//   node tools/joiner-load.cjs [--runs N] [--profile out.json] [--programs] [options]
//   ARENA_SOFTWARE_GL=1 for CI's SwiftShader (on the laptop: remote-test, never on this PC)
//
// Prints each phase in ms (page open to scripts run, title to connected, connected to the run's frames); --profile adds
// the joiner's top functions by self time; --programs writes each shader program's GL wait to .scratch/joiner-programs.json.
// Options to find a cost: --own-browser (the joiner in a browser of its own), --close-leader (the run goes on with no
// page), --no-leader (the joiner starts the run), --no-parallel (no KHR_parallel_shader_compile), --front.
// Pass 352 found: beside the leader's page in the same browser, every program link waited 0.25-0.8 s (connected to
// ready ~50 s); in its own browser 2.9 s. Pass 347's beach models changed nothing (57 s before, 55 s after).
const fs = require('node:fs');
const { pinRush, selectRush } = require('../tests/browser-adventure.cjs');
const { chromium } = require('../tests/browser.cjs');
const { createServer } = require('../server/index.cjs');

const arg = (name, dflt) => { const i = process.argv.indexOf(name); return i < 0 ? dflt : process.argv[i + 1]; };
const runs = Number(arg('--runs', 1)), profileOut = arg('--profile', null), leaderless = process.argv.includes('--no-leader');

(async () => {
  const app = createServer({ dev: true, firstPick: false });
  pinRush(app, ['ostrey']);
  await new Promise(resolve => app.server.listen(0, '127.0.0.1', resolve));
  const browser = await chromium.launch({ channel: 'msedge', headless: true });
  const url = 'http://127.0.0.1:' + app.server.address().port + '/combat-arena-3d.html#dev';
  const ready = page => page.waitForFunction(() => multiplayer.info.ready && Game.loading <= 0 && multiplayer.info.receivedFrames > 2,
    null, { timeout: 600000, polling: 100 });
  const browsers = [browser];
  async function open(name, profile) {
    let b = browser;
    if (process.argv.includes('--own-browser') && name !== 'Leader') { b = await chromium.launch({ channel: 'msedge', headless: true }); browsers.push(b); }
    const context = await b.newContext({ viewport: { width: 1000, height: 700 } });
    const page = await context.newPage();
    await page.addInitScript(name => {
      localStorage.setItem('combat-arena-3d.settings', JSON.stringify({ graphics: 'bare', volume: 0 }));
      localStorage.setItem('combatArena.sparring', JSON.stringify({ done: true }));
      localStorage.setItem('combatArena.onlineName', name);
    }, name);
    // Time each shader program's compile and link (the GL calls that wait on it), keyed by the GL program.
    await page.addInitScript(() => {
      const P = WebGL2RenderingContext.prototype, cost = window.__progCost = new WeakMap();
      for (const name of ['linkProgram', 'getProgramParameter', 'getProgramInfoLog', 'getShaderParameter', 'getShaderInfoLog', 'useProgram']) {
        const f = P[name];
        P[name] = function (prog, ...rest) {
          const t = performance.now(); const r = f.call(this, prog, ...rest); const d = performance.now() - t;
          if (prog && typeof prog === 'object') cost.set(prog, (cost.get(prog) || 0) + d);
          window.__glWait = (window.__glWait || 0) + d;
          return r;
        };
      }
    });
    if (process.argv.includes('--no-parallel')) await page.addInitScript(() => {
      const P = WebGL2RenderingContext.prototype, f = P.getExtension, g = P.getSupportedExtensions;
      P.getExtension = function (name) { return name === 'KHR_parallel_shader_compile' ? null : f.call(this, name); };
      P.getSupportedExtensions = function () { return g.call(this).filter(n => n !== 'KHR_parallel_shader_compile'); };
    });
    let cdp = null;
    if (profile) {
      cdp = await context.newCDPSession(page);
      await cdp.send('Profiler.enable'); await cdp.send('Profiler.setSamplingInterval', { interval: 1000 }); await cdp.send('Profiler.start');
    }
    if (process.argv.includes('--front')) await page.bringToFront();
    const t = { start: Date.now() };
    await page.goto(url, { waitUntil: 'commit', timeout: 600000 }); t.commit = Date.now();
    await page.waitForFunction(() => window.__arenaReady, null, { timeout: 600000, polling: 100 }); t.scripts = Date.now();
    return { page, cdp, t };
  }
  try {
    let leader = null;
    if (!leaderless) {
      leader = (await open('Leader')).page;
      await leader.locator('#menuList .title-lead').click();
      await leader.waitForFunction(() => multiplayer.connected);
      await selectRush(leader); await leader.locator('#lobbyStart').click(); await ready(leader);
      console.log('leader in the run');
      if (process.argv.includes('--close-leader')) { await leader.context().close(); console.log('leader closed, the run goes on'); }
    }
    for (let i = 0; i < runs; i++) {
      const { page, cdp, t } = await open('Friend' + i, profileOut && i === runs - 1);
      await page.locator('#menuList .title-lead').click(); t.click = Date.now();
      await page.waitForFunction(() => multiplayer.connected, null, { timeout: 600000, polling: 100 }); t.connected = Date.now();
      if (leaderless) { await selectRush(page); await page.locator('#lobbyStart').click(); }
      await ready(page); t.ready = Date.now();
      const info = await page.evaluate(() => ({ programs: renderer.info.programs ? renderer.info.programs.length : null,
        geometries: renderer.info.memory.geometries, textures: renderer.info.memory.textures }));
      if (process.argv.includes('--programs')) {
        const list = await page.evaluate(() => {
          const gl = renderer.getContext(), dbg = gl.getExtension('WEBGL_debug_renderer_info');
          console.log(dbg ? gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER));
          const who = new Map();
          scene.traverse(o => { for (const m of [].concat(o.material || [])) {
            const prog = renderer.properties.get(m).currentProgram; if (!prog) continue;
            const tag = `${m.type}${m.name ? ':' + m.name : ''}${o.isSkinnedMesh ? ' skinned' : o.isInstancedMesh ? ' instanced' : ''} <${(o.name || o.parent?.name || '').slice(0, 24)}>`;
            const s = who.get(prog) || new Set(); s.add(tag); who.set(prog, s);
          } });
          return { gpu: dbg ? gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) : '', glWait: window.__glWait,
            programs: renderer.info.programs.map(p => [Math.round(window.__progCost.get(p.program) || 0), p.usedTimes, [...(who.get(p) || [])].slice(0, 4).join(' | '), String(p.cacheKey).slice(0, 200)]) };
        });
        fs.writeFileSync('.scratch/joiner-programs.json', JSON.stringify(list, null, 1));
      }
      console.log(`run ${i + 1}: open->commit ${t.commit - t.start} | commit->scripts ${t.scripts - t.commit} | ` +
        `title->connected ${t.connected - t.click} | connected->ready ${t.ready - t.connected} | total ${t.ready - t.start} ms`, JSON.stringify(info));
      if (cdp) {
        const { profile } = await cdp.send('Profiler.stop');
        fs.writeFileSync(profileOut, JSON.stringify(profile));
        const dt = new Map(); const byId = new Map(profile.nodes.map(n => [n.id, n]));
        for (let k = 0; k < profile.samples.length; k++) dt.set(profile.samples[k], (dt.get(profile.samples[k]) || 0) + (profile.timeDeltas[k] || 0));
        const self = new Map();
        for (const [id, us] of dt) {
          const f = byId.get(id).callFrame, key = `${f.functionName || '(anon)'} ${f.url.split('/').pop().split('?')[0]}:${f.lineNumber + 1}`;
          self.set(key, (self.get(key) || 0) + us);
        }
        const total = [...self.values()].reduce((a, b) => a + b, 0);
        console.log(`profile: ${(total / 1000).toFixed(0)} ms sampled; top self time:`);
        for (const [k, us] of [...self].sort((a, b) => b[1] - a[1]).slice(0, 30)) console.log(`  ${(us / 1000).toFixed(0).padStart(7)} ms  ${k}`);
      }
      await page.context().close();
    }
  } finally {
    for (const b of browsers) await b.close().catch(() => {}); await app.close().catch(() => {});
  }
})().catch(e => { console.error(e); process.exitCode = 1; }).finally(() => process.exit());
