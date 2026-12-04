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
// and `puffEdge`, the dust sprite's alpha along its border (0: no square edges). Pass 227 adds the camera and the
// hurt edge (`occluded`, `camClose`, `wash`, `hurtHz`, `locked`, `line`, `ev`) and the picture's `redMiddle`.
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
    if (process.env.PROBE) await page.addInitScript(() => {   // (pass 223) the blows this browser claims, and the server's answers
      const N = window.__net = { hit: 0, strike: 0, blocked: 0 }, send = WebSocket.prototype.send;
      WebSocket.prototype.send = function (data) { if (typeof data === 'string' && data.includes('"hit"')) N.hit++; return send.call(this, data); };
      const on = Object.getOwnPropertyDescriptor(WebSocket.prototype, 'onmessage');
      Object.defineProperty(WebSocket.prototype, 'onmessage', { set(fn) { on.set.call(this, ev => {
        if (typeof ev.data === 'string' && ev.data.includes('"strike"')) for (const m of ev.data.matchAll(/"type":"strike","player":"[^"]*","enemy":"[^"]*"[^{]*\{[^]*?"blocked":(true|false)/g)) { N.strike++; if (m[1] === 'true') N.blocked++; }
        return fn.call(this, ev); }); }, get() { return on.get.call(this); } });
    });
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
      // A clip of fighting, not of a fall: no blow fells the player, and its bar refills. Never above its bar: the server
      // refuses such a pose (pass 223: a bar of 1e6 dropped the player from the server, and no blow of the clip landed).
      setInterval(() => { if (p.alive()) p.hp = p.maxHp; }, 50);
      const take = p.takeHit.bind(p); p.takeHit = (s, from, by) => take({ ...s, damage: Math.min(s.damage, p.hp - 1) }, from, by);
    });
    // UNLOCK=1 (pass 227) fights without the lock-on, as a player who let it go: the camera is the player's own.
    if (process.env.UNLOCK) await page.evaluate(() => { Game.retarget = false; setInterval(() => { if (Game.lock) Game.setLock(null); Game.retarget = false; }, 50); });
    await page.waitForTimeout(2500);
    if (process.env.PROBE) await page.evaluate(R => {
      const P = window.__probe = { frames: 0, inside: 0, byBone: {}, side: 0, out: 0, sideOver: 0, minGap: 99,
        into: 0, intoFront: 0, intoBone: {}, front: 0, drawnGap: 99, simGap: 99, lag: 0, hp: [], mend: 0, struck: 0, overBone: {}, gaps: [], tipAt: {} };
      const w = new THREE.Vector3(), bp = new THREE.Vector3(), pv = [], bv = [];
      let mine = null, mineOf = null;
      const sample = (rig, cap) => { const l = [], weapon = new Set(rig.weaponMeshes || []);
        rig.root.traverse(o => { if (!o.isMesh || !o.geometry?.attributes?.position || o.userData.xray || weapon.has(o) || o.material?.isMeshBasicMaterial) return;
          const n = o.geometry.attributes.position.count, step = Math.max(1, Math.floor(n / cap)), list = [];
          for (let i = 0; i < n; i += step) list.push(i); l.push({ o, list }); });
        return l; };
      const place = (m, i, out) => { if (m.o.isSkinnedMesh) m.o.getVertexPosition(i, out); else out.fromBufferAttribute(m.o.geometry.attributes.position, i); return out.applyMatrix4(m.o.matrixWorld); };
      // (pass 223) The player's own figure inside his: a vertex of the player's (sword left out) whose nearest vertex
      // of his lies within 0.2 m, nearer that vertex's bone than the vertex itself (so under his surface). `front`:
      // the player stands nearer the camera than he does; `intoFront`: those frames with the player inside him.
      // `drawnGap` / `simGap`: the nearest the two drawn figures' roots and the two bodies came; `lag`: the most the
      // drawn boss stood off his body. `hp`: his bar each second (hp / bar, open wound); `struck`: blows this browser
      // thought landed (`net`: claims sent, and the server's answers, the ones that count).
      events.on('strike', d => { if (d.attacker === Game.player && !d.blocked) P.struck++; });
      P.start = performance.now() / 1000; P.ev = [];   // (pass 227) what happened when, beside the clip's own clock
      { const emit = events.emit.bind(events); events.emit = (type, d) => { if (P.ev.length < 400 && !/^(step|tick|pose|sound|frame)/.test(type)) P.ev.push([+(performance.now() / 1000 - P.start).toFixed(2), type, d && d.strike ? Math.round(d.strike.damage || 0) + (d.target === Game.player ? ':me' : '') : '']); return emit(type, d); }; }
      const v = new THREE.Vector3(), boss = () => Game.enemies.find(e => e.alive() && e.isBoss && e.isBoss() && e.rig);
      let meshes = null, of = null;
      const scan = e => {   // a vertex every few of each piece of his figure (skinned: placed by his bones each frame), with its bone
        meshes = []; of = e; const names = new Map(Object.entries(e.rig.bones || {}).map(([k, b]) => [b, k])), weapon = new Set(e.rig.weaponMeshes || []);
        e.rig.root.traverse(o => {
          if (!o.isMesh || !o.geometry?.attributes?.position || o.userData.xray || weapon.has(o) || o.material?.isMeshBasicMaterial) return;   // (pass 223) glows and marks are no body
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
          if (mineOf !== p) { mine = sample(p.rig, 120); mineOf = p; }
          bv.length = 0; for (const m of meshes) { if (!m.o.visible) continue; const bones = m.o.isSkinnedMesh && m.o.geometry.attributes.skinIndex;
            for (const i of m.list) { const q = place(m, i, new THREE.Vector3()); if (q.y > p.y + 2.2) continue;
              q.bone = bones ? m.o.skeleton.bones[bones.getX(i)] : m.o; q.name = m.bone(i); bv.push(q); } }
          let into = null;
          for (const m of mine) { if (!m.o.visible) continue;
            for (const i of m.list) { place(m, i, w); let best = 0.2, nb = null;
              for (const q of bv) { const d = q.distanceTo(w); if (d < best) { best = d; nb = q; } }
              if (nb) { nb.bone.getWorldPosition(bp); if (bp.distanceTo(w) < bp.distanceTo(nb) - 0.02) { into = nb.name; break; } } }
            if (into) break; }
          // The two figures along the line between them: his farthest vertex toward the player within the player's
          // width and height, the player's farthest toward him; `gap` the space left between (below 0: overlapping).
          const dx = e.x - px, dz = e.z - pz, dd = Math.hypot(dx, dz) || 1, ux = dx / dd, uz = dz / dd;
          let hisFront = -9, hisBone = null, myFront = -9;
          for (const q of bv) { const rx = q.x - px, rz = q.z - pz, lat = Math.abs(rx * uz - rz * ux), along = rx * ux + rz * uz;
            if (lat < 0.35 && q.y > p.y + 0.1 && q.y < p.y + 1.6 && dd - along > hisFront) { hisFront = dd - along; hisBone = q.name; } }
          for (const m of mine) { if (!m.o.visible) continue; for (const i of m.list) { place(m, i, w);
            const rx = w.x - px, rz = w.z - pz; if (Math.abs(rx * uz - rz * ux) < 0.35) myFront = Math.max(myFront, rx * ux + rz * uz); } }
          if (hisBone) { const g = dd - hisFront - myFront; P.gapMin = Math.min(P.gapMin ?? 9, g);
            if (g < 0) { P.overlap = (P.overlap || 0) + 1; P.overBone[hisBone] = (P.overBone[hisBone] || 0) + 1; } if (g < 0.1) P.near = (P.near || 0) + 1;
            if (P.frames % 30 === 1) P.gaps.push([+dd.toFixed(2), +hisFront.toFixed(2), +myFront.toFixed(2), e.state]); }
          // His lean: the angle of his hips-to-head line from upright (`tilt`, deg), and what he was doing past 45 deg;
          // `camNear`: the nearest the camera came to the player's chest.
          const B = e.rig.bones || {}, hb = B.head, lb = B.legL, rb = B.legR;   // his hips: between his thighs' roots
          if (hb && lb && rb) { hb.getWorldPosition(w); lb.getWorldPosition(bp); rb.getWorldPosition(v); bp.add(v).multiplyScalar(0.5); const t = Math.acos(Math.min(1, (w.y - bp.y) / Math.max(1e-6, w.distanceTo(bp)))) * 180 / Math.PI;
            if (t > (P.tilt || 0)) P.tilt = +t.toFixed(1);
            if (t > 45) { P.tipped = (P.tipped || 0) + 1; const k = e.state + ':' + (e.attack?.id || '') + '@' + e.stateTime.toFixed(1); if (Object.keys(P.tipAt).length < 12) P.tipAt[k] = +t.toFixed(0); } }
          bp.set(px, p.y + 1.2, pz); P.camNear = Math.min(P.camNear ?? 99, +camera.position.distanceTo(bp).toFixed(2));
          if (camera.position.distanceTo(bp) < 2.5) P.camClose = (P.camClose || 0) + 1;
          // (pass 227) What the reader of pass 223's sheet named: `occluded`, frames where his body stands on the line
          // from the camera to the player's chest (he hides the player, the camera behind his cloak); `camClose` above;
          // `wash`, frames where the hurt edge (the grade's uHurt) is above 0.5, and `hurtOnsets`, its rises (a flash
          // each), with `hurtHz` the most in any one second (AGENTS.md rule 9: under 3); `locked`, frames locked on.
          { const ax = bp.x - camera.position.x, ay = bp.y - camera.position.y, az = bp.z - camera.position.z, L2 = ax * ax + ay * ay + az * az;
            const s = ((e.x - camera.position.x) * ax + (e.y + e.height * 0.5 - camera.position.y) * ay + (e.z - camera.position.z) * az) / L2;
            if (s > 0 && s < 1) { const qx = camera.position.x + ax * s, qy = camera.position.y + ay * s, qz = camera.position.z + az * s;
              if (Math.hypot(qx - e.x, qz - e.z) < (e.bodyRadius ?? e.radius) && qy > e.y && qy < e.y + e.height) { P.occluded = (P.occluded || 0) + 1; P.occRun = (P.occRun || 0) + 1; P.occMax = Math.max(P.occMax || 0, P.occRun); } else P.occRun = 0; } else P.occRun = 0; }
          if (camera.position.distanceTo(bp) < 2.5) { P.closeRun = (P.closeRun || 0) + 1; P.closeMax = Math.max(P.closeMax || 0, P.closeRun); } else P.closeRun = 0;
          if (Game.lock) P.locked = (P.locked || 0) + 1;
          { const h = visuals.passes.grade.uniforms.uHurt.value, now = performance.now() / 1000; P.hurtMax = Math.max(P.hurtMax || 0, +h.toFixed(2));
            if (h > 0.5) P.wash = (P.wash || 0) + 1;
            if (h > (P.lastHurt || 0) + 0.15) { if (!P.rising) { P.hurtOnsets = (P.hurtOnsets || 0) + 1; (P.onsetAt = P.onsetAt || []).push(now); P.onsetAt = P.onsetAt.filter(t => now - t < 1); P.hurtHz = Math.max(P.hurtHz || 0, P.onsetAt.length); } P.rising = true; } else if (h < (P.lastHurt || 0)) P.rising = false;
            P.lastHurt = h;
            const G = visuals.passes.grade.uniforms, fl = G.uFlash.value, t = +(now - P.start).toFixed(2), dim = +(document.getElementById('vignette')?.style.opacity || 0);
            if ((fl > 0.03 || h > 0.1 || dim > 0.1) && (P.line = P.line || []).length < 300) P.line.push([t, +fl.toFixed(2), G.uFlashCol.value.getHexString(), +h.toFixed(2), dim, +G.uSat.value.toFixed(2)]); }
          const cx = camera.position.x, cz = camera.position.z, front = Math.hypot(px - cx, pz - cz) < Math.hypot(e.x - cx, e.z - cz);
          if (front) P.front++;
          if (into) { P.into++; P.intoBone[into] = (P.intoBone[into] || 0) + 1; if (front) P.intoFront++; }
          const rp = p.rig.root.position, re = e.rig.root.position;
          P.drawnGap = Math.min(P.drawnGap, Math.hypot(rp.x - re.x, rp.z - re.z)); P.simGap = Math.min(P.simGap, Math.hypot(px - e.x, pz - e.z));
          P.lag = Math.max(P.lag, Math.hypot(re.x - e.x, re.z - e.z));
          P.mend = Math.max(P.mend, (e.mendPool || 0) / e.def.hp);
          if (P.frames % 60 === 1) P.hp.push([+(e.hp / e.def.hp).toFixed(3), +((e.mendPool || 0) / e.def.hp).toFixed(3)]);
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
      const P = await page.evaluate(() => { const P = window.__probe, f = Math.max(1, P.frames); P.share = +(P.inside / f).toFixed(3);
        P.intoShare = +(P.into / f).toFixed(3); P.frontShare = +(P.front / f).toFixed(3); P.intoFrontShare = +(P.intoFront / f).toFixed(3); P.net = window.__net; P.overlapShare = +((P.overlap || 0) / f).toFixed(3); P.nearShare = +((P.near || 0) / f).toFixed(3); for (const k of ['occluded', 'camClose', 'wash', 'locked']) P[k + 'Share'] = +((P[k] || 0) / f).toFixed(3); P.occMaxS = +((P.occMax || 0) / 60).toFixed(2); P.closeMaxS = +((P.closeMax || 0) / 60).toFixed(2); return P; });
      fs.writeFileSync(process.env.PROBE, JSON.stringify(P, null, 1)); console.log('probe', JSON.stringify(P));
    }
    const video = page.video(); await context.close();
    try {
      execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-ss', from.toFixed(2), '-i', await video.path(), '-t', String(seconds), '-an', '-c:v', 'libx264',
        '-pix_fmt', 'yuv420p', '-crf', '28', '-preset', 'slow', '-movflags', '+faststart', out]);
    } catch (err) {   // (pass 303) an ffmpeg with no H.264 (the Fedora laptop's): keep the raw film and the cut, to encode elsewhere
      if (!/libx264|Unknown encoder/.test(String(err.stderr || err.message))) throw err;
      const raw = out.replace(/\.mp4$/, '.webm'); fs.copyFileSync(await video.path(), raw);
      console.log('no libx264 here: encode with', `ffmpeg -ss ${from.toFixed(2)} -i ${raw} -t ${seconds} -an -c:v libx264 -pix_fmt yuv420p -crf 28 ${out}`);
      process.exitCode = errors.length ? 1 : 0; return;
    }
    if (process.env.PROBE) {   // (pass 227) the picture itself: frames whose middle third (of width and height) reads washed red
      const raw = execFileSync('ffmpeg', ['-loglevel', 'error', '-i', out, '-vf', 'fps=15,crop=iw/3:ih/3,scale=32:18', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'], { maxBuffer: 1 << 28 });
      const n = 32 * 18 * 3, frames = Math.floor(raw.length / n); let red = 0, worst = 0;
      for (let f = 0; f < frames; f++) { let r = 0, g = 0; for (let i = f * n; i < (f + 1) * n; i += 3) { r += raw[i]; g += raw[i + 1]; }
        const k = r / Math.max(1, g); worst = Math.max(worst, k); if (k > 2.2) red++; }
      const P = JSON.parse(fs.readFileSync(process.env.PROBE, 'utf8')); P.redMiddle = +(red / Math.max(1, frames)).toFixed(3); P.redMiddleWorst = +worst.toFixed(2);
      fs.writeFileSync(process.env.PROBE, JSON.stringify(P, null, 1)); console.log('picture', JSON.stringify({ redMiddle: P.redMiddle, redMiddleWorst: P.redMiddleWorst }));
    }
    console.log('clip', out, errors.length ? 'page errors: ' + errors.join(' | ') : 'console clean');
  } finally {
    await browser.close(); try { fs.rmSync(dir, { recursive: true, force: true }); } catch {}   // a video still open must not hide the real error
    app.server.close(); app.close?.();
  }
  process.exit(errors.length ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
