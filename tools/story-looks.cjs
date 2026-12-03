'use strict';
// The new Story on paper (PLAN.md S1): the Pillager Captain's level in three looks, the same views each, and the
// storyboard's frames, from the game itself. One headless Edge on the Normal preset, the game never stepped while it
// shoots (nothing moves), taken through the shared browser lock:
//   node tools/story-looks.cjs [looks|board|all]   (it takes and frees the lock itself)
// The level is today's Burning Town (Aleix liked its look); the Captain's new level (S4) is built on it. The looks are
// drawn without touching the game's files: the page's copy of js/data/styles.js gets two more styles, and its copy of
// js/levels/burning-town.js another sky, light and palette (LOOKS below). Nothing here ships to players.
// Out: docs/story/looks/<look>-<view>.jpg, docs/story/looks.jpg (the three looks side by side, a row each),
// docs/story/board/<nn>-<shot>.jpg and docs/story/storyboard.jpg (frames, captions and the two screens S2 builds).
require('../tests/low-priority.cjs');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('../tests/browser.cjs');
const { createServer } = require('../server/index.cjs');

const root = path.resolve(__dirname, '..'), out = path.join(root, 'docs', 'story');
const part = process.argv[2] || 'all', W = 1280, H = 720;

// Each look: a style (js/data/styles.js's fields; `base` copies cel's) and the level's atmosphere and house colours.
const LOOKS = [
  { id: 'a', name: 'A. Ember dusk (today)', style: 'cel' },
  { id: 'b', name: 'B. Golden hour', style: 'golden',
    styleDef: { exposure: 1.5, sat: 1.5, tint: [0.86, 0.8, 0.95] },
    atmosphere: { background: 0x8a6a58, fog: 0xc89870, fogDensity: 0.005,
      moon: { color: 0xffc890, intensity: 2.8, position: [60, 26, 12] }, ambient: { color: 0x8a7468, intensity: 1.25 },
      hemi: { sky: 0xf4c09a, ground: 0x4a3024, intensity: 0.95 }, exposure: 1.18, rim: 0xffb070,
      grade: { shadowTint: [0.9, 0.88, 1.08], highlightTint: [1.08, 1.0, 0.88], saturation: 1.0 },
      sky: { zenith: 0x4a5a98, sun: 0xffb868, sunDir: [1, 0.22, 0.1] }, embers: 0.8, surface: { moss: 0.2, grime: 0.8 } },
    rooms: { floor: 0x6a6258, wall: 0x9a8a74, light: 0xffc890 } },
  { id: 'c', name: 'C. Bright and bold', style: 'bold',
    styleDef: { exposure: 1.45, sat: 1.65, tint: [0.78, 0.84, 1.08], ink: { width: 2.2, color: 0.02 },
                bands: { at: [0, 0.12, 0.42], level: [0.5, 0.92, 1.3], keep: 1.6, soft: 0.02 } },
    atmosphere: { background: 0x8ec4f0, fog: 0xbfdcf4, fogDensity: 0.0035,
      moon: { color: 0xfff0d8, intensity: 3.4, position: [40, 62, 26] }, ambient: { color: 0xa8b4d0, intensity: 1.35 },
      hemi: { sky: 0x9ccaf8, ground: 0x6a4c30, intensity: 1.0 }, exposure: 1.1, rim: 0xfff0c0,
      grade: { shadowTint: [0.84, 0.9, 1.16], highlightTint: [1.05, 1.0, 0.92], saturation: 1.2 },
      sky: { zenith: 0x2a74d8, sun: 0xfff2c8, sunDir: [0.6, 0.55, 0.2] }, embers: 0.6, surface: { moss: 0.1, grime: 0.45 },
      banners: [0xc83a2a, 0x2a5ab0] },
    rooms: { floor: 0x7c7468, wall: 0xd6cab4, light: 0xfff0dc },
    townLook: { plaster: [0xf4ecd8, 0xf2c45a, 0xec9478, 0xa6d49c, 0x7ab8e0], roof: [0xd0402a, 0x2a5aa8, 0xe07a2a, 0x2a9090],
                timber: [0x4a2a18, 0x2a2420, 0x5a3420] } },
];
// The same four views in every look: [id, the player's x, z, floor y, where he looks (x, z)].
const VIEWS = [
  ['street', 36, 0, 0, 52, 0],
  ['church-square', 79, 62, 12, 98, 62],
  ['arena', 127, 62, 12, 140, 62],
  ['duel', null],   // 5 m from the Captain on his lit side, locked on
];
// The storyboard's frames (look A): [nn, id, setup]. Captions live in docs/story/storyboard.md and the sheet below.
const BOARD = [
  ['01', 'entrance', { player: [73, -3, 0], captain: [74, 11.5, 7.5], at: [74, 11.5], pitch: -0.12 }],
  ['02', 'street', { player: [36, 0, 0], at: [52, 0] }],
  ['03', 'market', { player: [55, -1, 0], at: [70, 0] }],
  ['04', 'ambush', { player: [17.5, 23.5, 4], at: [17, 13], spawn: [['hollow', 18, 18, 4], ['hollow', 15.5, 15.5, 4]] }],
  ['05', 'rooftops', { player: [72, 14, 7.5], at: [64, -6], pitch: 0.4 }],
  ['06', 'church-square', { player: [79, 62, 12], at: [98, 62] }],
  ['07', 'arena', { player: [127, 62, 12], at: [140, 62] }],
  ['08', 'duel', { duel: true }],
  ['09', 'gemini', { player: [137, 62, 12], at: [149, 62], captain: [0, -40, 0], spawn: [['vesper', 146.5, 62, 12]], pitch: 0.05 }],
  ['11', 'doors', { player: [134, 62, 12], at: [149, 62], captain: [0, -40, 0] }],
];

const lookPatch = L => `;(() => {\n` +
  (L.atmosphere ? `const A = LEVEL_3.atmosphere; Object.assign(A, ${JSON.stringify(L.atmosphere)});\n` : '') +
  (L.townLook ? `Object.assign(LEVEL_3.townLook, ${JSON.stringify(L.townLook)});\n` : '') +
  // The streets' own stone and lamp colours: open rooms take the look's; rooms indoors (dim) keep theirs.
  (L.rooms ? `for (const R of LEVEL_3.rooms) if (!R.dim) Object.assign(R, { floor: ${L.rooms.floor}, wall: ${L.rooms.wall}, ...(R.light ? { light: ${L.rooms.light} } : {}) });\n` : '') +
  `})();\n`;
const stylePatch = () => `;(() => { const { default: _, ...cel } = STYLE_DEFS.find(s => s.id === 'cel');\n` + LOOKS.filter(L => L.styleDef).map(L => {
  const { exposure, sat, tint, ink, bands } = L.styleDef;
  return `STYLE_DEFS.push({ ...cel, id: '${L.id === 'b' ? 'golden' : 'bold'}', name: ${JSON.stringify(L.name)},` +
    `${bands ? ` bands: ${JSON.stringify(bands)},` : ''} post: { ...cel.post, exposure: ${exposure}, sat: ${sat}, tint: ${JSON.stringify(tint)},` +
    ` ink: { ...cel.post.ink, ...${JSON.stringify(ink || {})} } } });`;
}).join('\n') + `\n})();\n`;

// In the page: Burning Town loaded, still, the player at `p` looking at `at` (or locked on the Captain).
const shoot = (page, s) => page.evaluate(s => {
  const A = window.__arena, sim = A.tests.sim, cap = Game.enemies.find(e => e.def.id === 'pillagerCaptain');
  const put = (e, [x, z, y]) => { e.x = e.px = x; e.z = e.pz = z; e.y = e.py = world.floorY(x, z, y + 0.5); };
  if (s.captain) put(cap, s.captain); else put(cap, [140, 62, 12]);
  const made = window.__storyMade || (window.__storyMade = {});   // bodies a shot added, out of sight in every other shot
  for (const e of Object.values(made)) put(e, [0, -60, 0]);
  for (const [id, x, z, y] of s.spawn || []) { const key = `${id}@${x},${z}`; put(made[key] || (made[key] = sim.spawn(id, x, z, y)), [x, z, y]); }
  for (const e of Game.enemies) e.step = function (dt) { this.stateTime += dt; };
  let px, pz, py;
  if (s.duel) { const yaw = (cap.yaw ?? 0) + 0.5; px = cap.x + Math.sin(yaw) * 5; pz = cap.z + Math.cos(yaw) * 5; py = cap.y; }
  else [px, pz, py] = s.player;
  sim.place(px, pz, py + 0.5);
  const look = s.duel || s.lock ? [cap.x, cap.z] : s.at;
  const yaw = Math.atan2(look[0] - px, look[1] - pz);
  Game.player.yaw = Game.cam.yaw = yaw; Game.cam.pitch = s.pitch ?? 0.08; Game.zoomTarget = Game.cam.zoom = CONFIG.zoom.default;
  for (const e of Game.enemies) if (e !== cap && Math.hypot(e.x - px, e.z - pz) < 30) e.yaw = Math.atan2(px - e.x, pz - e.z);
  cap.yaw = Math.atan2(px - cap.x, pz - cap.z);
  Game.setLock(s.duel || s.lock ? cap : null);
  for (const id of ['loading', 'fade']) { const el = document.getElementById(id); if (el) { el.style.transition = 'none'; el.classList.remove('show'); } }
  for (let i = 0; i < 3; i++) { Game.updateCamera(1 / 60, true); Game.render(1, i ? 1 / 60 : 3); }
}, s);

(async () => {
  const { acquire } = require('./browser-lock.cjs');
  const free = await acquire(`story-looks ${process.pid}`);
  const app = createServer({ dev: true }); await new Promise(r => app.server.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${app.server.address().port}/combat-arena-3d.html`;
  const browser = await chromium.launch({ channel: 'msedge', headless: true });
  const errors = [];
  const open = async L => {
    const context = await browser.newContext({ viewport: { width: W, height: H } });
    await context.route(/\/js\/data\/styles\.js/, async r => { const res = await r.fetch(); r.fulfill({ response: res, body: (await res.text()) + stylePatch() }); });
    await context.route(/\/js\/levels\/burning-town\.js/, async r => { const res = await r.fetch(); r.fulfill({ response: res, body: (await res.text()) + lookPatch(L) }); });
    const page = await context.newPage();
    await page.addInitScript(() => addEventListener('DOMContentLoaded', () => {   // the controls panel covers the view
      const st = document.createElement('style'); st.textContent = '#controlsTips{display:none!important}'; document.head.appendChild(st);
    }));
    page.on('pageerror', e => errors.push(`${L.id}: ${e.message.slice(0, 200)}`));
    page.on('console', m => { if (m.type() === 'error') errors.push(`${L.id}: ${m.text().slice(0, 200)}`); });
    await page.addInitScript(() => localStorage.setItem('combat-arena-3d.settings', JSON.stringify({ graphics: 'normal', volume: 0, lessons: false })));
    await page.goto(`${base}?style=${L.style}#dev`, { timeout: 180000 });
    await page.waitForFunction(() => window.__arenaReady && window.__arena.tests, null, { timeout: Number(process.env.READY_MS || 180000) });
    const drew = await page.evaluate(() => ({ style: styleLab.style, quality: visuals.quality().label }));
    if (drew.style !== L.style || drew.quality !== 'Normal') throw new Error(`${L.id}: page drew ${JSON.stringify(drew)}`);
    await page.evaluate(() => { const sim = window.__arena.tests.sim; sim.begin(); story.jumpTo('burning-town'); Game.loading = 0; });
    await page.waitForFunction(() => Game.player && Game.enemies.some(e => e.def.id === 'pillagerCaptain'), null, { timeout: 120000 });
    return { context, page };
  };
  try {
    if (part === 'all' || part === 'looks') {
      fs.mkdirSync(path.join(out, 'looks'), { recursive: true });
      for (const L of LOOKS) {
        const { context, page } = await open(L);
        for (const [id, x, z, y, ax, az] of VIEWS) {
          await shoot(page, id === 'duel' ? { duel: true } : { player: [x, z, y], at: [ax, az] });
          await page.screenshot({ path: path.join(out, 'looks', `${L.id}-${id}.jpg`), type: 'jpeg', quality: 82 });
        }
        console.log(L.name, 'shot');
        await context.close();
      }
      const page = await browser.newPage({ viewport: { width: 1920, height: 400 } });
      const img = f => `data:image/jpeg;base64,${fs.readFileSync(path.join(out, 'looks', f)).toString('base64')}`;
      await page.setContent(`<style>body{margin:0;background:#141414;color:#f2f2f2;font:600 22px system-ui;padding:10px}
        h2{margin:14px 4px 8px;font-size:24px}.row{display:grid;grid-template-columns:repeat(4,1fr);gap:6px}img{width:100%;display:block}</style>
        ${LOOKS.map(L => `<h2>${L.name}</h2><div class="row">${VIEWS.map(v => `<img src="${img(`${L.id}-${v[0]}.jpg`)}">`).join('')}</div>`).join('')}`);
      await page.screenshot({ path: path.join(out, 'looks.jpg'), type: 'jpeg', quality: 86, fullPage: true });
      await page.close();
    }
    if (part === 'all' || part === 'board') {
      fs.mkdirSync(path.join(out, 'board'), { recursive: true });
      const { context, page } = await open(LOOKS[0]);
      for (const [nn, id, s] of BOARD) {
        await shoot(page, s);
        await page.screenshot({ path: path.join(out, 'board', `${nn}-${id}.jpg`), type: 'jpeg', quality: 80 });
      }
      await context.close();
      // The sheet: each frame with its caption (docs/story/storyboard.md's, its first line in bold), and the two screens
      // S2 builds drawn plainly where the game has none yet.
      const md = fs.readFileSync(path.join(out, 'storyboard.md'), 'utf8');
      const caps = {};
      for (const m of md.matchAll(/^### (\d\d)\. (.+)\n\n([\s\S]*?)(?=\n### |\n## |(?![\s\S]))/gm)) caps[m[1]] = { title: m[2], text: m[3].trim().replace(/\n/g, ' ') };
      const sheet = await browser.newPage({ viewport: { width: 1920, height: 400 } });
      const img = f => `data:image/jpeg;base64,${fs.readFileSync(path.join(out, 'board', f)).toString('base64')}`;
      const frames = fs.readdirSync(path.join(out, 'board')).filter(f => f.endsWith('.jpg')).sort();
      const result = `<div class="screen result"><b>Corvel, burning</b><dl><dt>Time</dt><dd>11:42</dd><dt>Damage taken</dt><dd>214</dd><dt>Tries at the Captain</dt><dd>2</dd></dl><div class="rank">A</div></div>`;
      const cell = (nn, inner) => { const c = caps[nn] || { title: '?', text: '' }; return `<figure>${inner}<figcaption><b>${nn}. ${c.title}</b> ${c.text}</figcaption></figure>`; };
      const cells = frames.map(f => cell(f.slice(0, 2), `<div class="frame"><img src="${img(f)}">${f.includes('doors') ? '<div class="doors"><i>The Long Hall</i><i>The Tower Bell</i><i>The Church in the Pass</i></div>' : ''}</div>`));
      cells.splice(9, 0, cell('10', result));   // the result comes before the doors
      await sheet.setContent(`<style>body{margin:0;background:#141414;color:#eee;font:15px/1.35 system-ui;padding:12px}
        .grid{display:grid;grid-template-columns:repeat(3,1fr);gap:14px}figure{margin:0}img{width:100%;display:block}
        figcaption{padding:6px 2px 0}b{color:#fff}.frame{position:relative}
        .doors{position:absolute;inset:auto 6% 30% 6%;display:flex;justify-content:space-between}
        .doors i{font:700 15px system-ui;background:#000c;color:#ffd27a;padding:4px 8px;border:2px solid #ffd27a}
        .screen{aspect-ratio:16/9;background:#1d1713;display:grid;place-content:center;gap:10px;text-align:center;border:1px solid #444}
        .result b{font-size:28px}.result dl{display:grid;grid-template-columns:auto auto;gap:4px 18px;margin:0;font-size:18px}
        .result dt{text-align:right;color:#bbb}.result dd{margin:0;text-align:left}.rank{font:800 64px system-ui;color:#ffd27a}</style>
        <div class="grid">${cells.join('')}</div>`);
      await sheet.screenshot({ path: path.join(out, 'storyboard.jpg'), type: 'jpeg', quality: 84, fullPage: true });
      await sheet.close();
      console.log('storyboard', frames.length + 1, 'panels');
    }
  } catch (e) { errors.push(String(e.message || e).slice(0, 300)); } finally { await browser.close(); app.server.close(); free(); }
  if (errors.length) { console.log('page errors:\n  ' + [...new Set(errors)].slice(0, 10).join('\n  ')); process.exitCode = 1; }
})().catch(e => { console.error(e); process.exitCode = 1; });
