'use strict';
// A clip of a fight in one of the arena kit's greybox rooms (PLAN S3: "a clip of a fight using each"). The page's
// Practice duel against the room's test boss (js/levels/kit-*.js), a bot playing the player's keys (kept alive, so the
// clip is fighting), the boss's health dropped to each shift's mark on a schedule so every shift shows within the clip,
// filmed at desktop size; a still at each named moment, and one phone-width still at the end.
// Usage: node tools/kit-clip.cjs <duelId> <out.mp4> <seconds> [<at:share> ...] [--still <at> ...] [--demo <name>@<at> ...]
//   e.g. node tools/kit-clip.cjs kitShiftsCaptain docs/scorecard/now/kit-shifts.mp4 17 2:0.7 7:0.4 --still 3.5 --still 6 --still 13
// A demo stages a moment of the room's mechanic for the bot (pass 211's rooms, js/levels/kit-rooms.js): kick (the player
// stands behind the barrel nearest the boss, lined up on him), pad and rope (the player steps on the pad or rope end nearest,
// then strikes in the air), lure (the boss stands on the next plate to spring), belt (the player steps on a belt).
// One headless Edge, closed at the end; take the browser lock first (node tools/browser-lock.cjs run <pass> -- ...).
require('../tests/low-priority.cjs');
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const { chromium } = require('../tests/browser.cjs');
const { createServer } = require('../server/index.cjs');

const args = process.argv.slice(2), stills = [];
for (let i = args.indexOf('--still'); i >= 0; i = args.indexOf('--still')) stills.push(Number(args.splice(i, 2)[1]));
const demos = [];
for (let i = args.indexOf('--demo'); i >= 0; i = args.indexOf('--demo')) { const [name, at] = args.splice(i, 2)[1].split('@'); demos.push({ t: Number(at), demo: name }); }
const [duel, outArg, secArg, ...marks] = args, out = path.resolve(outArg || ''), seconds = Number(secArg);
const drops = marks.map(m => m.split(':').map(Number)).map(([at, share]) => ({ at, share }));
if (!duel || !outArg || !(seconds > 0) || drops.some(d => !(d.at >= 0 && d.share > 0 && d.share < 1)) || demos.some(d => !(d.t >= 0) || !d.demo)) {
  console.error('usage: node tools/kit-clip.cjs <duelId> <out.mp4> <seconds> [<at:share> ...] [--still <at> ...] [--demo <name>@<at> ...]'); process.exit(2);
}
(async () => {
  fs.mkdirSync(path.dirname(out), { recursive: true });
  const app = createServer({ dev: true }); await new Promise(r => app.server.listen(0, '127.0.0.1', r));
  const url = `http://127.0.0.1:${app.server.address().port}/combat-arena-3d.html#dev`;
  const browser = await chromium.launch({ channel: 'msedge', headless: true });
  const dir = path.join(path.dirname(out), '.video-' + path.basename(out, '.mp4')), errors = [];
  try {
    const context = await browser.newContext({ viewport: { width: 1280, height: 720 }, recordVideo: { dir, size: { width: 1280, height: 720 } } });
    const page = await context.newPage(), t0 = Date.now();
    page.on('pageerror', e => errors.push(e.message.slice(0, 200)));
    page.on('console', m => { if (m.type() === 'error') errors.push(m.text().slice(0, 200)); });
    await page.addInitScript(() => {
      localStorage.setItem('combat-arena-3d.settings', JSON.stringify({ graphics: 'normal', volume: 0, lessons: false }));
      localStorage.setItem('combatArena.sparring', JSON.stringify({ done: true }));
    });
    await page.goto(url); await page.waitForFunction(() => window.__arenaReady, null, { timeout: 120000 });
    await page.evaluate(id => Game.startFight(id), duel);
    await page.waitForFunction(() => !Game.loading && Game.player && Game.enemies.length, null, { timeout: 60000 });
    await page.evaluate(() => {
      const p = Game.player, brain = bot.create(BOT_PROFILES[0]); p.ctl = brain.hands;
      Game.moveInput = () => brain.think(CONFIG.step, p, Game.enemies.filter(e => e.alive()), [], projectiles.live(), null).mv;
      setInterval(() => { if (p.alive()) { p.maxHp = Math.max(p.maxHp, 1e6); p.hp = p.maxHp; } }, 100);   // a clip of fighting, not of a fall
      const k = world.kit, boss = () => Game.enemies.find(e => e.alive()) || Game.enemies[0];
      const put = (x, z) => { p.x = p.px = x; p.z = p.pz = z; p.vx = p.vz = 0; };
      const near = (list, at) => list.slice().sort((a, b) => Math.hypot(at(a)[0] - p.x, at(a)[1] - p.z) - Math.hypot(at(b)[0] - p.x, at(b)[1] - p.z))[0];
      const strike = ms => setTimeout(() => brain.hands.press('light'), ms);
      window.__kitDemos = {
        kick() {
          const e = boss(), q = k.props.filter(q => !(q.gone > 0)).sort((a, b) => Math.hypot(a.x - e.x, a.z - e.z) - Math.hypot(b.x - e.x, b.z - e.z))[0];
          const d = Math.hypot(e.x - q.x, e.z - q.z) || 1; put(q.x - (e.x - q.x) / d * 0.9, q.z - (e.z - q.z) / d * 0.9);
        },
        pad() { const q = near(k.pads, q => q.at); put(q.at[0], q.at[1]); strike(450); },
        rope() { const q = near(k.ropes, q => q.from); put(q.from[0], q.from[1]); strike(1500); },
        lure() {
          const e = boss(), t = k.spikes.slice().sort((a, b) => ((arenaKit.trapPhase(k, b) ?? -9) - (arenaKit.trapPhase(k, a) ?? -9)))[0];
          e.x = (t.rect[0] + t.rect[1]) / 2; e.z = (t.rect[2] + t.rect[3]) / 2;
        },
        belt() { const q = near(k.belts, q => [(q.rect[0] + q.rect[1]) / 2, (q.rect[2] + q.rect[3]) / 2]); put(q.flow[0] > 0 ? q.rect[0] + 2 : q.rect[1] - 2, (q.rect[2] + q.rect[3]) / 2); },
      };
    });
    await page.waitForTimeout(1000);
    const from = (Date.now() - t0) / 1000, start = Date.now(), at = s => page.waitForTimeout(Math.max(0, s * 1000 - (Date.now() - start)));
    const moments = [...drops.map(d => ({ t: d.at, drop: d.share })), ...stills.map((t, i) => ({ t, still: i + 1 })), ...demos].sort((a, b) => a.t - b.t);
    for (const m of moments) {
      await at(m.t);
      if (m.demo) await page.evaluate(name => window.__kitDemos[name](), m.demo);
      else if (m.drop) await page.evaluate(share => { const e = Game.enemies.find(e => e.isBoss()) || Game.enemies[0]; e.hp = Math.min(e.hp, e.def.hp * share); if (e.checkPhaseAt) e.checkPhaseAt(); }, m.drop);   // (pass 401) a miniboss's duel too
      else await page.screenshot({ path: out.replace(/\.mp4$/, `-${m.still}.jpg`), type: 'jpeg', quality: 75 });
    }
    await at(seconds + 0.5);
    const state = await page.evaluate(() => ({ starts: world.kit ? world.kit.starts.length : -1, hazards: world.hazards.length, maxX: +world.maxX.toFixed(2), halfZ: +world.halfZ.toFixed(2),
      bossHp: Game.enemies[0] ? Math.round(Game.enemies[0].hp) : null }));
    await page.setViewportSize({ width: 390, height: 844 }); await page.waitForTimeout(800);
    await page.screenshot({ path: out.replace(/\.mp4$/, '-phone.jpg'), type: 'jpeg', quality: 75 });
    const video = page.video(); await context.close();
    execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-ss', from.toFixed(2), '-i', await video.path(), '-t', String(seconds), '-an', '-c:v', 'libx264',
      '-pix_fmt', 'yuv420p', '-crf', '28', '-preset', 'slow', '-movflags', '+faststart', out]);
    console.log('clip', out, JSON.stringify(state), errors.length ? 'page errors: ' + errors.join(' | ') : 'console clean');
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
    await browser.close(); app.server.close(); app.close?.();
  }
})().catch(e => { console.error(e); process.exit(1); });
