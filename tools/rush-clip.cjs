'use strict';
// A clip of a real Boss Rush fight for Aleix to judge feel on (PLAN R1, "Judges": feel is judged on a 10-15 s clip,
// never on stills). The run is started from the lobby as a player would (alone, through the page's own server), the
// first card picked, then a bot plays the player's keys (kept alive, so the clip is fighting, not a death) and the
// fight is filmed at desktop size, with a still every few seconds beside it.
// Usage: node tools/rush-clip.cjs <out.mp4> [seconds = 14]   (stills: <out>-1.jpg ...). One headless Edge, closed at
// the end; take the browser lock first (node tools/browser-lock.cjs run <pass> -- node tools/rush-clip.cjs ...).
// For a before/after, run the same script from a checkout of the old commit: it serves the tree it sits in.
// SIZE=<w>x<h> films at that size (a phone below 1000 px wide).
// LOOK=<file.json> tries a look on the wanderer before the run starts, without editing the game (pass 206): its
// `materials` merge over MODEL_DEFS.wanderer.materials slot by slot, its other keys (`rim`) over the definition.
// OPENING=<bossId>[,<bossId>] starts the run on those bosses (the lobby's `opening`), so two looks or two builds fight
// the same boss in the same arena.
// PROBE=<out.json> (pass 219) measures, every drawn frame of the filmed seconds, what a reader of the clip called broken:
// `inside`, the share of frames where some vertex of the boss's figure (his weapon left out: a blow passes through)
// stands inside the player's body (a cylinder of `PROBE_R` m, default 0.3, from the shins to the shoulders), with the
// bones it came from; `cape`, the largest swing of the boss's lowest cloak strip from plumb, to the side and out behind;
// and `puffEdge`, the dust sprite's alpha along its border (0: no square edges).
require('../tests/low-priority.cjs');
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const { chromium } = require('../tests/browser.cjs');
const { createServer } = require('../server/index.cjs');

const out = path.resolve(process.argv[2] || 'docs/scorecard/now/rush-clip.mp4'), seconds = Number(process.argv[3] || 14);
(async () => {
  fs.mkdirSync(path.dirname(out), { recursive: true });
  const app = createServer({ dev: true }); await new Promise(r => app.server.listen(0, '127.0.0.1', r));
  const url = `http://127.0.0.1:${app.server.address().port}/combat-arena-3d.html`;
  const browser = await chromium.launch({ channel: 'msedge', headless: true });
  const dir = path.join(path.dirname(out), '.video-' + path.basename(out, '.mp4')), errors = [];
  try {
    // SIZE=844x390 films a phone held sideways (touch controls on, pass 214), for the release's one fresh reader.
    const [W, H] = (process.env.SIZE || '1280x720').split('x').map(Number), phone = W < 1000;
    const context = await browser.newContext({ viewport: { width: W, height: H }, recordVideo: { dir, size: { width: W, height: H } }, ...(phone ? { isMobile: true, hasTouch: true } : {}) });
    const page = await context.newPage(), t0 = Date.now();
    page.on('pageerror', e => errors.push(e.message.slice(0, 200)));
    await page.addInitScript(opening => {
      if (opening) {   // the leader's start carries the opening bosses, as tests/bot.cjs sends it
        const send = WebSocket.prototype.send;
        WebSocket.prototype.send = function (data) {
          if (typeof data === 'string' && data.includes('"control"') && data.includes('"start"')) {
            const msg = JSON.parse(data); if (msg.type === 'control' && msg.action === 'start') data = JSON.stringify({ ...msg, opening: opening.split(',') });
          }
          return send.call(this, data);
        };
      }
      localStorage.setItem('combat-arena-3d.settings', JSON.stringify({ graphics: 'normal', volume: 0, lessons: false }));
      localStorage.setItem('combatArena.onlineName', 'Wanderer'); localStorage.setItem('combatArena.sparring', JSON.stringify({ done: true }));
    }, process.env.OPENING || '');
    await page.goto(url); await page.waitForFunction(() => window.__arenaReady, null, { timeout: 120000 });
    if (process.env.LOOK) await page.evaluate(look => {
      const M = MODEL_DEFS.wanderer, { materials = {}, ...rest } = look;
      for (const [slot, spec] of Object.entries(materials)) M.materials[slot] = { ...M.materials[slot], ...spec };
      Object.assign(M, rest);
    }, JSON.parse(fs.readFileSync(process.env.LOOK, 'utf8')));
    await page.evaluate(() => multiplayer.join());
    await page.waitForFunction(() => !document.getElementById('lobbyLeader').hidden, null, { timeout: 30000 });
    await page.evaluate(() => { const s = document.getElementById('lobbyAdventure'); s.value = 'calling/boss-rush'; s.dispatchEvent(new Event('change', { bubbles: true })); });
    await page.locator('#lobbyStart').click();
    await page.waitForFunction(() => multiplayer.info.ready && multiplayer.info.receivedFrames > 2, null, { timeout: 90000 });
    if (await page.locator('#abilityConfirm').waitFor({ state: 'visible', timeout: 15000 }).then(() => true, () => false)) {
      await page.locator('button.bcard').first().click(); await page.locator('#abilityConfirm').click();
      await page.locator('#abilityConfirm').waitFor({ state: 'hidden', timeout: 15000 });
    }
    await page.keyboard.down('w'); await page.waitForTimeout(500); await page.keyboard.up('w');   // the world waits for a step
    if (phone) await page.evaluate(() => touch.enable(true));   // the key press turned the phone's controls off
    await page.evaluate(() => {
      const p = Game.player, brain = bot.create(BOT_PROFILES[0]); p.ctl = brain.hands;
      Game.moveInput = () => brain.think(CONFIG.step, p, Game.enemies.filter(e => e.alive()), [], projectiles.live(), null).mv;
      setInterval(() => { if (p.alive()) { p.maxHp = Math.max(p.maxHp, 1e6); p.hp = p.maxHp; } }, 100);   // a clip of fighting, not of a fall
    });
    await page.waitForTimeout(2500);
    if (process.env.PROBE) await page.evaluate(R => {
      const P = window.__probe = { frames: 0, inside: 0, byBone: {}, side: 0, out: 0, sideOver: 0, minGap: 99 };
      const v = new THREE.Vector3(), boss = () => Game.enemies.find(e => e.alive() && e.isBoss && e.isBoss() && e.rig);
      let meshes = null, of = null;
      const scan = e => {   // a vertex every few of each piece of his figure (skinned: placed by his bones each frame), with its bone
        meshes = []; of = e; const names = new Map(Object.entries(e.rig.bones || {}).map(([k, b]) => [b, k])), weapon = new Set(e.rig.weaponMeshes || []);
        e.rig.root.traverse(o => {
          if (!o.isMesh || !o.geometry?.attributes?.position || o.userData.xray || weapon.has(o)) return;
          const pos = o.geometry.attributes.position, si = o.geometry.attributes.skinIndex, step = Math.max(1, Math.floor(pos.count / 160)), list = [];
          for (let i = 0; i < pos.count; i += step) list.push(i);
          const bone = i => (o.isSkinnedMesh && si ? names.get(o.skeleton.bones[si.getX(i)]) : null) || 'body';
          meshes.push({ o, list, bone });
        });
      };
      const tick = () => {
        const e = boss(), p = Game.player;
        if (e && p) {
          if (of !== e) scan(e);
          P.frames++; let hit = null; const px = p.x, pz = p.z;
          for (const m of meshes) { if (!m.o.visible) continue;
            for (const i of m.list) {
              if (m.o.isSkinnedMesh) m.o.getVertexPosition(i, v); else v.fromBufferAttribute(m.o.geometry.attributes.position, i);
              v.applyMatrix4(m.o.matrixWorld);
              if (v.y < p.y + 0.3 || v.y > p.y + 1.5) continue;
              const d = Math.hypot(v.x - px, v.z - pz); if (d < P.minGap) P.minGap = d;
              if (d < R) { hit = m.bone(i); break; } }
            if (hit) break; }
          if (hit) { P.inside++; P.byBone[hit] = (P.byBone[hit] || 0) + 1; }
          const cl = e.rig.anim?.cloth || [], hem = cl.filter(c => /cape/.test(c.c.bone)).pop();
          if (hem) { P.side = Math.max(P.side, Math.abs(hem.ds)); P.out = Math.max(P.out, hem.da); if (Math.abs(hem.ds) > 0.5) P.sideOver++; }
        }
        requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
      let img = null; scene.traverse(o => { if (o.isPoints && o.material.uniforms?.uTex?.value?.image) img = o.material.uniforms.uTex.value.image; });   // the puffs' sprite, in an old build too
      if (img) { const n = img.width, a = img.getContext('2d').getImageData(0, 0, n, n).data; let m = 0;
        for (let i = 0; i < n; i++) for (const [x, y] of [[i, 0], [i, n - 1], [0, i], [n - 1, i]]) m = Math.max(m, a[(y * n + x) * 4 + 3]); P.puffEdge = m; }
    }, Number(process.env.PROBE_R || 0.3));
    const from = (Date.now() - t0) / 1000, stills = 3;
    for (let i = 1; i <= stills; i++) {
      await page.waitForTimeout(seconds * 1000 / (stills + 1));
      await page.screenshot({ path: out.replace(/\.mp4$/, `-${i}.jpg`), type: 'jpeg', quality: 72 });
    }
    await page.waitForTimeout(seconds * 1000 / (stills + 1) + 500);
    if (process.env.PROBE) {
      const P = await page.evaluate(() => { const P = window.__probe; P.share = +(P.inside / Math.max(1, P.frames)).toFixed(3); return P; });
      fs.writeFileSync(process.env.PROBE, JSON.stringify(P, null, 1)); console.log('probe', JSON.stringify(P));
    }
    const video = page.video(); await context.close();
    execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-ss', from.toFixed(2), '-i', await video.path(), '-t', String(seconds), '-an', '-c:v', 'libx264',
      '-pix_fmt', 'yuv420p', '-crf', '28', '-preset', 'slow', '-movflags', '+faststart', out]);
    console.log('clip', out, errors.length ? 'page errors: ' + errors.join(' | ') : 'console clean');
  } finally {
    await browser.close(); try { fs.rmSync(dir, { recursive: true, force: true }); } catch {}   // a video still open must not hide the real error
    app.server.close(); app.close?.();
  }
  process.exit(errors.length ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
