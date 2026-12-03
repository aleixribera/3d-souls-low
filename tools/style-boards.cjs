'use strict';
// Style boards for the pirate world (VISION.md "The world"): five directions for the look of the whole game, each drawn
// by the game itself in a harbour block-out (js/levels/style-harbour.js + tools/style-boards/harbour-dress.js), on the
// Normal preset at 100% render scale, in one headless Edge. Nothing here ships to players: the page's copies of
// js/data/styles.js, js/style-lab.js, js/levels/style-harbour.js and combat-arena-3d.html are patched on the way in.
//   node tools/browser-lock.cjs run style-boards -- node tools/style-boards.cjs <part> [ids]
//     part: frames (the game frames), ui (the presentation screens over them), cost (each direction's frame time),
//           boards (the boards and the comparison sheet, from what the others saved), all (in that order)
//     ids:  boardc,tradewind,sakuga,inktone,pop (default all)
// Out: docs/style/pirate/<id>/*.jpg (frames and screens), docs/style/cost/<host>.json, docs/style/board-<n>-<id>.jpg,
// docs/style/compare.jpg. The directions are tools/style-boards/directions.cjs; their screens tools/style-boards/ui.cjs.
require('../tests/low-priority.cjs');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('../tests/browser.cjs');
const { createServer } = require('../server/index.cjs');
const { DIRECTIONS } = require('./style-boards/directions.cjs');
const { patchStyleLab } = require('./style-boards/style-lab-patch.cjs');
const { UI } = require('./style-boards/ui.cjs');

const root = path.resolve(__dirname, '..'), docs = path.join(root, 'docs', 'style'), out = path.join(docs, 'pirate');
const part = process.argv[2] || 'all';
const pick = process.argv[3] ? process.argv[3].split(',') : DIRECTIONS.map(D => D.id);
const LIST = DIRECTIONS.filter(D => pick.includes(D.id));
const W = 1280, H = 720;
const SHOTS = ['wide', 'close', 'hit', 'title', 'hud', 'intro'];
const dirOf = D => path.join(out, D.id);
const save = (file, dataUrl) => fs.writeFileSync(file, Buffer.from(dataUrl.split(',')[1], 'base64'));

// The page's copies: the direction as one more style (cel's fields under its own), its sky, light and colours on the
// harbour, and the harbour in the page's file list (after the crew's yard).
const stylePatch = D => `\n;(() => { const { default: _, ...cel } = STYLE_DEFS.find(s => s.id === 'cel'); const S = ${JSON.stringify(D.style)};
  const post = { ...cel.post, ...S.post, ink: { ...cel.post.ink, ...(S.post.ink || {}) } }; if (post.tint === null) delete post.tint;
  STYLE_DEFS.push({ ...cel, ...S, id: ${JSON.stringify(D.id)}, name: ${JSON.stringify(D.name)}, post }); })();\n`;
const levelPatch = D => `\n;(() => { Object.assign(STYLE_HARBOUR.atmosphere, ${JSON.stringify(D.atmosphere)});
  Object.assign(STYLE_HARBOUR.townLook, ${JSON.stringify(D.townLook)});
  for (const R of STYLE_HARBOUR.rooms) Object.assign(R, (${JSON.stringify(D.rooms)})[R.id] || {}); })();\n`;
const ANCHOR = `'levels/crew-yard.js',`;

async function openDirection(browser, base, D, { width = W, height = H, style = D.id } = {}) {
  const context = await browser.newContext({ viewport: { width, height } });
  const patch = (re, fn) => context.route(re, async r => { const res = await r.fetch(); r.fulfill({ response: res, body: fn(await res.text()) }); });
  await patch(/\/js\/data\/styles\.js/, s => s + stylePatch(D));
  await patch(/\/js\/style-lab\.js/, s => patchStyleLab(s));
  await patch(/\/js\/levels\/style-harbour\.js/, s => s + levelPatch(D));
  await patch(/\/combat-arena-3d\.html/, s => { if (!s.includes(ANCHOR)) throw new Error('style-boards: the page lost ' + ANCHOR); return s.replace(ANCHOR, `${ANCHOR} 'levels/style-harbour.js',`); });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(e.message.slice(0, 300)));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text().slice(0, 300)); });
  await page.addInitScript(() => {
    localStorage.setItem('combat-arena-3d.settings', JSON.stringify({ graphics: 'normal', volume: 0, lessons: false, renderScale: 1 }));
    addEventListener('DOMContentLoaded', () => { const st = document.createElement('style'); st.textContent = '#controlsTips,#fpsCounter{display:none!important}'; document.head.appendChild(st); });
  });
  await page.goto(`${base}?style=${style}#dev`, { timeout: 180000 });
  await page.waitForFunction(() => window.__arenaReady && window.__arena.tests, null, { timeout: 180000 });
  const drew = await page.evaluate(() => ({ style: styleLab.style, quality: visuals.quality().label, scale: visuals.quality().renderScale ?? null }));
  if (drew.style !== style || drew.quality !== 'Normal') throw new Error(`${D.id}: the page drew ${JSON.stringify(drew)} ${errors.join(' | ')}`);
  for (const f of ['harbour-dress.js', 'shots.js']) await page.addScriptTag({ content: fs.readFileSync(path.join(__dirname, 'style-boards', f), 'utf8') });
  await page.evaluate(D => {
    harbour.use(D);
    Object.assign(visuals.passes.bloom, { threshold: 2.2, ...D.bloom });   // by day only flames and sparks bloom (at 1.0 every sunlit wall did)
    Game.startLevel('style-harbour'); window.__arena.tests.sim.begin(); Game.loading = 0;
  }, D);
  await page.waitForFunction(() => Game.player && !Game.pendingLoad && Game.level?.id === 'style-harbour', null, { timeout: 120000 });
  await page.evaluate(() => { Game.loading = 0; boardShots.setup(); });
  return { context, page, errors };
}

async function frames(browser, base) {
  for (const D of LIST) {
    const { context, page, errors } = await openDirection(browser, base, D);
    fs.mkdirSync(dirOf(D), { recursive: true });
    for (const s of SHOTS) {
      const r = await page.evaluate(([s, D]) => boardShots.shots[s](D), [s, D]);
      if (s === 'hit') {
        if (!r.struck) console.log(`${D.id}: the blow did not land`);
        save(path.join(dirOf(D), 'hit.jpg'), r.frame);
        if (r.impact) save(path.join(dirOf(D), 'impact.jpg'), r.impact);
      } else save(path.join(dirOf(D), `${s}.jpg`), r);
    }
    console.log(`${D.id}: frames`);
    await context.close();
    if (errors.length) throw new Error(`${D.id}: ${[...new Set(errors)].slice(0, 6).join('\n  ')}`);
  }
}

const dataUrl = file => `data:image/jpeg;base64,${fs.readFileSync(file).toString('base64')}`;
const frameUrls = D => Object.fromEntries(fs.readdirSync(dirOf(D)).filter(f => f.endsWith('.jpg')).map(f => [f.slice(0, -4), dataUrl(path.join(dirOf(D), f))]));

// The presentation screens: each direction's HTML (tools/style-boards/ui.cjs) over its own frames.
async function ui(browser) {
  const page = await browser.newPage({ viewport: { width: W, height: H } });
  for (const D of LIST) {
    const f = frameUrls(D);
    for (const s of ['title', 'hud', 'intro']) {
      await page.setContent(UI[D.id][s](f)); await page.evaluate(() => document.fonts.ready);
      await page.screenshot({ path: path.join(dirOf(D), `ui-${s}.jpg`), type: 'jpeg', quality: 90 });
    }
    console.log(`${D.id}: screens`);
  }
  await page.close();
}

// What each direction costs a frame on Normal at 1920x1080 and 100% render scale, in the wide shot (the busiest: the
// whole crew, the ship, the town, the sea), against no style (classic) and today's style (cel) in the same scene.
// Unthrottled (no vsync): frameMs is rAF to rAF; gpuMs the GPU's own time for the frame where the browser can time it.
// Run it where the numbers mean something: on the Fedora laptop's integrated GPU (remote-test), or here for a check.
const measure = (page, ms) => page.evaluate(ms => new Promise(done => {
  const gl = renderer.getContext(), ext = gl.getExtension('EXT_disjoint_timer_query_webgl2');
  const info = gl.getExtension('WEBGL_debug_renderer_info'), gpuName = info ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER);
  const comp = visuals.composer, render = comp.render, open = [], gpu = [];
  if (ext) comp.render = function (...a) { const q = gl.createQuery(); gl.beginQuery(ext.TIME_ELAPSED_EXT, q); try { return render.apply(this, a); } finally { gl.endQuery(ext.TIME_ELAPSED_EXT); open.push(q); } };
  const poll = () => { while (open.length && gl.getQueryParameter(open[0], gl.QUERY_RESULT_AVAILABLE)) {
    const q = open.shift(); if (!gl.getParameter(ext.GPU_DISJOINT_EXT)) gpu.push(gl.getQueryParameter(q, gl.QUERY_RESULT) / 1e6); gl.deleteQuery(q); } };
  const dts = []; let last = performance.now(); const end = last + ms;
  const mean = a => +(a.reduce((s, x) => s + x, 0) / Math.max(1, a.length)).toFixed(2), pct = (a, p) => +a[Math.min(a.length - 1, Math.floor(a.length * p))].toFixed(2);
  const tick = now => {
    dts.push(now - last); last = now; Game.render(1, CONFIG.step);
    if (ext) poll();
    if (now < end) { requestAnimationFrame(tick); return; }
    comp.render = render; dts.shift(); dts.sort((a, b) => a - b); gpu.sort((a, b) => a - b);
    done({ frameMs: mean(dts), frameP95: pct(dts, 0.95), fps: +(1000 / mean(dts)).toFixed(1), gpuMs: gpu.length ? mean(gpu) : null, frames: dts.length, gpuName,
           size: `${renderer.domElement.width}x${renderer.domElement.height}` });
  };
  requestAnimationFrame(tick);
}), ms);
async function cost(base) {
  const browser = await chromium.launch({ channel: 'msedge', headless: true, args: ['--disable-gpu-vsync', '--disable-frame-rate-limit'] });
  // Two passes, the second in reverse order (a GPU's clocks drift over a run), each at 1920x1080 and again at 3840x2160
  // (four times the pixels: fill-bound, as an integrated GPU is at 1080p, so each style's per-pixel cost shows).
  const C = DIRECTIONS[0], ids = [{ D: C, style: 'classic', id: 'classic' }, { D: C, style: 'cel', id: 'cel' }, ...LIST.map(D => ({ D, style: D.id, id: D.id }))];
  const rows = [], costDir = path.join(docs, 'cost'), MS = Number(process.env.COST_MS || 6000);
  const warm = page => page.evaluate(() => new Promise(done => { let n = 0; const t = () => { Game.render(1, CONFIG.step); if (++n < 90) requestAnimationFrame(t); else done(); }; requestAnimationFrame(t); }));
  try {
    for (const pass of [ids, [...ids].reverse()]) for (const r of pass) {
      const { context, page, errors } = await openDirection(browser, base, r.D, { width: 1920, height: 1080, style: r.style });
      await page.evaluate(D => boardShots.shots.wide(D), r.D);
      for (const [w, h] of [[1920, 1080], [3840, 2160]]) {
        await page.setViewportSize({ width: w, height: h }); await warm(page);
        const m = await measure(page, MS);
        rows.push({ id: r.id, ...m }); console.log(r.id, JSON.stringify(m));
      }
      await context.close();
      if (errors.length) throw new Error(`${r.id}: ${errors.slice(0, 4).join(' | ')}`);
    }
  } finally { await browser.close(); }
  fs.mkdirSync(costDir, { recursive: true });   // one file per machine: the laptop's comes back with remote-test --pull docs/style/cost
  fs.writeFileSync(path.join(costDir, `${require('node:os').hostname()}.json`), JSON.stringify({ when: new Date().toISOString(), platform: process.platform, rows }, null, 2) + '\n');
}

// The boards: a header (name in the direction's own display type, its line, what it learned from, palette, cost, the
// block-out note) over six frames; then the comparison sheet.
const FACE = { boardc: "600 58px 'Palatino Linotype',serif", tradewind: "900 56px 'Segoe UI Black',sans-serif",
  sakuga: "700 66px Bahnschrift,sans-serif;font-stretch:condensed;text-transform:uppercase", inktone: "400 64px Impact,sans-serif", pop: "400 62px Impact,sans-serif;text-transform:uppercase" };
const hex = c => '#' + c.toString(16).padStart(6, '0');
function costLine(D) {
  const dir = path.join(docs, 'cost'); if (!fs.existsSync(dir)) return 'not measured yet';
  const all = fs.readdirSync(dir).filter(f => f.endsWith('.json')).map(f => JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')))
    .sort((a, b) => (a.platform === 'linux' ? 0 : 1) - (b.platform === 'linux' ? 0 : 1));
  const parts = [];
  for (const m of all) {
    const at = (id, size) => { const rs = m.rows.filter(x => x.id === id && x.size === size); if (!rs.length) return null;
      const avg = k => rs.every(x => x[k] != null) ? +(rs.reduce((a, x) => a + x[k], 0) / rs.length).toFixed(2) : null;
      return { fps: avg('fps'), frameMs: avg('frameMs'), gpuMs: avg('gpuMs'), gpuName: rs[0].gpuName }; };
    const r = at(D.id, '1920x1080'), cel = at('cel', '1920x1080'), r4 = at(D.id, '3840x2160'), cel4 = at('cel', '3840x2160'); if (!r) continue;
    const gpu = /intel/i.test(r.gpuName) ? "the laptop's Intel UHD (integrated)" : /nvidia|rtx/i.test(r.gpuName) ? "this PC's RTX 5060" : r.gpuName.slice(0, 30);
    const pct = (a, b) => `${a >= b ? '+' : ''}${Math.round((a / b - 1) * 100)}%`;
    if (r.gpuMs && cel.gpuMs) parts.push(`${gpu}: ${r.gpuMs} ms GPU a frame at 1080p (today's look ${cel.gpuMs} ms, ${pct(r.gpuMs, cel.gpuMs)})` +
      (r4 && r4.gpuMs ? `; at 4K, fill-bound as an integrated GPU is at 1080p, ${r4.gpuMs} ms (${pct(r4.gpuMs, cel4.gpuMs)})` : ''));
    else parts.push(`${gpu}: ${r.fps} fps at 1080p (today's look ${cel.fps} fps)`);
  }
  return parts.length ? `on Normal, 100% render scale, in the wide shot. ${parts.join('. ')}.` : 'not measured yet';
}
async function boards(browser) {
  const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
  const cells = [['wide', "The fight at the game's own camera"], ['close', 'Shading and ink on bodies'], ['hit', 'A hit landing'],
                 ['ui-title', 'Title screen'], ['ui-hud', 'HUD in a fight'], ['ui-intro', "The Captain's villain intro"]];
  for (const D of LIST) {
    const f = frameUrls(D);
    await page.setContent(`<!doctype html><meta charset="utf-8"><style>*{box-sizing:border-box;margin:0}
      body{width:1920px;height:1080px;background:#131518;color:#ececec;font:400 20px 'Segoe UI',sans-serif;padding:30px 36px;overflow:hidden}
      header{display:grid;grid-template-columns:1fr auto;gap:30px;height:262px}
      h1{font:${FACE[D.id]};color:#fff;line-height:1.05;margin-bottom:12px${D.id === 'inktone' ? ';filter:url(#rough)' : ''}}
      .line{font-size:25px;color:#f0f0f0;max-width:1060px;line-height:1.3}.learn{margin-top:12px;font-size:20px;color:#b9bdc4;max-width:1060px;line-height:1.35}
      .learn b,.cost b{color:#e6e6e6;font-weight:600}.cost{margin-top:14px;font-size:17px;color:#b9bdc4;max-width:1100px;line-height:1.35}
      .pal{display:flex;gap:6px;align-self:start}.pal div{width:78px}.pal i{display:block;height:78px;border:1px solid #ffffff22}.pal span{display:block;font-size:13px;color:#aab;margin-top:5px;line-height:1.2}
      .note{align-self:end;font-size:16px;color:#9aa0a8;text-align:right;max-width:640px;justify-self:end;line-height:1.35}
      main{display:grid;grid-template-columns:repeat(3,608px);gap:14px 12px}figure{position:relative}figure img{display:block;width:608px;height:342px}
      figcaption{font-size:16px;color:#c4c8ce;margin-top:6px}figure img.inset{position:absolute;right:8px;top:8px;width:212px;height:119px;border:3px solid #fff}</style>
      <svg width="0" height="0" style="position:absolute"><filter id="rough"><feTurbulence type="fractalNoise" baseFrequency="0.035" numOctaves="2" seed="4"/><feDisplacementMap in="SourceGraphic" scale="5"/></filter></svg>
      <header><div><h1>${D.name}</h1><div class="line">${D.line}</div><div class="learn"><b>Learns from</b> ${D.learned}</div><div class="cost"><b>Cost</b> ${costLine(D)}</div></div>
        <div style="display:grid;gap:12px"><div class="pal">${D.palette.map(([c, n]) => `<div><i style="background:${hex(c)}"></i><span>${n}<br>${hex(c)}</span></div>`).join('')}</div>
        <div class="note">The set is a block-out: the sea, ship, pier and far islands are stand-ins; the town, the crew and the Captain are the game's.</div></div></header>
      <main>${cells.map(([k, cap]) => `<figure><img src="${f[k]}">${k === 'hit' && f.impact ? `<img class="inset" src="${f.impact}">` : ''}<figcaption>${cap}${k === 'hit' && f.impact ? ' (inset: its impact frame)' : ''}</figcaption></figure>`).join('')}</main>`);
    await page.evaluate(() => document.fonts.ready);
    await page.screenshot({ path: path.join(docs, `board-${D.n}-${D.id}.jpg`), type: 'jpeg', quality: 88 });
    console.log(`${D.id}: board`);
  }
  // The comparison sheet: every direction side by side, the same four moments.
  const rows = [['wide', 'The fight'], ['close', 'Bodies'], ['hit', 'A hit'], ['ui-title', 'Title screen'], ['ui-intro', 'Villain intro']];
  const ALL = DIRECTIONS.filter(D => fs.existsSync(path.join(dirOf(D), 'ui-intro.jpg'))), F = Object.fromEntries(ALL.map(D => [D.id, frameUrls(D)]));
  await page.setContent(`<!doctype html><meta charset="utf-8"><style>*{box-sizing:border-box;margin:0}
    body{width:1920px;height:1080px;background:#131518;color:#ececec;font:400 18px 'Segoe UI',sans-serif;padding:22px 24px;overflow:hidden}
    .g{display:grid;grid-template-columns:110px repeat(${ALL.length},322px);gap:9px 12px;align-items:center;justify-content:center}
    .n{align-self:end;line-height:1.05;color:#fff;padding-bottom:2px}.n small{display:block;font:400 14px 'Segoe UI',sans-serif;color:#aab;margin-top:4px;text-transform:none;filter:none}
    .r{font-size:16px;color:#aab}img{display:block;width:100%;aspect-ratio:16/9}</style>
    <div class="g"><div></div>${ALL.map(D => `<div class="n"><div style="font:${FACE[D.id].replace(/\d+px/, '34px')}">${D.name}</div><small>${D.learned.split(/[;(]/)[0].trim()}</small></div>`).join('')}
    ${rows.map(([k, label]) => `<div class="r">${label}</div>${ALL.map(D => `<img src="${F[D.id][k]}">`).join('')}`).join('')}</div>`);
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: path.join(docs, 'compare.jpg'), type: 'jpeg', quality: 88 });
  console.log('compare sheet');
  await page.close();
}

(async () => {
  const { acquire } = require('./browser-lock.cjs');
  const free = await acquire(`style-boards ${process.pid}`);
  const app = createServer({ dev: true }); await new Promise(r => app.server.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${app.server.address().port}/combat-arena-3d.html`;
  let browser = null;
  try {
    if (['frames', 'ui', 'boards', 'all'].includes(part)) browser = await chromium.launch({ channel: 'msedge', headless: true });
    if (part === 'frames' || part === 'all') await frames(browser, base);
    if (part === 'ui' || part === 'all') await ui(browser);
    if (part === 'cost') await cost(base);
    if (part === 'boards' || part === 'all') await boards(browser);
  } finally { if (browser) await browser.close(); app.server.close(); free(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
