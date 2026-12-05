#!/usr/bin/env node
// A boss's final sheet for Aleix (pass 293, the boss rework: "show me the final boss result"): a Practice duel at the
// game's camera, the boss frozen facing the player and turned to his side, a wide frame of him in his arena, and the
// wind-up of each named attack held at 90 % of its first hit's startup (the tell a player reads); tiled into one JPEG,
// with an older look's frame (OLD=<image>) small in the corner.
//   node tools/browser-lock.cjs run <pass> -- node tools/boss-final.cjs <bossId> <out.jpg> <attack,attack,attack,attack>
//   OLD=<old.jpg> (any frame of the old look, drawn small top-right); SIZE=<w>x<h> (default 960x720).
// One headless browser, closed at the end; ffmpeg on PATH.
'use strict';
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const { chromium } = require('../tests/browser.cjs');
const { createServer } = require('../server/index.cjs');

const [boss, out, list] = process.argv.slice(2);
if (!boss || !out || !list) { console.error('usage: node tools/boss-final.cjs <bossId> <out.jpg> <attack,...>'); process.exit(2); }
const attacks = list.split(',');
const [W, H] = (process.env.SIZE || '960x720').split('x').map(Number);
(async () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'final-')), shots = [];
  const app = createServer({ dev: true }); await new Promise(r => app.server.listen(0, '127.0.0.1', r));
  const browser = await chromium.launch({ channel: 'msedge', headless: true });
  try {
    const page = await browser.newPage({ viewport: { width: W, height: H } });
    page.on('pageerror', e => console.log('page error', e.message.slice(0, 200)));
    await page.addInitScript(() => { localStorage.setItem('combat-arena-3d.settings', JSON.stringify({ graphics: 'normal', volume: 0, lessons: false }));
      localStorage.setItem('combat-arena-3d.controlsTips', '9'); });
    await page.goto(`http://127.0.0.1:${app.server.address().port}/combat-arena-3d.html#dev`);
    await page.waitForFunction(() => window.__arenaReady, null, { timeout: 120000 });
    await page.evaluate(() => document.getElementById('publicLobby')?.classList.add('hidden'));
    await page.addStyleTag({ content: '#fpsCounter{display:none!important}' });
    await page.evaluate(id => Game.startFight(id), boss);
    await page.waitForFunction(() => Game.player && Game.loading <= 0, null, { timeout: 120000 });
    await page.waitForTimeout(500);
    const place = (turn, dist, hud) => page.evaluate(([turn, dist, hud]) => {
      const e = Game.enemies[0], p = Game.player, d = dist || 3 + (e.def.scale || 1) * 2;
      for (const o of Game.enemies) o.step = function () {};
      p.maxHp = p.hp = 1e6; p.x = e.x; p.z = e.z + d; p.yaw = Math.PI; if (Game.cam) Game.cam.yaw = p.yaw; Game.setLock?.(null); p.rig.root.visible = !!hud;
      e.yaw = turn; document.getElementById('hud')?.style.setProperty('display', hud ? '' : 'none', 'important');
    }, [turn, dist, hud]);
    const shot = async name => { const f = path.join(tmp, name + '.png'); await page.screenshot({ path: f }); shots.push(f); };
    await place(0, 0, false); await page.waitForTimeout(1200); await shot('front');
    await place(Math.PI / 2, 0, false); await page.waitForTimeout(1200); await shot('side');
    for (const id of attacks) {
      await page.evaluate(id => {
        const e = Game.enemies[0], a = e.attackById(id);
        if (!a) throw new Error('no attack ' + id);
        const ph = (e.phaseIds || []).findIndex(p => (e.baseDef.phases[p].attacks || []).includes(id));
        if (ph > 0 && !(e.baseDef.phases[e.phaseIds[0]].attacks || []).includes(id) && e.phase !== ph) e.enterPhase(ph);
        e.yaw = 0; e.beginAttack(a); e.stateTime = (a.hits[0].startup || 1) * 0.9;
      }, id);
      await place(0.35, 0, false);
      await page.waitForTimeout(900); await shot('w-' + id);
    }
  } finally { await browser.close(); app.server.close(); }
  // top: front | side | arena; bottom: the four wind-ups, each half size; the old look small over the arena's corner
  const n = attacks.length; shots.splice(2, 0, shots[0]); const inputs = shots.flatMap(f => ['-i', f]);
  const C = 'crop=iw*0.36:ih*0.58:iw*0.32:ih*0.04';   // the boss's own frames cropped to him (the game camera's middle)
  let fc = `[0]split[f0][f1];[f0]${C},scale=-1:${H}[f];[1]${C},scale=-1:${H}[s];[f1]scale=-1:${H}[a];[f][s][a]hstack=inputs=3,scale=${3 * W}:-2[top];`;
  for (let i = 0; i < n; i++) fc += `[${3 + i}]${C},scale=${(3 * W / n) | 0}:-2[w${i}];`;
  fc += attacks.map((_, i) => `[w${i}]`).join('') + `hstack=inputs=${n},scale=${3 * W}:-2[bot];[top][bot]vstack=inputs=2[g]`;
  const extra = [];
  if (process.env.OLD) { extra.push('-i', process.env.OLD); fc += `;[${3 + n}]scale=-1:${(H / 2.4) | 0}[o];[g][o]overlay=W-w-12:12`; }
  else fc += ';[g]null';   // (pass 317) the grid itself is the output (its label left dangling refused every run without OLD)
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', ...inputs, ...extra, '-filter_complex', fc, '-q:v', '3', out]);
  console.log('wrote', out);
})().catch(e => { console.error(e); process.exit(1); });
