'use strict';
// The player seen through a boss (pass 218, js/player-xray.js): a fight in which the boss stands between the camera
// and the player, filmed as stills with the silhouette off and on, at desktop and phone size, side by side.
// Usage: node tools/xray-check.cjs [bossId = varn] [out.jpg = docs/scorecard/now/xray-<bossId>.jpg]
// One headless Edge, closed at the end; take the browser lock first
// (node tools/browser-lock.cjs run <pass> -- node tools/xray-check.cjs).
require('../tests/low-priority.cjs');
const fs = require('node:fs');
const path = require('node:path');
const http = require('node:http');
const { execFileSync } = require('node:child_process');
const { chromium } = require('../tests/browser.cjs');

const root = path.join(__dirname, '..'), boss = process.argv[2] || 'varn';
const out = path.resolve(process.argv[3] || path.join(root, 'docs/scorecard/now', `xray-${boss}.jpg`));
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.glb': 'model/gltf-binary', '.css': 'text/css', '.woff2': 'font/woff2', '.svg': 'image/svg+xml' };
(async () => {
  const server = http.createServer((req, res) => {
    const file = path.join(root, decodeURIComponent(req.url.split('?')[0]));
    if (!file.startsWith(root) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.writeHead(404); res.end(); return; }
    res.writeHead(200, { 'content-type': TYPES[path.extname(file)] || 'application/octet-stream' }); fs.createReadStream(file).pipe(res);
  });
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const browser = await chromium.launch({ channel: 'msedge', headless: true });
  const shots = [], errors = [];
  try {
    for (const [W, H] of [[1280, 720], [844, 390]]) {
      const phone = W < 1000;
      const context = await browser.newContext({ viewport: { width: W, height: H }, ...(phone ? { isMobile: true, hasTouch: true } : {}) });
      const page = await context.newPage();
      page.on('pageerror', e => errors.push(e.message.slice(0, 200)));
      await page.addInitScript(() => {
        localStorage.setItem('combat-arena-3d.settings', JSON.stringify({ graphics: 'normal', volume: 0, lessons: false }));
        localStorage.setItem('combatArena.sparring', JSON.stringify({ done: true }));
      });
      await page.goto(`http://127.0.0.1:${server.address().port}/combat-arena-3d.html#dev`);
      await page.waitForFunction(() => window.__arenaReady, null, { timeout: 120000 });
      await page.addStyleTag({ content: '#fpsCounter{display:none!important}' });
      await page.evaluate(id => Game.startFight(id), boss);
      await page.waitForFunction(() => Game.player && Game.loading <= 0, null, { timeout: 120000 });
      await page.evaluate(() => {
        Game.worldWaiting = false;
        const p = Game.player, e = Game.enemies[0]; p.maxHp = p.hp = 1e9;
        e.update = function () {};   // he stands where he is put
        window.__xrayPlace = () => {   // between the camera and the player's chest, 1.6 m from the player, facing them
          const c = camera.position, dx = c.x - p.x, dz = c.z - p.z, d = Math.hypot(dx, dz);
          e.x = e.px = p.x + dx / d * 1.6; e.z = e.pz = p.z + dz / d * 1.6; e.yaw = Math.atan2(-dx, -dz);
        };
      });
      for (let i = 0; i < 8; i++) { await page.evaluate(() => window.__xrayPlace()); await page.waitForTimeout(400); }
      for (const on of [false, true]) {
        await page.evaluate(on => { ANIM_SETTINGS.xray.on = on; Game.player.rig.root.traverse(o => { if (o.userData.xray) o.material.visible = on; }); }, on);
        await page.waitForTimeout(300);
        const file = out.replace(/\.jpg$/, `-${phone ? 'phone' : 'desktop'}-${on ? 'on' : 'off'}.png`);
        await page.screenshot({ path: file }); shots.push(file);
      }
      await context.close();
    }
    // one sheet: desktop off | on above, phone off | on below, each scaled to 640 wide
    const args = ['-y', '-loglevel', 'error']; for (const f of shots) args.push('-i', f);
    args.push('-filter_complex', '[0]scale=640:-1[a];[1]scale=640:-1[b];[2]scale=640:-1[c];[3]scale=640:-1[d];[a][b]hstack[t];[c][d]hstack[u];[t][u]vstack', '-q:v', '4', out);
    execFileSync('ffmpeg', args);
    for (const f of shots) fs.unlinkSync(f);
    console.log('xray sheet', out, errors.length ? 'page errors: ' + errors.join(' | ') : 'console clean');
  } finally { await browser.close(); server.close(); }
})().catch(e => { console.error(e); process.exit(1); });
