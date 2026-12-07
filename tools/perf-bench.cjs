'use strict';
// The performance benchmark (docs/perf/README.md): the same scripted path through the game every run, on a real GPU,
// writing one small JSON. Not a test: it passes or fails nothing, it measures.
//   node tools/perf-bench.cjs [--label NAME] [--out DIR] [--only load,transitions,play,shots|ow] [--quality normal]
//                             [--size 1920x1080] [--trace] [--software]
// Run it on the Fedora laptop: remote-test --pull .scratch/perf -- node tools/perf-bench.cjs --label baseline
//
// What it does, in order, each part in its own browser context (a fresh one has an empty HTTP cache):
//   load         cold load (empty cache) at full speed and over a throttled "friend's internet" link, then a warm load
//                (same context, cached): navigation to the title's first drawn frame, with the phases between.
//   transitions  title -> a big Story area, title -> a boss duel, title -> Boss Rush alone (lobby, then the run): the
//                loading screen's build, the time to playable, and the hitches in the first seconds after it lifts.
//   play         real-time play, every frame timed: the title (the hub), a big area walked with the camera swept,
//                and the showcase (three Boss Rush bosses with abilities and ultimates, a seeded, scripted fight).
//   ow           the Open World (open-world.html, src/ow): cold loads to the first drawn frame of the sea, each island's
//                build, then 30 s sailing (boarded at the start, held forward: islands stream in on the way) and 30 s of
//                the biggest fight (Grimhold's fort, the captain and his garrison, plus a crowd of 24, the test bot
//                playing), every frame timed. Goal 1's bar: 60 fps on Normal, 1% lows 57+, every load under 3 s.
//   shots        fixed scenes on a hand-stepped clock and a seeded random, the same camera every run, for before/after
//                screenshots that prove nothing looks worse.
// The page is served by the game's own server (server/index.cjs: gzip, cache headers), as the home server serves it.
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');

const args = process.argv.slice(2);
const opt = (name, fallback) => { const i = args.indexOf('--' + name); return i >= 0 ? args[i + 1] : fallback; };
const flag = name => args.includes('--' + name);
const root = path.resolve(__dirname, '..');
const label = opt('label', 'run');
const outDir = path.resolve(root, opt('out', '.scratch/perf'));
const only = new Set((opt('only', 'load,transitions,play,shots')).split(','));
if (only.has('gauntlet')) only.add('shots');   // numbers count only from a build that draws right: see the visual check
// The visual check (docs/perf/README.md): every shot against the known-good build's, the run fails when one differs.
const baselineDir = path.resolve(root, opt('baseline', 'docs/perf/baseline'));
const saveBaseline = flag('save-baseline');
const quality = opt('quality', 'normal');
const [W, H] = opt('size', '1920x1080').split('x').map(Number);
const software = flag('software');
const headed = flag('headed');   // a real window on the display (WAYLAND_DISPLAY), vsync on: frames as the screen shows them
// An effect's cost (pass 411): --tweak '{"quality":{...},"cinematic":{...},"fxBudget":{...}}' merges into the Normal preset
// after the page loads, before any level; --screens corvel,rush plays only those tour screens; --unlocked times frames
// with no vsync even headed, so a cost shows as ms rather than as a missed refresh. The tweak's `js` (page code run as a
// play stretch starts) and `each` (run every frame of it, `t` its seconds) hide or change what a cost run needs.
const tweak = opt('tweak', null) ? JSON.parse(opt('tweak')) : null;
const screens = opt('screens', null) ? new Set(opt('screens').split(',')) : null;
const want = name => !screens || screens.has(name);
const unlocked = flag('unlocked');
fs.mkdirSync(outDir, { recursive: true });
const shotDir = path.join(outDir, 'shots-' + label);

// The GPU, not SwiftShader (the fast-tests pass found headless Chromium on Linux falls back to software without these),
// and no frame cap, so a frame's time is its own cost, not the display's 16.7 ms.
const GPU_ARGS = software ? ['--use-angle=swiftshader', '--enable-unsafe-swiftshader']
  : headed ? ['--enable-gpu', '--ignore-gpu-blocklist']   // Chrome's own default on Linux (ANGLE on OpenGL): Vulkan cannot make a context in a Wayland window
  : ['--use-angle=vulkan', '--enable-gpu', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader'];
const LAUNCH_ARGS = [...GPU_ARGS, ...(headed ? ['--force-device-scale-factor=1', '--ozone-platform=wayland', '--start-fullscreen', `--window-size=${W},${H}`] : []),
  ...(!headed || unlocked ? ['--disable-gpu-vsync', '--disable-frame-rate-limit'] : []), '--autoplay-policy=no-user-gesture-required',
  '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows'];

// A "friend at home" link for the throttled cold load: 40 ms round trip, 50 Mbit/s down, 10 up.
const THROTTLE = { offline: false, latency: 40, downloadThroughput: 50e6 / 8, uploadThroughput: 10e6 / 8 };

// ---- in-page instruments (added before any of the game's scripts run) ---------------------------------------------
function instruments({ quality, who }) {
  try {
    localStorage.setItem('combat-arena-3d.settings', JSON.stringify({ graphics: quality, volume: 0, music: 0 }));
    if (!location.search.includes('firstvisit')) {
      localStorage.setItem('combat-arena-3d.showcase', JSON.stringify({ version: 'bench', at: Date.now() }));
      localStorage.setItem('combatArena.sparring', JSON.stringify({ done: true, seen: true, old: true, offers: 9 }));
      localStorage.setItem('combatArena.onlineName', 'Bench');   // Boss Rush asks a new player's name first
    }
  } catch (e) { /* none */ }
  const B = window.__bench = { marks: {}, longtasks: [], frames: null, rec: null };
  const mark = name => { if (B.marks[name] == null) B.marks[name] = performance.now(); };
  B.mark = mark;
  // __arenaReady is set by boot.js once every script ran: stamp it, then the first frame drawn after it.
  let ready = false;
  Object.defineProperty(window, '__arenaReady', { configurable: true, get: () => ready, set: v => {
    ready = v; if (v) { mark('ready'); requestAnimationFrame(() => requestAnimationFrame(() => mark('firstFrame'))); }
  } });
  let three;
  Object.defineProperty(window, 'THREE', { configurable: true, get: () => three, set: v => { three = v; mark('three'); } });
  document.addEventListener('DOMContentLoaded', () => mark('dcl'));
  try {
    new PerformanceObserver(list => { for (const e of list.getEntries()) B.longtasks.push([e.startTime, e.duration]); })
      .observe({ type: 'longtask', buffered: true });
  } catch (e) { /* no long tasks API */ }
  // Every frame while recording: its time since the last, plus what changed in the renderer (a new shader program, a
  // new texture or geometry on the GPU) so a hitch can be told apart.
  // hold: ticks still skipped after the loading screen goes. Every callback of a frame gets that frame's start time, so
  // the tick that runs after work finished under the screen (in the same frame) would date the next frame from before it.
  let last = 0, hold = 0;
  // --programs also counts what each frame sends the GPU (texture and buffer uploads, mipmaps; every frame since pass 424):
  // a hitch whose main thread is idle shows what the GPU was given (pass 301).
  const up = { n: 0, px: 0, mip: 0, buf: 0 };
  if (who && typeof WebGL2RenderingContext !== 'undefined') {
    const P = WebGL2RenderingContext.prototype, wrap = (name, f) => { const o = P[name]; P[name] = function (...a) { f(a); return o.apply(this, a); }; };
    const px = a => a.length >= 9 ? a[3] * a[4] : a[5] && a[5].width ? a[5].width * a[5].height : 0;
    wrap('texImage2D', a => { up.n++; up.px += px(a); }); wrap('texSubImage2D', a => { up.n++; up.px += a.length >= 9 ? a[4] * a[5] : a[6] && a[6].width ? a[6].width * a[6].height : 0; });
    wrap('texStorage2D', a => { up.n++; up.px += a[3] * a[4]; }); wrap('texImage3D', a => { up.n++; up.px += a[3] * a[4] * a[5]; });
    wrap('generateMipmap', () => { up.mip++; });
    wrap('bufferData', a => { up.buf += typeof a[1] === 'number' ? a[1] : a[1] && a[1].byteLength || 0; });
    wrap('bufferSubData', a => { up.buf += a[2] && a[2].byteLength || 0; });
  }
  const tick = now => {
    requestAnimationFrame(tick);
    const R = B.rec;
    // --programs: the material and object each shader program compiled while recording was first built for.
    if (who && !B.patched && window.__arena && window.__arena.renderer) {
      const r = window.__arena.renderer, rbd = r.renderBufferDirect, progs = r.info.programs, push = progs.push;
      let lastM = null, lastO = null; B.patched = true;
      r.renderBufferDirect = function (c, s, g, m, o) { lastM = m; lastO = o; return rbd.apply(this, arguments); };
      progs.push = function () {
        if (B.rec && lastM) {
          const chain = []; for (let q = lastO, n = 0; q && n < 5; q = q.parent, n++) chain.push((q.name || q.type) + (Object.keys(q.userData).length ? '{' + Object.keys(q.userData).join(',') + '}' : '') + (q === lastO && q.geometry ? '[' + q.geometry.type + ' ' + (q.geometry.attributes.position ? q.geometry.attributes.position.count : 0) + 'v ' + Object.keys(lastM.uniforms || {}).slice(0, 4).join(',') + ']' : ''));
          (B.rec.who = B.rec.who || []).push([+(performance.now() - B.rec.t).toFixed(0), lastM.type + ':' + (lastM.name || '') + (lastM.map ? ' map' : '') + ' | ' + chain.join(' < ')]);
        }
        return push.apply(this, arguments);
      };
    }
    const shown = document.getElementById('loading');   // the game's loading screen, counted or not
    const G = typeof Game !== 'undefined' ? Game : null;   // a top-level const of the game's scripts: not on window
    const loadingNow = !!G && (G.loading > 0 || !!(shown && shown.classList.contains('show')));
    if (R && loadingNow) { R.skipped = (R.skipped || 0) + 1; last = 0; hold = 2; up.n = up.px = up.mip = up.buf = 0; return; }
    if (R && hold > 0) { hold--; R.skipped = (R.skipped || 0) + 1; last = hold ? 0 : now; up.n = up.px = up.mip = up.buf = 0; return; }
    if (R) {
      const info = window.__arena && window.__arena.renderer && window.__arena.renderer.info;
      const programs = info ? info.programs.length : 0, tex = info ? info.memory.textures : 0, geo = info ? info.memory.geometries : 0;
      if (last) R.dt.push(+(now - last).toFixed(2));
      R.prog.push(programs - R.p0);
      if (programs > R.p0 && info) {   // which shader programs a frame compiled: what warm-up missed
        if (!R.programs) R.programs = [];
        R.programs.push([+(now - R.t).toFixed(0), info.programs.slice(R.p0).map(p => p.name + ' ' + String(p.cacheKey).slice(0, 160))]);
      } R.tex.push(tex - R.t0); R.geo.push(geo - R.g0);
      R.p0 = programs; R.t0 = tex; R.g0 = geo;
      R.calls.push(info ? info.render.calls : 0);
      if (who && (!R.gl || R.gl.length < 120) && (up.px > 50000 || up.mip || up.buf > 100000)) (R.gl = R.gl || []).push([+(now - R.t).toFixed(0), up.n, Math.round(up.px / 1000) + 'kpx', up.mip + ' mip', Math.round(up.buf / 1000) + 'kB']);
      up.n = up.px = up.mip = up.buf = 0;
      R.at.push(+now.toFixed(1));
    }
    last = now;
  };
  requestAnimationFrame(tick);
  B.start = () => {
    const info = window.__arena && window.__arena.renderer && window.__arena.renderer.info;
    B.rec = { t: performance.now(), dt: [], prog: [], tex: [], geo: [], calls: [], at: [], p0: info ? info.programs.length : 0,
      t0: info ? info.memory.textures : 0, g0: info ? info.memory.geometries : 0 };
    B.longtasks.length = 0;
  };
  B.stop = () => {
    const R = B.rec; B.rec = null; R.ms = performance.now() - R.t;
    R.longtasks = B.longtasks.filter(([s]) => s >= R.t).map(([s, d]) => [+(s - R.t).toFixed(1), +d.toFixed(1)]);
    R.t0page = R.t; delete R.p0; delete R.t0; delete R.g0; delete R.t;
    return R;
  };
}

// ---- numbers -------------------------------------------------------------------------------------------------------
const round = (v, d = 1) => v == null || !isFinite(v) ? null : +v.toFixed(d);
function frameStats(rec, dropFirst = 0) {
  const dt = rec.dt.slice(dropFirst);
  if (!dt.length) return null;
  const sorted = [...dt].sort((a, b) => a - b), total = dt.reduce((a, b) => a + b, 0), minutes = total / 60000;
  const worst = share => { const n = Math.max(1, Math.round(dt.length * share)); const w = sorted.slice(-n); return w.reduce((a, b) => a + b, 0) / n; };
  const pct = p => sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * p))];
  const over = ms => dt.filter(v => v > ms).length;
  // A hitch with a new shader program or texture in its frame (or the one after: rAF stamps the frame after the work).
  const cause = { program: 0, texture: 0, geometry: 0, none: 0 };
  rec.dt.forEach((v, i) => {
    if (i < dropFirst || v <= 33) return;
    const near = k => (rec[k][i] || 0) + (rec[k][i + 1] || 0);
    if (near('prog') > 0) cause.program++; else if (near('tex') > 0) cause.texture++; else if (near('geo') > 0) cause.geometry++; else cause.none++;
  });
  return {
    frames: dt.length, seconds: round(total / 1000, 1), avgFps: round(1000 / (total / dt.length)),
    low1: round(1000 / worst(0.01)), low01: round(1000 / worst(0.001)),
    p50: round(pct(0.5), 2), p99: round(pct(0.99), 2), max: round(sorted[sorted.length - 1], 1),
    hitch33: over(33), hitch50: over(50), hitch33PerMin: round(over(33) / minutes), hitch50PerMin: round(over(50) / minutes),
    hitchCause: cause, newPrograms: rec.prog.reduce((a, b) => a + b, 0), newTextures: rec.tex.reduce((a, b) => a + Math.max(0, b), 0),
    longtasks: rec.longtasks.length, longtaskMax: round(Math.max(0, ...rec.longtasks.map(l => l[1]))),
    drawCalls: rec.calls.length ? [...rec.calls].sort((a, b) => a - b)[Math.floor(rec.calls.length / 2)] : null,
  };
}

// GC pauses on the main thread, from a Chromium trace of the window.
async function traced(browser, page, fn) {
  if (!flag('trace') && !flag('gc')) return { value: await fn(), gc: null };
  await browser.startTracing(page, { categories: ['devtools.timeline', 'v8', 'disabled-by-default-v8.gc'] });
  const value = await fn();
  const buf = await browser.stopTracing();
  const events = JSON.parse(buf.toString()).traceEvents || [];
  const main = events.find(e => e.name === 'thread_name' && e.args && e.args.name === 'CrRendererMain');
  const gc = events.filter(e => e.ph === 'X' && (e.name === 'MinorGC' || e.name === 'MajorGC') && (!main || (e.pid === main.pid && e.tid === main.tid)));
  const ms = gc.map(e => e.dur / 1000);
  return { value, gc: { count: gc.length, totalMs: round(ms.reduce((a, b) => a + b, 0)), maxMs: round(Math.max(0, ...ms)),
    major: gc.filter(e => e.name === 'MajorGC').length, over5ms: ms.filter(v => v > 5).length } };
}

// --gputrace (pass 424): a Chromium trace of every process (the GPU process and the compositor too) over a play
// stretch, and per slow frame what ran there. The page stamps console.timeStamp('bench-t0') as its clock starts, so its
// frames (performance.now()) line up with the trace's clock. Writes <out>.json (the summary); GPUCATS=a,b sets the categories.
const GPU_CATS = process.env.GPUCATS ? process.env.GPUCATS.split(',') : ['gpu', 'gpu.angle', 'gpu.service', 'viz', 'toplevel', 'devtools.timeline', 'blink.user_timing'];
async function gpuTraced(browser, page, fn, out) {
  // Streamed (ReportEvents) and kept only as slices of 0.5 ms or more plus the names and the stamp: the whole trace of a
  // 30 s Corvel walk passes the 512 MB a string can hold.
  const cdp = await browser.newBrowserCDPSession(), ev = [];
  cdp.on('Tracing.dataCollected', ({ value }) => { for (const e of value) if (e.ph === 'M' || e.ph === 'B' || e.ph === 'E' || (e.ph === 'X' && e.dur >= 500) || e.name === 'TimeStamp' || e.name === 'bench-t0') ev.push(e); });
  const done = new Promise(r => cdp.once('Tracing.tracingComplete', r));
  await cdp.send('Tracing.start', { transferMode: 'ReportEvents', traceConfig: { includedCategories: GPU_CATS, recordMode: 'recordContinuously', traceBufferSizeInKb: 1 << 20 } });
  const rec = await fn();
  // stamped after the stretch (one before it can come before the renderer records), with a mark as a second clock
  await page.evaluate(() => { window.__benchT0 = performance.now(); console.timeStamp('bench-t0'); performance.mark('bench-t0'); });
  await new Promise(r => setTimeout(r, 300));
  await cdp.send('Tracing.end'); await done; await cdp.detach().catch(() => {});
  const pageT0 = await page.evaluate(() => window.__benchT0);
  rec.gpu = gpuSummary(ev, rec, pageT0);
  fs.writeFileSync(out + '.json', JSON.stringify(rec.gpu, null, 1));
  // what was kept, with the stretch's frames, for a look of one's own (zcat <out>.events.json.gz)
  fs.writeFileSync(out + '.events.json.gz', require('node:zlib').gzipSync(JSON.stringify({ pageT0, t0page: rec.t0page, at: rec.at, dt: rec.dt, ev })));
  return rec;
}
function gpuSummary(ev, rec, pageT0) {
  const names = {}, procs = {};
  for (const e of ev) if (e.ph === 'M') { if (e.name === 'thread_name') names[e.pid + ':' + e.tid] = e.args.name; if (e.name === 'process_name') procs[e.pid] = e.args.name; }
  const stamp = ev.find(e => e.name === 'TimeStamp' && e.args && e.args.data && e.args.data.message === 'bench-t0') || ev.find(e => e.name === 'bench-t0');
  if (!stamp) return { error: 'no bench-t0 stamp in the trace', names: [...new Set(ev.map(e => e.name))].slice(0, 200) };
  const toTrace = pageMs => stamp.ts + (pageMs - pageT0) * 1000;
  // Complete slices (X, and B/E paired per thread) off the renderer's main thread: where a frame's time went.
  const spans = [], open = {};
  for (const e of ev) {
    const th = (procs[e.pid] || e.pid) + '/' + (names[e.pid + ':' + e.tid] || e.tid);
    if (e.ph === 'X' && e.dur >= 500) spans.push([e.ts, e.ts + e.dur, th, e.name]);
    else if (e.ph === 'B') (open[e.pid + ':' + e.tid] = open[e.pid + ':' + e.tid] || []).push(e);
    else if (e.ph === 'E') { const b = (open[e.pid + ':' + e.tid] || []).pop(); if (b && e.ts - b.ts >= 500) spans.push([b.ts, e.ts, th, b.name]); }
  }
  const t0 = toTrace(rec.t0page), t1 = toTrace(rec.at[rec.at.length - 1]);
  const inRun = spans.filter(s => s[1] > t0 && s[0] < t1);
  const sum = (list, a, b) => { const m = {}; for (const [s, e, th, n] of list) { const o = Math.min(e, b) - Math.max(s, a); if (o > 0) { const k = th + ' | ' + n; m[k] = (m[k] || 0) + o / 1000; } } return m; };
  const top = (m, n, scale = 1) => Object.entries(m).map(([k, v]) => [k, +(v * scale).toFixed(2)]).sort((x, y) => y[1] - x[1]).slice(0, n);
  const whole = sum(inRun, t0, t1), frames = rec.dt.length;
  const slow = [];
  rec.dt.forEach((dt, i) => {
    if (dt <= 25 || slow.length >= 30) return;
    const b = toTrace(rec.at[i]), a = b - dt * 1000;
    slow.push({ at: Math.round(rec.at[i] - rec.t0page), ms: Math.round(dt), top: top(sum(inRun.filter(s => s[1] > a && s[0] < b), a, b), 12) });
  });
  return { frames, perFrame: top(whole, 40, 1 / frames), slow };
}

// --gpuparts S (pass 424): where the GPU's frame goes on a tour screen, by the GPU's own clock. The tour's walk is played
// for S s, then the game goes on drawing where it stands while each part of the scene is left out of the frame in turn
// (layer 0 off for the frame), its GPU time read with EXT_disjoint_timer_query_webgl2 round visuals.draw. Median ms of
// each variant; the plain frame is measured between them, its spread is the noise. Page code: no closure over Node.
async function gpuParts() {
  const gl = __arena.renderer.getContext(), ext = gl.getExtension('EXT_disjoint_timer_query_webgl2');
  if (!ext) return { error: 'no EXT_disjoint_timer_query_webgl2' };
  if (Game.player) Game.player.hp = Game.player.maxHp = 1e9;
  const tris = o => { let n = 0; o.traverse(q => { if ((q.isMesh || q.isPoints) && q.geometry) { const g = q.geometry; n += (g.index ? g.index.count : g.attributes.position ? g.attributes.position.count : 0) * (q.isInstancedMesh ? q.count : 1) / 3; } }); return Math.round(n / 1000); };
  const sets = { plain: [] };
  sets.foes = Game.enemies.filter(e => e.rig).map(e => e.rig.root);
  { const c = camera.position, d = e => Math.hypot(e.x - c.x, e.z - c.z);   // (pass 451) by distance from the camera
    sets['foes past 30 m'] = Game.enemies.filter(e => e.rig && d(e) > 30).map(e => e.rig.root);
    sets['foes past 60 m'] = Game.enemies.filter(e => e.rig && d(e) > 60).map(e => e.rig.root); }
  // (pass 451) where the draw calls come from: every skinned mesh, every figure ink shell, sprites, and each of the
  // scene's top-level groups
  { const sk = [], ink = [], spr = []; scene.traverse(o => { if (o.isSkinnedMesh) (o.userData.ink ? ink : sk).push(o); if (o.isSprite) spr.push(o); });
    sets['skinned x' + sk.length] = sk; sets['figure ink x' + ink.length] = ink; sets['sprites x' + spr.length] = spr;
    const cnt = o => { let n = 0; o.traverse(x => { if (x.isMesh || x.isSprite || x.isPoints || x.isLine) n++; }); return n; };
    for (const c of [...scene.children].map(c => [c, cnt(c)]).sort((a, b) => b[1] - a[1]).slice(0, 14)) sets['top ' + (c[0].name || c[0].type) + '#' + c[0].id + ' ' + c[1] + 'obj'] = [c[0]]; }
  const transp = [], opaque = [];
  scene.traverse(o => { if ((o.isMesh || o.isPoints || o.isSprite || o.isLine) && o.material) (([].concat(o.material)).some(m => m.transparent) ? transp : opaque).push(o); });
  sets.transparent = transp;
  sets.allScene = [scene];
  // the heaviest group under the scene (the level, pass 424: 10 of Corvel's 16 ms), then its own parts and its
  // meshes by material kind
  const big = [...scene.children].sort((a, b) => tris(b) - tris(a))[0];
  sets['stage ' + (big.name || big.type) + ' ' + tris(big) + 'k'] = [big];
  const parts = [...big.children].map(c => [c, tris(c)]).sort((a, b) => b[1] - a[1]);
  for (const [c, t] of parts.slice(0, 12)) sets[(c.name || c.type) + '#' + c.id + ' ' + t + 'k ' + c.children.length + 'ch'] = [c];
  const byKind = {};
  big.traverse(o => { if (!(o.isMesh || o.isPoints) || !o.material) return; const m = [].concat(o.material)[0]; const k = 'kind ' + (m.type === 'ShaderMaterial' ? 'Shader:' + (m.name || (m.fragmentShader || '').length) : m.type) + (m.transparent ? ' transp' : ''); (byKind[k] = byKind[k] || []).push(o); });
  for (const [k, L] of Object.entries(byKind).sort((a, b) => b[1].length - a[1].length).slice(0, 10)) sets[k + ' x' + L.length] = L;
  // swaps: the stage's lit (Standard) meshes drawn with a flat material (raster and vertex cost only) or depth only
  const std = byKind[Object.keys(byKind).find(k => k.startsWith('kind MeshStandardMaterial') && !k.includes('transp'))] || [];
  const flat = new THREE.MeshBasicMaterial({ color: 0x777777 }), depthOnly = new THREE.MeshBasicMaterial({ colorWrite: false });
  const swaps = { 'std flat': flat, 'std depth only': depthOnly };
  // shader variants of the stage's lit materials (clones compiled with one change), what each part of the shading costs
  const variant = (name, xform) => {
    const map = new Map();
    for (const o of std) { const m = [].concat(o.material)[0]; if (map.has(m)) continue;
      const c = m.clone(), ob = m.onBeforeCompile, key = m.customProgramCacheKey ? m.customProgramCacheKey() : '';
      c.onBeforeCompile = (sh, r) => { if (ob) ob.call(m, sh, r); xform(sh); }; c.customProgramCacheKey = () => key + '|' + name; map.set(m, c); }
    return map;
  };
  const LB = THREE.ShaderChunk.lights_fragment_begin;
  const pointSkip = LB.replace('getPointLightInfo( pointLight, geometryPosition, directLight );', 'if ( pointLight.color.r + pointLight.color.g + pointLight.color.b > 0.0 ) { getPointLightInfo( pointLight, geometryPosition, directLight );')
    .replace(/(RE_Direct\( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight \);)/, '$1 }');
  const triOld = /return texture2D\(wSide, vWPos\.zy \* wScaleSide\)\.rgb \* n\.x \+ texture2D\(wTop, vWPos\.xz \* wScaleTop\)\.rgb \* n\.y\s*\+ texture2D\(wSide, vWPos\.xy \* wScaleSide\)\.rgb \* n\.z;/;
  const triNew = `vec2 uA = vWPos.zy * wScaleSide, uB = vWPos.xz * wScaleTop, uC = vWPos.xy * wScaleSide; vec2 aX = dFdx(uA), aY = dFdy(uA), bX = dFdx(uB), bY = dFdy(uB), cX = dFdx(uC), cY = dFdy(uC);
  vec3 s = vec3(0.0); if (n.x > 0.0) s += textureGrad(wSide, uA, aX, aY).rgb * n.x; if (n.y > 0.0) s += textureGrad(wTop, uB, bX, bY).rgb * n.y; if (n.z > 0.0) s += textureGrad(wSide, uC, cX, cY).rgb * n.z; return s;`;
  const variants = {
    'std point lights skipped at 0': variant('v1', sh => { sh.fragmentShader = sh.fragmentShader.replace('#include <lights_fragment_begin>', pointSkip); }),
    'std no point lights (3 at 0)': variant('v2', sh => { sh.fragmentShader = sh.fragmentShader.replace('#include <lights_fragment_begin>', LB.replace('#if ( NUM_POINT_LIGHTS > 0 ) && defined( RE_Direct )', '#if 0')); }),
    'std triplanar skips 0 weights': variant('v3', sh => { sh.fragmentShader = sh.fragmentShader.replace(triOld, triNew); }),
    'std simple surface (look)': variant('v4', sh => { sh.fragmentShader = '#define W_SIMPLE\n' + sh.fragmentShader; }),
    'std no relief (look)': variant('v5', sh => { sh.fragmentShader = sh.fragmentShader.replace('if (wRelief > 0.0) {', 'if (false) {'); }),
    'std no baked (look)': variant('v6', sh => { sh.fragmentShader = '#undef BAKED_LIGHT\n' + sh.fragmentShader.replace(/#ifdef BAKED_LIGHT/g, '#if 0').replace(/#if defined\( BAKED_LIGHT \)/g, '#if 0'); }),
  };
  for (const k of Object.keys(variants)) { swaps[k] = variants[k]; sets[k] = []; }
  for (const k of Object.keys(swaps)) sets[k] = [];
  // (pass 451) the post's own passes, each left out for the frame
  const posts = { 'post bloom off': visuals.passes.bloom, 'post grade off': visuals.passes.grade };
  for (const k of Object.keys(posts)) sets[k] = [];
  const lightInfo = { point: 0, visible: 0, lit: 0, spot: 0, dir: 0, hemi: 0 };
  scene.traverse(o => { if (o.isPointLight) { lightInfo.point++; if (o.visible) { lightInfo.visible++; if (o.intensity > 0) lightInfo.lit++; } } if (o.isSpotLight && o.visible) lightInfo.spot++; if (o.isDirectionalLight && o.visible) lightInfo.dir++; if (o.isHemisphereLight && o.visible) lightInfo.hemi++; });
  const stdKeys = new Set(); for (const o of std.slice(0, 40)) { const pr = __arena.renderer.properties.get([].concat(o.material)[0]); if (pr && pr.currentProgram) stdKeys.add(String(pr.currentProgram.cacheKey).split(',').slice(0, 60).join(',').slice(0, 400)); }
  lightInfo.stdPrograms = stdKeys.size; lightInfo.stdKey = [...stdKeys][0] || '';
  const q = [], res = {}, cpu = {}, calls = {}; let cur = null, hidden = [], swapped = [], c0 = 0;   // cpu (pass 451): the main thread's ms in the draw
  const begin = () => {
    for (const o of sets[cur] || []) o.traverse(x => { hidden.push([x, x.layers.mask]); x.layers.mask = 0; });   // each object tests its own layers
    if (swaps[cur]) for (const o of std) { swapped.push([o, o.material]); o.material = swaps[cur] instanceof Map ? swaps[cur].get([].concat(o.material)[0]) || o.material : swaps[cur]; }
    if (posts[cur]) posts[cur].enabled = false;
    const query = gl.createQuery(); gl.beginQuery(ext.TIME_ELAPSED_EXT, query); q.push([query, cur]);
    c0 = performance.now();
    __arena.renderer.info.autoReset = false; __arena.renderer.info.reset();
  };
  const end = () => {
    (cpu[cur] = cpu[cur] || []).push(performance.now() - c0);
    (calls[cur] = calls[cur] || []).push(__arena.renderer.info.render.calls); __arena.renderer.info.autoReset = true;
    gl.endQuery(ext.TIME_ELAPSED_EXT);
    if (posts[cur]) posts[cur].enabled = true;
    for (const [o, m] of hidden) o.layers.mask = m; hidden = [];
    for (const [o, m] of swapped) o.material = m; swapped = [];
    for (let i = q.length - 1; i >= 0; i--) {
      const [query, name] = q[i];
      if (!gl.getQueryParameter(query, gl.QUERY_RESULT_AVAILABLE)) continue;
      if (!gl.getParameter(ext.GPU_DISJOINT_EXT)) (res[name] = res[name] || []).push(gl.getQueryParameter(query, gl.QUERY_RESULT) / 1e6);
      gl.deleteQuery(query); q.splice(i, 1);
    }
  };
  const H = visuals.hooks; H.beforeDraw.push(() => { if (cur) begin(); }); H.afterDraw.push(() => { if (cur) end(); });
  const order = [];
  for (const k of Object.keys(sets)) if (k !== 'plain') order.push('plain', k);
  order.push('plain');
  const frames = n => new Promise(r => { let i = 0; const f = () => (++i >= n ? r() : requestAnimationFrame(f)); requestAnimationFrame(f); });
  for (const k of order) { cur = k; await frames(45); }
  cur = null; await frames(10);
  const med = L => { const s = [...L].sort((a, b) => a - b); return +s[s.length >> 1].toFixed(2); };
  const out = {};
  for (const k of Object.keys(res)) out[k] = [med(res[k]), res[k].length, +Math.min(...res[k]).toFixed(2), +Math.max(...res[k]).toFixed(2), cpu[k] ? med(cpu[k]) : null, calls[k] ? med(calls[k]) : null];
  out.lights = lightInfo;
  // (pass 451) Overdraw: how many times each covered pixel is shaded, drawn in play's order (opaque front to back), for
  // the stage's lit meshes alone and for every opaque mesh: each fragment that passes the depth test adds one.
  try {
    const size = __arena.renderer.getDrawingBufferSize(new THREE.Vector2()), w = size.x >> 1, h = size.y >> 1;
    const rt = new THREE.WebGLRenderTarget(w, h, { type: THREE.FloatType, depthBuffer: true });
    const count = new THREE.MeshBasicMaterial({ color: new THREE.Color(1 / 64, 0, 0), blending: THREE.AdditiveBlending, depthTest: true, depthWrite: true, fog: false });
    const px = new Float32Array(w * h * 4), R = __arena.renderer;
    const measure = keep => {
      const saved = []; scene.traverse(o => { saved.push([o, o.layers.mask]); });
      for (const [o] of saved) if ((o.isMesh || o.isPoints || o.isSprite || o.isLine) && !keep.has(o)) o.layers.mask = 0;
      const prevT = R.getRenderTarget(), prevO = scene.overrideMaterial, prevC = R.getClearColor(new THREE.Color()), prevA = R.getClearAlpha();
      scene.overrideMaterial = count; R.setRenderTarget(rt); R.setClearColor(0, 0); R.clear(); R.render(scene, camera);
      R.readRenderTargetPixels(rt, 0, 0, w, h, px);
      R.setRenderTarget(prevT); scene.overrideMaterial = prevO; R.setClearColor(prevC, prevA);
      for (const [o, m] of saved) o.layers.mask = m;
      let n = 0, sum = 0; for (let i = 0; i < w * h; i++) { const v = px[i * 4] * 64; if (v > 0.5) { n++; sum += v; } }
      return { cover: +(n / (w * h)).toFixed(3), shaded: +(sum / Math.max(1, n)).toFixed(2) };
    };
    out.overdraw = { std: measure(new Set(std)), opaque: measure(new Set(opaque.filter(o => o.isMesh && !(o.material && [].concat(o.material).some(m => m.transparent))))) };
    rt.dispose(); count.dispose();
  } catch (e) { out.overdraw = { error: String(e).slice(0, 200) }; }
  return out;
}

// A CPU profile's heaviest functions: by self time, and by total time (self plus everything it called).
// What the main thread ran during each slow frame: the frame's window [at - dt, at] (page time) against the profile's
// samples (pageStart: performance.now() when the profiler started). Per spike, the heaviest game functions (self and
// inclusive time) and what the time went to outside script (GC, (program) = the browser's own work, e.g. the GPU).
function spikesOf(profile, pageStart, rec, over = 25, n = 6) {
  const byId = new Map(profile.nodes.map(node => [node.id, node])), parent = new Map();
  for (const node of profile.nodes) for (const c of node.children || []) parent.set(c, node.id);
  const key = node => `${node.callFrame.functionName || '(anon)'} ${node.callFrame.url.split('/').pop().split('?')[0]}:${node.callFrame.lineNumber + 1}`;
  const times = []; let t = profile.startTime;
  for (const d of profile.timeDeltas) { t += d; times.push(pageStart + (t - profile.startTime) / 1000); }
  const out = [];
  rec.dt.forEach((dt, i) => {
    if (dt <= over) return;
    const end = rec.at[i], start = end - dt, self = new Map(), total = new Map();
    profile.samples.forEach((id, k) => {
      if (times[k] < start || times[k] > end) return;
      const ms = (profile.timeDeltas[k + 1] || 0) / 1000;
      const node = byId.get(id); self.set(key(node), (self.get(key(node)) || 0) + ms);
      const seen = new Set();
      for (let cur = id; cur != null; cur = parent.get(cur)) { const nk = key(byId.get(cur)); if (seen.has(nk)) continue; seen.add(nk); total.set(nk, (total.get(nk) || 0) + ms); }
    });
    const top = m => [...m].sort((a, b) => b[1] - a[1]).slice(0, n).map(([k, v]) => k + ' ' + Math.round(v));
    out.push({ at: Math.round(end - rec.t0page), dt, self: top(self), total: top([...total].filter(([k]) => !/^\((root|program|idle)\)/.test(k) || true)).slice(0, n + 4) });
  });
  return out;
}

function topFunctions(profile, n = 25) {
  const byId = new Map(profile.nodes.map(node => [node.id, node])), dt = profile.timeDeltas, self = new Map();
  profile.samples.forEach((id, i) => self.set(id, (self.get(id) || 0) + (dt[i] || 0) / 1000));
  const parent = new Map(); for (const node of profile.nodes) for (const c of node.children || []) parent.set(c, node.id);
  const key = node => `${node.callFrame.functionName || '(anon)'} ${node.callFrame.url.split('/').pop().split('?')[0]}:${node.callFrame.lineNumber + 1}`;
  const selfBy = new Map(), totalBy = new Map();
  for (const [id, ms] of self) {
    const node = byId.get(id); selfBy.set(key(node), (selfBy.get(key(node)) || 0) + ms);
    const seen = new Set();
    for (let cur = id; cur != null; cur = parent.get(cur)) { const k = key(byId.get(cur)); if (seen.has(k)) continue; seen.add(k); totalBy.set(k, (totalBy.get(k) || 0) + ms); }
  }
  const top = m => [...m].sort((a, b) => b[1] - a[1]).slice(0, n).map(([k, v]) => [k, Math.round(v)]);
  return { self: top(selfBy), total: top(totalBy) };
}

// ---- the game's server ---------------------------------------------------------------------------------------------
async function startServer() {
  const { createServer } = require(path.join(root, 'server/index.cjs'));
  const app = createServer({ replayDir: null });
  await new Promise(resolve => app.server.listen(0, '127.0.0.1', resolve));
  return { app, url: `http://127.0.0.1:${app.server.address().port}/combat-arena-3d.html?lazy` };   // ?lazy: the players' load order, not a test page's (src/main.ts)
}

async function newPage(browser, { throttle = false } = {}) {
  const context = await browser.newContext(headed ? { viewport: null } : { viewport: { width: W, height: H }, deviceScaleFactor: 1 });
  await context.addInitScript(instruments, { quality, who: flag('programs') });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text().slice(0, 300)); });
  if (flag('verbose')) { page.on('pageerror', e => console.error('pageerror', e.message)); page.on('console', m => console.error('console', m.type(), m.text().slice(0, 300))); }
  const cdp = await context.newCDPSession(page);
  if (headed) {   // the whole screen, as a player sees it: the screen's own pixels, 1920x1080 (scale 1)
    const { windowId } = await cdp.send('Browser.getWindowForTarget');
    await cdp.send('Browser.setWindowBounds', { windowId, bounds: { windowState: 'fullscreen' } });
  }
  await cdp.send('Network.enable');
  if (throttle) await cdp.send('Network.emulateNetworkConditions', THROTTLE);
  return { context, page, errors, cdp };
}

// From navigation to the title's first drawn frame, and the phases between (ms from navigation start).
async function measureLoad(page, cdp, url) {
  let bytes = 0, requests = 0;
  const onData = e => { bytes += e.encodedDataLength; requests++; };
  cdp.on('Network.loadingFinished', onData);
  await page.goto(url, { waitUntil: 'commit' });
  await page.waitForFunction(() => window.__bench && window.__bench.marks.firstFrame != null, null, { timeout: 120000, polling: 50 }).catch(async e => {
    const state = await page.evaluate(() => JSON.stringify({ marks: window.__bench && window.__bench.marks, ready: document.readyState, arena: !!window.__arenaReady, mode: typeof Game !== 'undefined' && Game.mode, screen: typeof Game !== 'undefined' && Game.screen })).catch(x => String(x));
    await page.screenshot({ path: path.join(outDir, label + '-stuck.png') }).catch(() => {});
    throw new Error('the page never drew its first frame: ' + state + ' ' + e.message.split(String.fromCharCode(10))[0]);
  });
  cdp.off('Network.loadingFinished', onData);
  return page.evaluate(({ bytes, requests }) => {
    const m = window.__bench.marks, nav = performance.getEntriesByType('navigation')[0];
    const res = performance.getEntriesByType('resource');
    const scripts = res.filter(r => r.initiatorType === 'script' || r.name.endsWith('.js') || r.name.includes('.js?'));
    const game = scripts.filter(r => /\/(assets|src)\//.test(r.name)), three = res.filter(r => r.name.includes('cdn.jsdelivr.net'));
    const end = list => list.length ? Math.max(...list.map(r => r.responseEnd)) : null;
    const r1 = v => v == null ? null : Math.round(v);
    return {
      htmlMs: r1(nav && nav.responseEnd), dclMs: r1(m.dcl), threeMs: r1(m.three), threeFetchedMs: r1(end(three)),
      gameScriptsFetchedMs: r1(end(game)), readyMs: r1(m.ready), firstFrameMs: r1(m.firstFrame),
      requests, kb: Math.round(bytes / 1024), gameScripts: game.length, threeFiles: three.length,
      longtasks: window.__bench.longtasks.length, longtaskMs: r1(window.__bench.longtasks.reduce((a, l) => a + l[1], 0)),
      longestTask: r1(Math.max(0, ...window.__bench.longtasks.map(l => l[1]))),
    };
  }, { bytes, requests });
}

async function gpuString(page) {
  return page.evaluate(() => {
    const gl = __arena.renderer.getContext(), ext = gl.getExtension('WEBGL_debug_renderer_info');
    return ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER);
  });
}

const frames = n => `new Promise(r => { let k = ${n}; const f = () => (--k > 0 ? requestAnimationFrame(f) : r()); requestAnimationFrame(f); })`;

// A transition through the game's own loading screen, timed: the build, the time until playable, then `after` seconds
// of play with every frame recorded (shaders or textures met for the first time show here).
async function transition(page, kind, id, after = 4, playable = null) {
  const enter = await page.evaluate(async ({ kind, id }) => {
    const B = window.__bench, t0 = performance.now(), wrap = (obj, key) => { const f = obj[key]; obj[key] = function (...a) { const s = performance.now(); try { return f.apply(this, a); } finally { B.build = (B.build || 0) + performance.now() - s; } }; return () => { obj[key] = f; }; };
    B.build = 0;
    const undo = wrap(Game, kind === 'fight' ? 'startFight' : 'startLevel');
    const [name, tip] = kind === 'fight' ? Game.duelCard(id) : Game.levelCard(id);
    Game.loadingFirst(name, tip, () => kind === 'fight' ? Game.startFight(id) : Game.startLevel(id));
    await new Promise(r => { const f = () => (Game.mode === 'play' && Game.loading <= 0 ? r() : requestAnimationFrame(f)); requestAnimationFrame(f); });
    undo();
    const playable = performance.now() - t0;
    const programs = __arena.renderer.info.programs.length, textures = __arena.renderer.info.memory.textures;
    return { buildMs: Math.round(B.build), playableMs: Math.round(playable), programs, textures };
  }, { kind, id });
  if (playable) await playable();   // e.g. start a CPU profile of the seconds after the screen lifts
  const rec = await page.evaluate(async after => { __bench.start(); await new Promise(r => setTimeout(r, after * 1000)); return __bench.stop(); }, after);
  return { ...enter, rec };
}

async function toTitle(page) {
  await page.evaluate(async () => {
    if (typeof showcase !== 'undefined') showcase.stop();
    if (Game.mode !== 'menu') { Game.mode = 'menu'; }
    Game.showMenu('main');
    await new Promise(r => setTimeout(r, 300));
  });
}

async function main() {
  const { app, url } = await startServer();
  const browser = await chromium.launch({ headless: !headed, args: LAUNCH_ARGS, executablePath: process.env.ARENA_CHROMIUM || undefined });   // ARENA_CHROMIUM: a browser other than Playwright's own
  const result = { label, when: new Date().toISOString(), quality, size: [W, H], software, headed, gpu: null, chromium: browser.version(),
    load: {}, transitions: {}, play: {}, errors: [] };
  const save = () => fs.writeFileSync(path.join(outDir, label + '.json'), JSON.stringify(result, null, 1));
  try {
    try { result.loadavg = fs.readFileSync('/proc/loadavg', 'utf8').trim(); } catch (e) { result.loadavg = null; }
    // ---- load ----
    if (only.has('load')) {
      for (const [name, throttle] of [['cold', false], ['coldThrottled', true]]) {
        const runs = [];
        for (let i = 0; i < 3; i++) {
          const P = await newPage(browser, { throttle });
          runs.push(await measureLoad(P.page, P.cdp, url));
          if (!result.gpu) result.gpu = await gpuString(P.page);
          if (name === 'cold' && i === 2) {   // warm: a second visit in the same context, its cache filled
            const W2 = [];
            for (let j = 0; j < 3; j++) {
              const page2 = await P.context.newPage();
              const cdp2 = await P.context.newCDPSession(page2); await cdp2.send('Network.enable');
              W2.push(await measureLoad(page2, cdp2, url));
              await page2.close();
            }
            result.load.warm = W2;
          }
          result.errors.push(...P.errors);
          await P.context.close();
        }
        result.load[name] = runs;
        save();
      }
    }
    // ---- profile: a sampled CPU profile of a warm load and a level's build, the top functions by self and total time ----
    if (only.has('profile')) {
      const P = await newPage(browser);
      await measureLoad(P.page, P.cdp, url);
      const page2 = await P.context.newPage();
      const cdp2 = await P.context.newCDPSession(page2);
      await cdp2.send('Profiler.enable'); await cdp2.send('Profiler.setSamplingInterval', { interval: 200 });
      await cdp2.send('Profiler.start');
      await measureLoad(page2, cdp2, url);
      result.profile = { load: topFunctions((await cdp2.send('Profiler.stop')).profile) };
      await toTitle(page2);
      for (const [kind, id] of [['level', 'corvel'], ['level', 'gull-rock'], ['fight', 'kingsBlade']]) {
        await cdp2.send('Profiler.start');
        let build = null;
        await transition(page2, kind, id, 4, async () => { build = topFunctions((await cdp2.send('Profiler.stop')).profile); await cdp2.send('Profiler.start'); });
        result.profile[id] = build; result.profile[id + ' after'] = topFunctions((await cdp2.send('Profiler.stop')).profile);
        await toTitle(page2);
      }
      await P.context.close();
      save();
    }
    // ---- transitions ----
    if (only.has('transitions')) {
      const P = await newPage(browser);
      await measureLoad(P.page, P.cdp, url);
      if (!result.gpu) result.gpu = await gpuString(P.page);
      await toTitle(P.page);
      for (const [kind, id, key] of [['level', 'corvel', 'bigArea'], ['level', 'gull-rock', 'church'], ['fight', 'kingsBlade', 'bossDuel'], ['level', 'corvel', 'bigAreaAgain']]) {
        const T = await transition(P.page, kind, id);
        result.transitions[key] = { id, buildMs: T.buildMs, playableMs: T.playableMs, programs: T.programs, textures: T.textures, after: frameStats(T.rec) };
        await toTitle(P.page);
        save();
      }
      result.errors.push(...P.errors);
      await P.context.close();
      // Boss Rush alone, from a fresh title: the lobby, then the run (the lobby's frame boots the engine a second time).
      const R = await newPage(browser);
      await measureLoad(R.page, R.cdp, url);
      const rush = await R.page.evaluate(async () => {
        const wait = (ok, s, what) => new Promise((r, no) => { const end = performance.now() + s * 1000; const f = () => ok() ? r() : performance.now() > end ? no(new Error('timed out: ' + what)) : setTimeout(f, 16); f(); });
        await wait(() => Game.screen === 'main', 20, 'title');
        const t0 = performance.now();
        const i = Game.menuItems.findIndex(m => m.name === 'Boss Rush');
        if (i < 0) throw new Error('no Boss Rush in ' + Game.menuItems.map(m => m.name).join(', '));
        input.suspended = false; gamepad.neutralRequired = false;   // a headless page has no focus
        Game.select(i, true); Game.confirm();
        await wait(() => multiplayer.connected, 60, 'lobby');
        const lobby = performance.now() - t0;
        await new Promise(r => setTimeout(r, 1500));
        const t1 = performance.now();
        input.suspended = false; document.getElementById('lobbyStart').click();
        await wait(() => multiplayer.info.ready && Game.loading <= 0 && !multiplayer.runIntroActive && multiplayer.info.receivedFrames > 2, 90, 'run');
        return { lobbyMs: Math.round(lobby), runMs: Math.round(performance.now() - t1) };
      }).catch(e => ({ error: String(e).slice(0, 200) }));
      result.transitions.bossRush = rush;
      result.errors.push(...R.errors);
      await R.context.close();
      save();
    }
    // ---- play ----
    if (only.has('play')) {
      const P = await newPage(browser);
      await measureLoad(P.page, P.cdp, url);
      if (!result.gpu) result.gpu = await gpuString(P.page);
      await toTitle(P.page);
      // The hub: the title screen (and its scene) for 10 s.
      let r = await traced(browser, P.page, () => P.page.evaluate(async () => { __bench.start(); await new Promise(r => setTimeout(r, 10000)); return __bench.stop(); }));
      result.play.title = { ...frameStats(r.value), gc: r.gc };
      save();
      // A big area: in, then 25 s walking forward with the camera swept slowly left and right; enemies come.
      await transition(P.page, 'level', 'corvel', 0.1);
      r = await traced(browser, P.page, () => P.page.evaluate(async () => {
        let seed = 777; Math.random = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
        Game.player.hp = Game.player.maxHp = 1e9;
        input.suspended = false;   // a headless page has no focus
        input.down('KeyW');
        __bench.start();
        const t0 = performance.now();
        await new Promise(r => { const f = () => {
          const t = (performance.now() - t0) / 1000; if (t > 25) { r(); return; }
          Game.mouseLook(Math.sin(t * 0.9) * 6, 0); requestAnimationFrame(f); }; requestAnimationFrame(f); });
        input.up('KeyW');
        return __bench.stop();
      }));
      result.play.bigArea = { ...frameStats(r.value, 30), gc: r.gc };
      await toTitle(P.page);
      save();
      // The showcase: three bosses at a late run's pace, abilities, ultimates, and two fades between fights.
      r = await traced(browser, P.page, () => P.page.evaluate(async () => {
        __bench.start();
        // As the title's Tutorial and the first launch start it: the loading screen painted, then the show's setup under it.
        await new Promise(r => {
          document.getElementById('loading').classList.add('show');
          requestAnimationFrame(() => requestAnimationFrame(() => { if (!showcase.play({ skippable: true, toMenu: false, onEnd: r })) r(); }));
          setTimeout(r, 120000);
        });
        return __bench.stop();
      }));
      result.play.showcase = { ...frameStats(r.value), gc: r.gc, beats: await P.page.evaluate(() => { const rep = showcase.report(); return rep && rep.beats ? rep.beats.length : null; }) };
      result.errors.push(...P.errors);
      await P.context.close();
      save();
    }
    // ---- gauntlet: the done-bar (docs/perf/README.md "The gauntlet"). The heaviest real play, end to end, every frame
    // timed except the loading screens': the busiest area fought through with a death and a respawn, the burning town,
    // a Boss Rush fight with three co-op players, and the showcase's three late-run bosses with abilities and ultimates.
    if (only.has('gauntlet')) {
      const P = await newPage(browser);
      await measureLoad(P.page, P.cdp, url);
      if (!result.gpu) result.gpu = await gpuString(P.page);
      result.display = await P.page.evaluate(() => ({ inner: [innerWidth, innerHeight], screen: [screen.width, screen.height], dpr: devicePixelRatio,
        graphics: JSON.parse(localStorage.getItem('combat-arena-3d.settings') || '{}').graphics, drawing: [__arena.renderer.domElement.width, __arena.renderer.domElement.height] }));
      await toTitle(P.page);
      const G = result.gauntlet = {};
      const all = { dt: [], prog: [], tex: [], geo: [], calls: [], longtasks: [], ms: 0 };
      // --spikes: a CPU profile of each part, and what ran in each slow frame (spikesOf).
      const profiled = async fn => {
        if (!flag('spikes')) return fn();
        await P.cdp.send('Profiler.enable'); await P.cdp.send('Profiler.setSamplingInterval', { interval: 500 }); await P.cdp.send('Profiler.start');
        await P.page.waitForTimeout(500);   // (pass 451) starting the sampler stalls the page a moment: not the stretch's frame
        const pageStart = await P.page.evaluate(() => performance.now());
        const rec = await fn();
        const { profile } = await P.cdp.send('Profiler.stop');
        rec.spikes = spikesOf(profile, pageStart, rec);
        rec.profile = { profile, pageStart };
        return rec;
      };
      const keep = (name, rec, drop = 0) => {
        G[name] = frameStats(rec, drop) || { frames: 0 };   // an entry recorded before its first frame
        if (rec.spikes) G[name].spikes = rec.spikes;
        if (rec.profile) {   // the whole profile (DevTools opens it) and the frames, to look closer afterwards
          fs.writeFileSync(path.join(outDir, `${label}-${name}.cpuprofile`), JSON.stringify(rec.profile.profile));
          Object.assign(G[name], { profileStart: rec.profile.pageStart, frameAt: rec.at, frameDt: rec.dt, t0page: rec.t0page });
        }
        G[name].slow = rec.dt.map((v, i) => [Math.round(rec.at[i] - rec.t0page), v]).filter(([, v]) => v > 17.5);
        if (rec.programs) G[name].programs = rec.programs;
        if (rec.who) G[name].who = rec.who;
        for (const k of ['dt', 'prog', 'tex', 'geo', 'calls']) all[k].push(...rec[k].slice(drop));
        all.longtasks.push(...rec.longtasks); all.ms += rec.ms;
        save();
      };
      // Walk forward for `seconds`, the camera swept left and right, a light attack every 0.45 s and a heavy every 2.1 s;
      // `dieAt`: the player dies then (the death, the respawn at the bonfire, the world reset) and walks on.
      const walk = (seconds, dieAt = -1) => P.page.evaluate(async ({ seconds, dieAt }) => {
        let seed = 777; Math.random = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
        const tough = () => { if (Game.player.alive()) Game.player.hp = Game.player.maxHp = 1e9; };
        input.suspended = false; gamepad.neutralRequired = false;
        __bench.start();
        const t0 = performance.now();
        let died = false, lastLight = 0, lastHeavy = 0;
        await new Promise(r => { const f = () => {
          const t = (performance.now() - t0) / 1000; if (t > seconds) { r(); return; }
          if (dieAt >= 0 && t > dieAt && !died) { died = true; Game.player.die(); }
          if (Game.player.alive()) tough();
          input.down('KeyW');
          if (t - lastLight > 0.45) { lastLight = t; input.down('KeyJ'); setTimeout(() => input.up('KeyJ'), 60); }
          if (t - lastHeavy > 2.1) { lastHeavy = t; input.down('KeyK'); setTimeout(() => input.up('KeyK'), 300); }
          Game.mouseLook(Math.sin(t * 0.9) * 6, 0); requestAnimationFrame(f); }; requestAnimationFrame(f); });
        input.up('KeyW');
        return __bench.stop();
      }, { seconds, dieAt });
      // 1. The busiest area (the Final Castle, most enemies of any level): in through the loading screen, 40 s fought
      //    through, a death at 24 s and the respawn.
      let T = await transition(P.page, 'level', 'corvel', 0.01);
      keep('areaEntry', T.rec);
      keep('area', await profiled(() => walk(40, 24)));
      await toTitle(P.page);
      // 2. The burning town (fire everywhere): in, 20 s fought through.
      T = await transition(P.page, 'level', 'test-town', 0.01);
      keep('townEntry', T.rec);
      keep('town', await profiled(() => walk(20)));
      await toTitle(P.page);
      // 3. Boss Rush, four players: this page leads the lobby, three of the game's own bots (the lobby's simulation, as
      //    the server runs them) join the run as soon as it starts, and fight the boss beside the player for 40 s.
      const rush = await P.page.evaluate(async () => {
        const wait = (ok, s, what) => new Promise((r, no) => { const end = performance.now() + s * 1000; const f = () => ok() ? r() : performance.now() > end ? no(new Error('timed out: ' + what)) : setTimeout(f, 16); f(); });
        await wait(() => Game.screen === 'main', 20, 'title');
        const i = Game.menuItems.findIndex(m => m.name === 'Boss Rush');
        if (i < 0) throw new Error('no Boss Rush in ' + Game.menuItems.map(m => m.name).join(', '));
        input.suspended = false; gamepad.neutralRequired = false;
        Game.select(i, true); Game.confirm();
        await wait(() => multiplayer.connected, 60, 'lobby');
        await new Promise(r => setTimeout(r, 1000));
        input.suspended = false; document.getElementById('lobbyStart').click();
        await wait(() => multiplayer.info.ready && Game.loading <= 0 && !multiplayer.runIntroActive && multiplayer.info.receivedFrames > 2, 90, 'run');
        return true;
      }).catch(e => ({ error: String(e).slice(0, 200) }));
      if (rush !== true) G.rushError = rush.error;
      else {
        const bots = [0, 1, 2].map(() => app.sim.addBot());
        G.rushBots = bots.filter(Boolean).length;
        const R = await profiled(() => P.page.evaluate(async () => {
          const wait = (ok, s) => new Promise(r => { const end = performance.now() + s * 1000; const f = () => ok() || performance.now() > end ? r() : setTimeout(f, 50); f(); });
          await wait(() => (multiplayer.info.players || []).length >= 4, 5);
          const tough = () => { if (Game.player.alive()) Game.player.hp = Game.player.maxHp = 1e9; };
          input.suspended = false;
          __bench.start();
          const t0 = performance.now();
          let lastLight = 0;
          await new Promise(r => { const f = () => {
            const t = (performance.now() - t0) / 1000; if (t > 40) { r(); return; }
            tough();
            const boss = Game.enemies.find(e => e.isBoss && e.isBoss() && e.alive && e.alive());
            if (boss && Game.lock !== boss) Game.setLock(boss);
            input.down('KeyW');
            if (t - lastLight > 0.45) { lastLight = t; input.down('KeyJ'); setTimeout(() => input.up('KeyJ'), 60); }
            requestAnimationFrame(f); }; requestAnimationFrame(f); });
          input.up('KeyW');
          const rec = __bench.stop();
          rec.players = (multiplayer.info.players || []).length;
          return rec;
        }));
        G.rushPlayers = R.players;
        keep('rush', R);
      }
      await P.page.evaluate(() => { try { multiplayer.leave && multiplayer.leave(); } catch (e) { /* none */ } });
      await toTitle(P.page);
      // 4. The showcase: three Boss Rush bosses at a late run's pace, every ability and ultimate in its script, two fades.
      const S = await profiled(() => P.page.evaluate(async () => {
        // Started as the title's Tutorial and the first launch start it: its setup under the loading screen.
        __bench.start();
        $('loading').classList.add('show');
        await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(() => {
          if (!showcase.play({ skippable: true, toMenu: false, onEnd: r })) r();
          setTimeout(r, 120000);
        })));
        return __bench.stop();
      }));
      keep('showcase', S);
      G.whole = frameStats(all);
      G.whole.over33 = all.dt.filter(v => v > 33).length;
      G.whole.over17 = all.dt.filter(v => v > 17.5).length;
      result.errors.push(...P.errors);
      await P.context.close();
      save();
    }
    // ---- tour: PLAN P1's check (docs/speed.md). The game as a player meets it today, every frame timed and no part
    // skipped for being slow: a first visit's load to the title, the menus walked by keys (Story, Back, Boss Rush, Leave,
    // twice), Gull Rock and Corvel each chosen and played from their start (30 s walked and fought through), Corvel's
    // Captain fought, and a Boss Rush fight alone. Loads are from the choice to control (the loading screen's wait).
    // Frames over 25 ms are P1's stutters; the 1% low is the slowest 1% of frames' average rate.
    if (only.has('ow')) {
      result.ow = await openWorld(browser, url.replace('combat-arena-3d.html?lazy', 'open-world.html?fresh'), result);
      save();
    }
    if (only.has('tour')) {
      const TOUR = result.tour = { loads: {}, screens: {} };
      // Its own server: the gauntlet's lobby still holds its bots, and the tour's page must lead a lobby of its own.
      const own = await startServer(), url = own.url;
      try {
      const STUTTER = 25;
      const keepT = (name, rec) => {
        const s = frameStats(rec) || { frames: 0 };
        s.over25 = rec.dt.filter(v => v > STUTTER).length;
        s.stutters = rec.dt.map((v, i) => [Math.round(rec.at[i] - rec.t0page), Math.round(v)]).filter(([, v]) => v > STUTTER).slice(0, 40);
        // (pass 451) the slowest frames whatever their length, [ms into the stretch, ms]: what sets the 1% low
        s.slowest = rec.dt.map((v, i) => [Math.round(rec.at[i] - rec.t0page), Math.round(v * 10) / 10]).sort((a, b) => b[1] - a[1]).slice(0, Math.round(rec.dt.length * 0.01) + 12);   // the 1% and a margin (p1Misses)
        try { s.load = +fs.readFileSync('/proc/loadavg', 'utf8').split(' ')[0]; } catch (e) { /* not Linux */ }
        if (rec.spikes) s.spikes = rec.spikes;
        if (rec.who) s.who = rec.who;
        if (rec.gl) s.gl = rec.gl;   // --programs: what each program compiled in play was built for
        if (rec.trace) { s.trace = rec.trace; const c = rec.trace.map(q => q[2]).sort((x, y) => x - y); s.drawCalls = c[c.length >> 1]; s.drawCallsMax = c[c.length - 1]; }
        TOUR.screens[name] = s; save();
        console.log(`tour ${name}: ${s.frames} frames, avg ${s.avgFps} fps, 1% low ${s.low1}, worst ${s.max} ms, ${s.over25} over ${STUTTER} ms, load ${s.load}`);
      };
      // The machine's floor: a page that only clears a full-screen WebGL canvas each frame, for 30 s. What drops here is
      // the laptop's, not the game's.
      // blank-webgl-half (pass 451): the same page drawing every other frame, as the menus' scene does
      // (CONFIG.VISUALS.lobbyScene.fps). On the laptop's Wayland a frame that draws nothing paces the next one late:
      // that page alone showed the menus' 1% low with an idle main thread and an empty GPU, so it is the menus' floor.
      for (const floorName of ['blank-webgl', 'blank-webgl-half']) {
        if (!want(floorName) && !(floorName === 'blank-webgl-half' && (want('menus') || want('menus-idle')))) continue;
        const B = await newPage(browser);
        await B.page.goto(url.replace(/combat-arena-3d\.html.*/, 'healthz')).catch(() => {});
        const rec = await B.page.evaluate(async every => {
          document.body.innerHTML = ''; document.body.style.margin = '0';
          const c = document.createElement('canvas'); c.width = innerWidth; c.height = innerHeight; c.style.display = 'block'; document.body.appendChild(c);
          const gl = c.getContext('webgl2'); const dt = [], at = []; let last = 0; const t0 = performance.now();
          await new Promise(r => { const f = now => { if (last) { dt.push(now - last); at.push(now); } last = now; if (dt.length % every === 0) { gl.clearColor(0.1, 0.1, 0.12, 1); gl.clear(gl.COLOR_BUFFER_BIT); } if (now - t0 > 30000) r(); else requestAnimationFrame(f); }; requestAnimationFrame(f); });
          return { dt, at, t0page: t0, prog: [], tex: [], geo: [], calls: [], longtasks: [], ms: 30000 };
        }, floorName === 'blank-webgl' ? 1 : 2);
        keepT(floorName, rec);
        await B.context.close();
      }
      // A first visit: a fresh browser profile, nothing stored, to the title's first frame.
      { const F = await newPage(browser); const l = await measureLoad(F.page, F.cdp, url + '?firstvisit'); TOUR.loads.firstVisit = l; result.errors.push(...F.errors); await F.context.close(); }
      const P = await newPage(browser);
      TOUR.loads.title = await measureLoad(P.page, P.cdp, url);
      if (tweak) {
        await P.page.waitForFunction(() => window.__arenaReady, null, { timeout: 60000 });
        TOUR.tweak = tweak;
        await P.page.evaluate(t => {
          const V = CONFIG.VISUALS;
          Object.assign(V.quality.normal, t.quality || {}); Object.assign(V.cinematic.normal, t.cinematic || {});
          Object.assign(V.fxBudgets.normal, t.fxBudget || {});
          if (t.density != null) V.scenery.density.normal = t.density;
          // js / each (pass 418): page code run when a play stretch starts / every frame of it (hide the sea, far foes)
          window.__benchTweak = { js: t.js || '', each: t.each ? (0, eval)('(t) => { ' + t.each + ' }') : null };
          visuals.setQuality('bare'); visuals.setQuality('normal');
        }, tweak);
      }
      if (!result.gpu) result.gpu = await gpuString(P.page);
      console.log(`tour loads: first visit ${TOUR.loads.firstVisit.firstFrameMs} ms, again ${TOUR.loads.title.firstFrameMs} ms to the title`);
      await toTitle(P.page);
      await P.page.waitForFunction(() => typeof lobbyScene === 'undefined' || lobbyScene.ready === undefined || lobbyScene.ready, null, { timeout: 60000 }).catch(() => {});
      // The title left alone (pass 451, only with --screens menus-idle): what the menus cost with nothing driving them.
      if (screens && screens.has('menus-idle')) {
        await P.page.evaluate(() => { input.suspended = false; __bench.start(); });
        await P.page.waitForTimeout(10000);
        keepT('menus-idle', await P.page.evaluate(() => __bench.stop()));
      }
      // The menus, by keys, as menu-perf walks them.
      if (flag('spikes')) { await P.cdp.send('Profiler.enable'); await P.cdp.send('Profiler.setSamplingInterval', { interval: 500 }); await P.cdp.send('Profiler.start'); await P.page.waitForTimeout(500); }   // (pass 451) the sampler takes a moment to start: the walk's first frames had no samples
      const menuStart = await P.page.evaluate(() => performance.now());
      await P.page.evaluate(() => { input.suspended = false; __bench.start(); });
      const pick = async name => {
        for (let i = 0; i < 12 && await P.page.evaluate(() => Game.menuItems[Game.selected].name) !== name; i++) { await P.page.keyboard.press('ArrowDown'); await P.page.waitForTimeout(120); }
        await P.page.keyboard.press('Enter');
      };
      const land = (fn, what) => P.page.waitForFunction(fn, null, { timeout: 30000 }).catch(() => { throw new Error('tour: ' + what + ' did not land'); });
      for (let round = 0; round < (want('menus') ? 2 : 0); round++) {
        await pick('Story'); await land(() => Game.screen === 'storyRun', 'Story'); await P.page.waitForTimeout(1200);
        await P.page.keyboard.press('Escape'); await land(() => Game.screen === 'main', 'Back'); await P.page.waitForTimeout(1200);
        await pick('Boss Rush'); await land(() => multiplayer.panelOpen && !document.getElementById('lobbyLeader').hidden, 'Boss Rush'); await P.page.waitForTimeout(1200);
        await P.page.keyboard.press('Escape'); await land(() => !multiplayer.panelOpen && Game.screen === 'main', 'Leave'); await P.page.waitForTimeout(1200);
      }
      const menuRec = await P.page.evaluate(() => __bench.stop());
      if (flag('spikes')) menuRec.spikes = spikesOf((await P.cdp.send('Profiler.stop')).profile, menuStart, menuRec, +opt('spike-ms', STUTTER), 8);   // --spike-ms 20: the menus' near-misses too
      if (want('menus')) keepT('menus', menuRec);
      // Chosen, through the loading screen, to control: ms.
      const enter = (start, ok) => P.page.evaluate(async ({ start, ok }) => {
        const t0 = performance.now();
        (0, eval)(start);
        const done = (0, eval)('() => ' + ok);
        // (pass 451) each frame's length from the choice to control, so a stall under the loading screen shows
        const lf = window.__loadFrames = []; let prev = t0;
        await new Promise((r, no) => { const f = now => { lf.push(Math.round(now - prev)); prev = now; done() ? r() : performance.now() - t0 > 120000 ? no(new Error('never playable')) : requestAnimationFrame(f); }; requestAnimationFrame(f); });
        return Math.round(performance.now() - t0);
      }, { start, ok });
      // Walked forward and fighting for `seconds`, the camera swept, the player unhurt; locked on the nearest boss if any.
      // --still S (pass 451): the first S s of the stretch stand still, the world waiting for the player as it does after a
      // load, before the walk: a stall at the screen's lift and one at the world's first steps fall apart.
      const still = +opt('still', '0');
      const play = (seconds, at = null) => P.page.evaluate(async ({ seconds, at, still }) => {
        let seed = 777; Math.random = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
        if (at) { const p = Game.player; p.x = p.px = at[0]; p.z = p.pz = at[1]; p.y = p.py = world.floorY(at[0], at[1], at[2]); p.vx = p.vz = p.vy = 0; p.grounded = true; p.peak = p.y; }
        input.suspended = false; gamepad.neutralRequired = false;
        const T = window.__benchTweak; if (T && T.js) (0, eval)(T.js);
        __bench.start();
        if (still > 0) await new Promise(r => { const s0 = performance.now(); const f = now => now - s0 > still * 1000 ? r() : requestAnimationFrame(f); requestAnimationFrame(f); });
        Game.worldWaiting = false;
        const t0 = performance.now();
        let lastLight = 0, lastHeavy = 0, last = t0;
        // What each frame drew (every render of the frame, the composer's passes too), the boss's state, and the frame's
        // time: where a GPU-bound stretch comes from (the main thread idle, the frame long).
        const info = __arena.renderer.info, trace = [];
        info.autoReset = false; info.reset();
        await new Promise(r => { const f = now => {
          const t = (performance.now() - t0) / 1000; if (t > seconds) { r(); return; }
          if (Game.player.alive()) Game.player.hp = Game.player.maxHp = 1e9;
          if (T && T.each) T.each(t);
          const boss = Game.enemies.find(e => e.isBoss && e.isBoss() && e.alive && e.alive());
          trace.push([Math.round(now - t0), Math.round(now - last), info.render.calls, Math.round(info.render.triangles / 1000), boss ? String(boss.state || '') : '', Game.enemies.filter(e => e.alive && e.alive()).length,
            Game.enemies.filter(e => e.rig && e.rig.root.visible).length, Game.enemies.filter(e => e.asleep).length]);   // (pass 451) foes drawn, asleep
          last = now; info.reset();
          if (boss && Game.lock !== boss && Game.setLock) Game.setLock(boss);
          input.down('KeyW');
          if (t - lastLight > 0.45) { lastLight = t; input.down('KeyJ'); setTimeout(() => input.up('KeyJ'), 60); }
          if (t - lastHeavy > 2.1) { lastHeavy = t; input.down('KeyK'); setTimeout(() => input.up('KeyK'), 300); }
          if (!boss) Game.mouseLook(Math.sin(t * 0.9) * 6, 0);
          requestAnimationFrame(f); }; requestAnimationFrame(f); });
        input.up('KeyW');
        info.autoReset = true;
        const rec = __bench.stop(); rec.trace = trace; return rec;
      }, { seconds, at, still });
      // --spikes: what ran in each frame over 25 ms (spikesOf), from a CPU profile of the stretch.
      const prof = async (fn, name) => {
        if (flag('gputrace') && name) return gpuTraced(browser, P.page, fn, path.join(outDir, `${label}-${name}-gpu`));
        if (!flag('spikes')) return fn();
        await P.cdp.send('Profiler.enable'); await P.cdp.send('Profiler.setSamplingInterval', { interval: 500 }); await P.cdp.send('Profiler.start');
        const pageStart = await P.page.evaluate(() => performance.now());
        const rec = await fn();
        rec.spikes = spikesOf((await P.cdp.send('Profiler.stop')).profile, pageStart, rec, STUTTER, 8);
        return rec;
      };
      const story = async id => {
        await toTitle(P.page);
        // --loadprof (pass 451): a CPU profile of the load, its heaviest functions kept (TOUR.loadProf)
        if (flag('loadprof')) { await P.cdp.send('Profiler.enable'); await P.cdp.send('Profiler.setSamplingInterval', { interval: 500 }); await P.cdp.send('Profiler.start'); }
        TOUR.loads[id] = await enter(`storyRun.draft('${id}')`, `Game.mode === 'play' && Game.loading <= 0 && Game.level && Game.level.id === '${id}'`);
        if (flag('loadprof')) { TOUR.loadProf = TOUR.loadProf || {}; TOUR.loadProf[id] = topFunctions((await P.cdp.send('Profiler.stop')).profile, 40); }
        TOUR.loadFrames = TOUR.loadFrames || {}; TOUR.loadFrames[id] = await P.page.evaluate(() => window.__loadFrames.slice(-16));
        console.log(`tour load ${id}: ${TOUR.loads[id]} ms, its last frames ${TOUR.loadFrames[id].join(' ')}`);
        if (flag('gpuparts')) { await play(+opt('gpuparts', '14')); TOUR.gpuparts = TOUR.gpuparts || {}; TOUR.gpuparts[id] = await P.page.evaluate(gpuParts); save(); console.log(`gpuparts ${id}: ` + JSON.stringify(TOUR.gpuparts[id])); return; }
        keepT(id, await prof(() => play(30), id));
      };
      if (want('gull-rock')) await story('gull-rock');
      if (want('corvel') || want('corvel-captain')) await story('corvel');
      // Corvel's Captain: Brann on his ship's deck, from the pier's end before the gangway (x 94-100; tools/corvel-play.cjs
      // GANGWAY), walked onto it: his entrance and his fight.
      if (want('corvel-captain')) keepT('corvel-captain', await prof(() => play(30, [103, -44, 3]), 'corvel-captain'));
      await P.page.evaluate(() => { try { storyRun.quit(); } catch (e) { Game.showMenu('main'); } });
      // (pass 451) Every other island the Story reaches, each from its start as Gull Rock and Corvel are (PLAN P1 "the
      // whole game"): the Story's own levels past Corvel, read from the page so a new island joins the tour by itself.
      const islands = await P.page.evaluate(() => ALL_LEVELS.filter(l => l.story && !l.course && l.id !== 'corvel' && !/^(test-|story-greybox|style-)/.test(l.id)).map(l => l.id));
      for (const id of islands) {
        if (!want(id) && !(screens && screens.has('islands'))) continue;
        await story(id);
        await P.page.evaluate(() => { try { storyRun.quit(); } catch (e) { Game.showMenu('main'); } });
      }
      // Boss Rush alone: the lobby, Start, the run to control, then its first fight.
      await toTitle(P.page);
      const rushAt = !want('rush') ? null : await P.page.evaluate(async () => {
        const wait = (ok, s, what) => new Promise((r, no) => { const end = performance.now() + s * 1000; const f = () => ok() ? r() : performance.now() > end ? no(new Error('timed out: ' + what)) : setTimeout(f, 16); f(); });
        const i = Game.menuItems.findIndex(m => m.name === 'Boss Rush');
        input.suspended = false; gamepad.neutralRequired = false;
        Game.select(i, true); Game.confirm();
        await wait(() => multiplayer.connected && !document.getElementById('lobbyLeader').hidden, 60, 'lobby');
        await new Promise(r => setTimeout(r, 1000));
        const t0 = performance.now();
        document.getElementById('lobbyStart').click();
        await wait(() => multiplayer.info.ready && Game.mode === 'play' && Game.loading <= 0 && !multiplayer.runIntroActive && multiplayer.info.receivedFrames > 2, 90, 'run');
        return Math.round(performance.now() - t0);
      }).catch(e => ({ error: String(e).slice(0, 200) }));
      if (rushAt === null) { /* not in --screens */ }
      else if (typeof rushAt === 'number') { TOUR.loads.rush = rushAt; console.log(`tour load rush: ${rushAt} ms`); keepT('rush', await prof(() => play(40), 'rush')); }
      else TOUR.rushError = rushAt.error;
      await P.page.evaluate(() => { try { multiplayer.leave && multiplayer.leave(); } catch (e) { /* none */ } });
      const sc = Object.values(TOUR.screens);
      TOUR.whole = { over25: sc.reduce((a, s) => a + (s.over25 || 0), 0), worst: Math.max(...sc.map(s => s.max || 0)), low1: Math.min(...sc.map(s => s.low1 || 0)) };
      console.log(`tour: ${TOUR.whole.over25} frames over ${STUTTER} ms, worst ${TOUR.whole.worst} ms, lowest 1% low ${TOUR.whole.low1}`);
      result.errors.push(...P.errors);
      await P.context.close();
      } catch (e) { TOUR.error = String(e.message || e).slice(0, 300); console.error('tour stopped: ' + TOUR.error); }
      finally { own.app.server.close(); }
      save();
    }
    // ---- shots ----
    if (only.has('shots')) {
      fs.mkdirSync(shotDir, { recursive: true });
      const P = await newPage(browser);
      await measureLoad(P.page, P.cdp, url);
      await toTitle(P.page);
      const scenes = [['level', 'corvel', 30], ['level', 'gull-rock', 30], ['level', 'test-town', 30], ['fight', 'kingsBlade', 90], ['showcase', null, 620], ['showcase', null, 1500]];
      for (const [kind, id, steps] of scenes) {
        await P.page.evaluate(async ({ kind, id, steps }) => {
          if (typeof showcase !== 'undefined') showcase.stop();
          // Two seeded streams: three.js draws on Math.random for every object's uuid, so with one stream a build that
          // makes one object more or fewer (a reused material) would shift every draw the fight makes after it.
          const lcg = s => () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
          const game = lcg(12345), ids = lcg(777), probe = {}, limit = Error.stackTraceLimit;
          Math.random = () => {
            Error.stackTraceLimit = 2; Error.captureStackTrace(probe); Error.stackTraceLimit = limit;
            return probe.stack.includes('generateUUID') ? ids() : game();
          };
          // The wall clock too: sway, banners and shader time read performance.now(), so a shot would otherwise depend on
          // how long this build took to get here. A fake clock starts at the same time and moves one step per update.
          const realNow = performance.now; let now = 1e6; performance.now = () => now;
          const tick = () => { now += CONFIG.step * 1000; };
          Game.manualClock = true;
          try {
            if (kind === 'showcase') {
              Game.showMenu('main');
              showcase.play({ manual: true, skippable: true });
              for (let i = 0; i < steps; i++) { showcase.frame(CONFIG.step, { render: i === steps - 1 }); tick(); }
            } else {
              if (kind === 'fight') Game.startFight(id); else Game.startLevel(id);
              Game.loading = 0; document.getElementById('loading').classList.remove('show');
              for (let i = 0; i < steps; i++) { Game.update(CONFIG.step); tick(); }
              Game.render(1, CONFIG.step);
            }
          } finally { performance.now = realNow; }
        }, { kind, id, steps });
        await P.page.evaluate(frames(3));
        await P.page.screenshot({ path: path.join(shotDir, `${kind}-${id || 'showcase'}-${steps}.png`) });
        await P.page.evaluate(() => { if (typeof showcase !== 'undefined') showcase.stop(); Game.manualClock = false; });
      }
      result.errors.push(...P.errors);
      await P.context.close();
      result.visual = await visualCheck(browser, quality);
    }
  } finally {
    save();
    await browser.close();
    app.server.close(); if (app.close) app.close();
  }
  console.log(JSON.stringify(summary(result), null, 1));
  if (result.visual && !result.visual.pass) {
    console.error('VISUAL CHECK FAILED: this build draws differently from the baseline; its numbers do not count.');
    for (const v of result.visual.shots.filter(v => !v.pass)) console.error('  ' + v.shot + ': ' + v.why);
    process.exitCode = 4;
  }
  if (result.tour) {   // PLAN P1's verdict (docs/speed.md); --gate makes a miss fail the run (exit 5)
    const miss = p1Misses(result.tour);
    console.log(miss.length ? 'P1 not met:\n  ' + miss.join('\n  ') : 'P1 met: every load under 3 s, no stutter past the machine floor, 1% lows held');
    if (miss.length && flag('gate')) process.exitCode = 5;
  }
  if (/swiftshader|llvmpipe/i.test(result.gpu || '') && !software) { console.error('WARNING: software rendering: ' + result.gpu); process.exitCode = 3; }
}

// PLAN P1 against the tour: every load under 3 s; per screen, frames over 25 ms no more often than the blank WebGL page
// drops them on the same machine in the same run (its floor, docs/speed.md; one frame of slack for chance), and a 1% low
// of 57 or the floor's, if lower.
function p1Misses(T) {
  const miss = [];
  const perMin = s => s.over25 / (s.seconds / 60);
  for (const [k, v] of Object.entries(T.loads)) { const ms = typeof v === 'number' ? v : v && v.firstFrameMs; if (ms == null || ms > 3000) miss.push(`load ${k}: ${ms} ms (over 3000)`); }
  for (const [k, s] of Object.entries(T.screens)) {
    if (k.startsWith('blank-webgl') || !s.frames) continue;
    // The menus draw every other frame: their floor is the blank page drawing at that rate (when measured).
    const floor = (k.startsWith('menus') && T.screens['blank-webgl-half']) || T.screens['blank-webgl'];
    const room = floor ? perMin(floor) : 0, low = Math.min(57, floor ? floor.low1 : 57), chance = Math.ceil(room * s.seconds / 60) + 1;
    // (pass 451) The 1% low leaves out the frames over 25 ms the line below lets pass as the machine's: one such frame
    // alone set a 30 s stretch's 1% low under 57 while the blank page in the same run happened to drop none.
    const n = Math.max(1, Math.round(s.frames * 0.01)), drop = Math.min(s.over25, chance), sl = (s.slowest || []).map(q => q[1]);
    const low1 = drop && sl.length >= drop + n ? Math.round(10000 / (sl.slice(drop, drop + n).reduce((a, b) => a + b, 0) / n)) / 10 : s.low1;
    if (s.over25 > chance) miss.push(`${k}: ${s.over25} frames over 25 ms (${perMin(s).toFixed(1)}/min, floor ${room.toFixed(1)}/min), worst ${s.max} ms`);
    if (low1 < low) miss.push(`${k}: 1% low ${low1}${low1 !== s.low1 ? ` (${s.low1} with its chance frames)` : ''} (target ${low})`);
  }
  if (T.error) miss.push('tour stopped: ' + T.error);
  return miss;
}

// ---- the visual check ------------------------------------------------------------------------------------------------
// Each shot (the same scenes, hand-stepped game and wall clocks, seeded random) is compared with the baseline's, both
// scaled to 960x540 in the browser: the mean difference per channel over the whole frame, and the worst 32x32 block's.
// The block catches a fault in one place (a body not drawn moves a block 30+ of 255, while the frame's mean barely
// moves); the mean catches one spread thin over everything. Calibration in docs/perf/README.md. A side-by-side with a
// difference heat map (red: the blocks over the limit) is written next to the shots for each one, to look at.
const VISUAL = { w: 960, h: 540, block: 32, maxBlock: 15, maxMean: 4 };
async function visualCheck(browser, q) {
  const base = path.join(baselineDir, q), shots = fs.readdirSync(shotDir).filter(f => f.endsWith('.png'));
  const page = await (await browser.newContext()).newPage();
  const out = { baseline: path.relative(root, base), pass: true, shots: [] };
  try {
    if (saveBaseline) fs.mkdirSync(base, { recursive: true });
    for (const f of shots) {
      const name = f.replace(/.png$/, '.jpg'), mine = fs.readFileSync(path.join(shotDir, f)).toString('base64');
      const theirs = fs.existsSync(path.join(base, name)) ? fs.readFileSync(path.join(base, name)).toString('base64') : null;
      const r = await page.evaluate(async ({ mine, theirs, V }) => {
        const load = async b64 => createImageBitmap(await (await fetch('data:image/' + (b64.startsWith('iVBOR') ? 'png' : 'jpeg') + ';base64,' + b64)).blob());
        const draw = bmp => { const c = new OffscreenCanvas(V.w, V.h), g = c.getContext('2d'); g.drawImage(bmp, 0, 0, V.w, V.h); return { c, d: g.getImageData(0, 0, V.w, V.h).data }; };
        const toB64 = async c => { const b = await c.convertToBlob({ type: 'image/jpeg', quality: 0.85 }); const a = new Uint8Array(await b.arrayBuffer()); let s = ''; for (let i = 0; i < a.length; i += 0x8000) s += String.fromCharCode(...a.subarray(i, i + 0x8000)); return btoa(s); };
        const A = draw(await load(mine));
        if (!theirs) return { scaled: await toB64(A.c) };
        const B = draw(await load(theirs));
        const side = new OffscreenCanvas(V.w * 3, V.h), g = side.getContext('2d'), heat = g.createImageData(V.w, V.h);
        const bw = Math.floor(V.w / V.block), bh = Math.floor(V.h / V.block), blocks = new Float64Array(bw * bh);
        let sum = 0;
        for (let i = 0, p = 0; i < A.d.length; i += 4, p++) {
          const d = (Math.abs(A.d[i] - B.d[i]) + Math.abs(A.d[i + 1] - B.d[i + 1]) + Math.abs(A.d[i + 2] - B.d[i + 2])) / 3;
          sum += d;
          const bx = Math.floor((p % V.w) / V.block), by = Math.floor(p / V.w / V.block);
          if (bx < bw && by < bh) blocks[by * bw + bx] += d;
          heat.data[i] = heat.data[i + 1] = Math.min(255, d * 3); heat.data[i + 2] = 0; heat.data[i + 3] = 255;
        }
        let worst = 0, over = 0;
        for (let k = 0; k < blocks.length; k++) {
          const m = blocks[k] / (V.block * V.block); worst = Math.max(worst, m);
          if (m <= V.maxBlock) continue;
          over++;
          const x0 = (k % bw) * V.block, y0 = Math.floor(k / bw) * V.block;
          for (let y = y0; y < y0 + V.block; y++) for (let x = x0; x < x0 + V.block; x++) { const i = (y * V.w + x) * 4; heat.data[i] = 255; heat.data[i + 1] >>= 2; }
        }
        g.drawImage(B.c, 0, 0); g.drawImage(A.c, V.w, 0); g.putImageData(heat, V.w * 2, 0);
        return { mean: sum / (A.d.length / 4), worst, over, scaled: await toB64(A.c), side: await toB64(side) };
      }, { mine, theirs, V: VISUAL });
      if (saveBaseline) fs.writeFileSync(path.join(base, name), Buffer.from(r.scaled, 'base64'));
      if (r.side) fs.writeFileSync(path.join(shotDir, 'compare-' + name), Buffer.from(r.side, 'base64'));
      const v = { shot: name, mean: r.mean === undefined ? null : +r.mean.toFixed(2), worst: r.worst === undefined ? null : +r.worst.toFixed(1), over: r.over };
      v.pass = saveBaseline || (r.mean !== undefined && r.mean <= VISUAL.maxMean && r.worst <= VISUAL.maxBlock);
      if (!v.pass) v.why = r.mean === undefined ? 'no baseline shot (' + path.relative(root, path.join(base, name)) + ')'
        : `mean difference ${v.mean} (max ${VISUAL.maxMean}), worst block ${v.worst} (max ${VISUAL.maxBlock}, ${v.over} over): see compare-${name}`;
      out.shots.push(v); if (!v.pass) out.pass = false;
    }
  } finally { await page.context().close(); }
  return out;
}

// ---- the Open World (--only ow) -----------------------------------------------------------------------------------------
// Frame stats from a list of frame times (ms): the average rate, the 1% low (the slowest 1% of frames' average rate), the
// slowest frame and the hitches over 33 ms per minute.
function owStats(ms) {
  const s = [...ms].sort((a, b) => b - a), sum = ms.reduce((a, x) => a + x, 0), n1 = Math.max(1, Math.floor(ms.length / 100));
  const slow = s.slice(0, n1).reduce((a, x) => a + x, 0) / n1;
  return { frames: ms.length, avgFps: +(1000 / (sum / ms.length)).toFixed(1), low1: +(1000 / slow).toFixed(1), max: +s[0].toFixed(1),
    p99: +s[Math.floor(ms.length / 100)].toFixed(1), hitch33PerMin: +(ms.filter(x => x > 33).length / (sum / 60000)).toFixed(1) };
}
async function openWorld(browser, url, result) {
  const out = { loads: [], islandBuildMs: {}, floor: null, sailing: null, fight: null, pass: null };
  // The machine's floor in the same run (docs/speed.md): a page that only clears a full-screen WebGL canvas, 30 s. The
  // laptop's blank page alone has a 1% low of 43-53, so P1's target is 57 or the floor's, if lower, as for the tour.
  {
    const B = await newPage(browser);
    await B.page.goto(url.replace(/open-world\.html.*/, 'healthz')).catch(() => {});
    const dt = await B.page.evaluate(async () => {
      document.body.innerHTML = ''; document.body.style.margin = '0';
      const c = document.createElement('canvas'); c.width = innerWidth; c.height = innerHeight; c.style.display = 'block'; document.body.appendChild(c);
      const gl = c.getContext('webgl2'); const dt = []; let last = 0; const t0 = performance.now();
      await new Promise(r => { const f = now => { if (last) dt.push(now - last); last = now; gl.clearColor(0.1, 0.1, 0.12, 1); gl.clear(gl.COLOR_BUFFER_BIT); if (now - t0 > 30000) r(); else requestAnimationFrame(f); }; requestAnimationFrame(f); });
      return dt;
    });
    out.floor = owStats(dt);
    await B.context.close();
  }
  for (let i = 0; i < 3; i++) {
    const P = await newPage(browser);
    await P.page.goto(url, { waitUntil: 'commit' });
    await P.page.waitForFunction(() => window.__ow && window.__ow.ready, null, { timeout: 60000, polling: 50 });
    out.loads.push(await P.page.evaluate(() => window.__ow.readyAt));
    if (i < 2) { result.errors.push(...P.errors); await P.context.close(); continue; }
    const page = P.page;
    const record = async (secs, setup) => {
      await page.evaluate(() => window.__ow.resetFrames());
      if (setup) await setup();
      await page.waitForTimeout(secs * 1000);
      const st = owStats(await page.evaluate(() => window.__ow.frames.slice()));
      // the long frames, with what the page did around them (js and render ms of the frame before, an island building)
      st.long = await page.evaluate(() => window.__ow.long.slice(0, 20));
      return st;
    };
    // sailing: board at the start and hold forward (the camera faces the ship, the bow toward the islands)
    await page.waitForTimeout(1500);
    await page.keyboard.press('KeyT');
    await page.waitForTimeout(500);
    await page.keyboard.down('KeyW');
    out.sailing = await record(30);
    await page.keyboard.up('KeyW');
    // the biggest fight: the fort, its captain and garrison, and a crowd on top, the test bot playing
    await page.evaluate(() => { window.__ow.teleport('grimhold', 'fort'); });
    await page.waitForTimeout(1500);
    out.fight = await record(30, () => page.evaluate(() => { window.__ow.crowd(24); window.__ow.bot(true); }));
    out.fight.foes = await page.evaluate(() => window.__ow.foes);
    out.islandBuildMs = await page.evaluate(() => window.__ow.islandLoadMs);
    out.longestSlice = +(await page.evaluate(() => window.__ow.longestSlice)).toFixed(1);
    result.errors.push(...P.errors);
    await P.context.close();
  }
  const slowestLoad = Math.max(...out.loads, ...Object.values(out.islandBuildMs));
  const low = Math.min(57, out.floor.low1);
  out.pass = { lowTarget: low, loadsUnder3s: slowestLoad < 3000, sailing60: out.sailing.avgFps >= 59 && out.sailing.low1 >= low, fight60: out.fight.avgFps >= 59 && out.fight.low1 >= low };
  console.log(`ow: floor (blank WebGL page) 1% low ${out.floor.low1}, target ${low}; loads ${out.loads.join(', ')} ms; islands ${JSON.stringify(out.islandBuildMs)}; sailing ${out.sailing.avgFps} fps (1% ${out.sailing.low1}); fight ${out.fight.avgFps} fps (1% ${out.fight.low1}, ${out.fight.foes} foes)`);
  return out;
}

// The headline numbers, the ones the table in docs/perf/results.md keeps.
function summary(r) {
  const med = list => { if (!list || !list.length) return null; const out = {}; for (const k of Object.keys(list[0])) { const v = list.map(x => x[k]).filter(x => typeof x === 'number').sort((a, b) => a - b); out[k] = v.length ? v[Math.floor(v.length / 2)] : null; } return out; };
  const L = { cold: med(r.load.cold), coldThrottled: med(r.load.coldThrottled), warm: med(r.load.warm) };
  const pick = s => s && { avgFps: s.avgFps, low1: s.low1, low01: s.low01, hitch33PerMin: s.hitch33PerMin, hitch50PerMin: s.hitch50PerMin, max: s.max, cause: s.hitchCause, gc: s.gc };
  return {
    label: r.label, gpu: r.gpu, loadavg: r.loadavg,
    load: Object.fromEntries(Object.entries(L).filter(([, v]) => v).map(([k, v]) => [k, { ready: v.readyMs, firstFrame: v.firstFrameMs, three: v.threeMs, kb: v.kb, requests: v.requests, longestTask: v.longestTask }])),
    transitions: Object.fromEntries(Object.entries(r.transitions).map(([k, v]) => [k, v.after ? { build: v.buildMs, playable: v.playableMs, programs: v.programs, after: pick(v.after) } : v])),
    play: Object.fromEntries(Object.entries(r.play).map(([k, v]) => [k, pick(v)])),
    gauntlet: r.gauntlet && Object.fromEntries(Object.entries(r.gauntlet).map(([k, v]) => [k, v && v.frames ? { ...pick(v), frames: v.frames, p99: v.p99, over33: v.over33, over17: v.over17 } : v])),
    ow: r.ow && { floor: r.ow.floor, loads: r.ow.loads, islands: r.ow.islandBuildMs, longestSlice: r.ow.longestSlice, sailing: r.ow.sailing, fight: r.ow.fight, pass: r.ow.pass },
    display: r.display,
    visual: r.visual && { pass: r.visual.pass, shots: r.visual.shots.map(v => v.shot + ' ' + v.mean + '/' + v.worst + (v.pass ? '' : ' FAIL')) },
    errors: r.errors.length ? r.errors.slice(0, 5) : undefined,
  };
}

main().catch(e => { console.error(e); process.exitCode = 1; });
