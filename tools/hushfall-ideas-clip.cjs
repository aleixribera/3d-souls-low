'use strict';
// Hushfall's three foe ideas, seen (pass 402; docs/islands/hushfall/sheet.md "Foes", js/data/hushfall-kinds.js): each
// played at the game camera on its own pillar, the game stepped by hand at 60 Hz, the player's body made unkillable so
// the clip runs its whole length. Clips at 30 fps into docs/scorecard/now/hushfall-<idea>.mp4, a still of the moment as
// hushfall-<idea>.jpg, and a log of what happened. Exit 1 unless each idea did what the sheet says.
//   echo     the shore's Echo: two lights landed, then a heavy; each time he gives the string back (two staff blows,
//            then a heavy), mimed slowly first
//   bells    the Carillon on the Belfry Rock: heavies from behind (straight behind, then each side) cut three bells off
//            his back; each falls and rolls into the sea and its move is gone
//   pincer   the gate's two Temple Dogs across the player: both stop, crouch and leap at once; he rolls forward through
//   node tools/browser-lock.cjs run <pass> -- node tools/hushfall-ideas-clip.cjs [echo|bells|pincer ...] [--no-clip]
require('../tests/low-priority.cjs');
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const { chromium } = require('../tests/browser.cjs');
const { createServer } = require('../server/index.cjs');

const root = path.join(__dirname, '..'), out = path.join(root, 'docs', 'scorecard', 'now');
const clip = !process.argv.includes('--no-clip');
const ideas = process.argv.slice(2).filter(a => !a.startsWith('--'));
const IDEAS = ideas.length ? ideas : ['echo', 'bells', 'pincer'];
const SPOT = { echo: 'shore', bells: 'belfry', pincer: 'gate' };

// In the page: the idea's fight alone, its foes awake round the player. Returns what the script needs each step.
function setupIdea(idea, spot) {
  if (storyCutscene.active) storyCutscene.stop();
  Game.manualClock = true;
  const L = Game.level, S = L.spots.find(s => s.id === spot), zid = L.gated[L.spots.indexOf(S)].id, zone = Game.zones.find(z => z.id === zid);
  for (const z of Game.zones.slice(0, -1)) if (z.id !== zid) { for (const a of z.actors) if (a.alive()) { a.hp = 0; a.die(); } z.beaten = true; }
  for (let i = 0; i < 30; i++) Game.update(CONFIG.step);
  const p = Game.player, foes = zone.actors.filter(e => e.alive());
  const cx = S.at[0], cz = S.at[1], fy = world.floorY(cx, cz, (S.y ?? 10) + 2);
  const put = (b, x, z, yaw) => { b.x = b.px = x; b.z = b.pz = z; b.y = b.py = world.floorY(x, z, fy + 2); b.vx = b.vz = 0; if (yaw !== undefined) b.yaw = b.pyaw = yaw; };
  p.hp = p.maxHp = 1e6;
  const W = window.__hc = { idea, foes, log: [], events: [], cut: [], p, i: 0 };
  events.on('foeMimic', d => W.events.push({ t: W.i, kind: 'mimic', attack: d.attack.id }));
  events.on('bellCut', d => W.events.push({ t: W.i, kind: 'cut', attack: d.attack }));
  events.on('attackStart', d => { if (d.enemy && d.attack && /^(dogPincer|echo|car)/.test(d.attack.id)) W.events.push({ t: W.i, kind: 'start', who: foes.indexOf(d.enemy), attack: d.attack.id }); });
  if (idea === 'echo') {
    const E = foes[0]; put(E, cx, cz + 2); put(p, cx, cz - 0.6, 0); E.yaw = Math.PI; E.hp = E.maxHp = 1e5; E.wake(p);
    Game.cam.yaw = -Math.PI / 2 - 0.5;
  } else if (idea === 'bells') {
    const K = foes[0]; put(K, cx, cz); K.yaw = 0; K.hp = K.maxHp = 1e5; K.wake(p); put(p, cx, cz - 3, 0);
    Game.cam.yaw = Math.PI + 0.7;
  } else {
    put(p, cx, cz, 0);
    foes.forEach((d, k) => { const a = k ? Math.PI / 2 : -Math.PI / 2; put(d, cx + Math.sin(a) * 5.5, cz + Math.cos(a) * 5.5, a + Math.PI); d.hp = d.maxHp = 1e5; d.wake(p); });
    Game.cam.yaw = Math.PI + 0.25;
  }
  Game.update(CONFIG.step); Game.updateCamera(0, true);
  window.__mi0 = window.__mi0 || Game.moveInput;
  Game.moveInput = () => (W.move ? { x: W.move[0], z: W.move[1], has: true } : { x: 0, z: 0, has: false });
  return { foes: foes.map(e => e.baseDef.id) };
}

// In the page: `n` steps of the idea's script from step `s`.
function stepIdea(s, n) {
  const W = window.__hc, p = W.p, L = ACTIONS.light[0], H = ACTIONS.heavy[0], R = ACTIONS.roll[0];
  for (let i = s; i < s + n; i++) {
    W.i = i; input.tick(CONFIG.step);
    const press = (a, at) => { if (i === at) input.down(a); else if (i === at + 2) input.up(a); };
    const face = e => { p.yaw = p.pyaw = Math.atan2(e.x - p.x, e.z - p.z); };
    if (W.idea === 'echo') {
      const E = W.foes[0];
      // two lights landed at 0.5 s and 0.95 s; then still until he has given them back; a heavy at 6 s, then still
      if (i === 0 || i === 560) E.cooldown = 3;   // he holds his own blows till the string is in (the clip shows the replay, not a trade)
      if (i === 30 || i === 57 || i === 600) face(E);
      press(L, 30); press(L, 57); press(H, 600);
      if (E.hp < 1e5) E.hp = E.maxHp;
    } else if (W.idea === 'bells') {
      const K = W.foes[0];
      // three heavies from behind: straight behind, behind his +x side, behind his -x side, each as he reels (a broken guard)
      const plan = [[60, 0], [260, 0.7], [460, -0.7]];
      for (const [at, side] of plan) {
        if (i === at - 40) { K.setState(ES.STAGGER); K.vx = K.vz = 0; const b = K.yaw + Math.PI + side, x = K.x + Math.sin(b) * 2.6, z = K.z + Math.cos(b) * 2.6;
          p.x = p.px = x; p.z = p.pz = z; p.vx = p.vz = 0; face(K); }
        if (i > at - 40 && i < at + 40 && K.state === ES.STAGGER) K.stateTime = Math.min(K.stateTime, 0.3);   // he reels till the blow is in
        if (i === at - 30) face(K);
        press(H, at - 30);
      }
      if (K.hp < 1e5) K.hp = K.maxHp;
    } else {
      // the dogs circle; when both are winding up their Pincer, roll forward (across their line)
      const winding = W.foes.filter(d => d.state === ES.WINDUP && d.attack && d.attack.id === 'dogPincer');
      if (W.rollAt === undefined && winding.length === 2 && winding.every(d => d.stateTime > 0.35)) {
        W.rollAt = i; const a = W.foes[0], b = W.foes[1], dx = b.x - a.x, dz = b.z - a.z, k = Math.hypot(dx, dz) || 1;
        W.move = [-dz / k, dx / k]; p.yaw = p.pyaw = Math.atan2(W.move[0], W.move[1]);
        input.down(R);
      } else if (W.rollAt !== undefined && i === W.rollAt + 2) input.up(R);
      if (W.rollAt !== undefined && i > W.rollAt + 30) W.move = null;
      for (const d of W.foes) if (d.hp < 1e5) d.hp = d.maxHp;
    }
    Game.update(CONFIG.step); if (storyCutscene.active) storyCutscene.stop();
    if (Game.player !== p) { W.respawned = (W.respawned || 0) + 1; W.log.push(`${(i / 60).toFixed(1)}s RESPAWNED (was at ${p.x.toFixed(1)}, ${p.y.toFixed(1)}, ${p.z.toFixed(1)} hp ${p.hp})`); }
    if (i % 30 === 0) W.log.push(`${(i / 60).toFixed(1)}s p:${p.state}/${p.attack ? p.attack.id : ''} d${Math.hypot(W.foes[0].x - p.x, W.foes[0].z - p.z).toFixed(1)} fed:${W.foes[0].fed ? W.foes[0].fed.answer : '-'} struck:${W.foes[0].struckTime.toFixed(1)} ${W.foes.map(e => `${e.baseDef.id}:${e.state}${e.attack && e.state !== 'chase' ? '/' + e.attack.id : ''}`).join(' ')}`);
  }
  return { events: W.events.length, last: W.events[W.events.length - 1] || null, rollAt: W.rollAt };
}

(async () => {
  const app = createServer({ dev: true }); await new Promise(r => app.server.listen(0, '127.0.0.1', r));
  const url = `http://127.0.0.1:${app.server.address().port}/combat-arena-3d.html#dev`;
  const browser = await chromium.launch({ ...(process.platform === 'win32' ? { channel: 'msedge' } : {}), headless: true });
  const page = await (await browser.newContext({ viewport: { width: 1280, height: 720 } })).newPage(), errors = [];
  page.on('pageerror', e => errors.push(e.message.slice(0, 200)));
  page.on('console', m => { if (m.type() === 'error' && !/ERR_FAILED|favicon/.test(m.text())) errors.push('console: ' + m.text().slice(0, 200)); });
  await page.addInitScript(() => {
    localStorage.setItem('combat-arena-3d.settings', JSON.stringify({ graphics: 'normal', volume: 0, lessons: false }));
    localStorage.setItem('combatArena.showcase', JSON.stringify({ seen: '9.9.9', at: Date.now() }));
    localStorage.setItem('combatArena.sparring', JSON.stringify({ seen: true, done: true }));
  });
  await page.goto(url); await page.waitForFunction(() => window.__arenaReady, null, { timeout: 120000 });
  await page.evaluate(() => { if (typeof showcase !== 'undefined' && showcase.running) showcase.stop(); });
  await page.addStyleTag({ content: '#storyCut,#lesson,.world-hint,#controlsTips,#fpsCounter{display:none!important}' });
  const fails = [];
  for (const idea of IDEAS) {
    await page.evaluate(() => { Game.manualClock = false; storyRun.draft('hushfall'); });
    await page.waitForFunction(() => Game.level && Game.level.id === 'hushfall' && Game.loading <= 0 && !Game.pendingLoad, null, { timeout: 90000 });
    await page.waitForTimeout(1500);
    const setup = await page.evaluate(setupIdea.toString().replace(/^function setupIdea/, '(function') + `)(${JSON.stringify(idea)}, ${JSON.stringify(SPOT[idea])})`);
    console.log(`${idea}: ${JSON.stringify(setup)}`);
    const frames = fs.mkdtempSync(path.join(root, '.scratch', `hfclip-${idea}-`)); let nf = 0, still = false;
    const stepSrc = stepIdea.toString().replace(/^function stepIdea/, '(function');
    const length = { echo: 60 * 15, bells: 60 * 11, pincer: 60 * 16 }[idea];
    let s = 0, r = null, endAt = null;
    while (s < length && (endAt === null || s < endAt)) {
      r = await page.evaluate(`${stepSrc})(${s}, 2)`);
      s += 2;
      if (clip) { await page.evaluate(() => Game.render(1, CONFIG.step)); await page.screenshot({ path: path.join(frames, `f${String(nf++).padStart(5, '0')}.jpg`), type: 'jpeg', quality: 85 }); }
      const ev = await page.evaluate(() => window.__hc.events);
      const key = idea === 'echo' ? ev.find(e => e.kind === 'mimic' && e.attack === 'echoHeavy') : idea === 'bells' ? ev.filter(e => e.kind === 'cut')[1] : (r.rollAt !== undefined ? { t: r.rollAt } : null);
      if (clip && key && !still && s >= key.t + (idea === 'pincer' ? 6 : 40)) { still = true; await page.screenshot({ path: path.join(out, `hushfall-${idea}.jpg`), type: 'jpeg', quality: 84 }); }
      if (idea === 'pincer' && r.rollAt !== undefined && endAt === null) endAt = r.rollAt + 180;
    }
    const res = await page.evaluate(() => { const W = window.__hc; input.up(ACTIONS.light[0]); input.up(ACTIONS.heavy[0]); input.up(ACTIONS.roll[0]); Game.moveInput = window.__mi0;
      return { events: W.events, log: W.log, cut: W.foes[0].cut ? W.foes[0].cut.slice() : [], hidden: W.foes[0].rig && W.foes[0].rig.slotMeshes ? Object.entries(W.foes[0].rig.slotMeshes).filter(([k, m]) => /^bell[A-E]$/.test(k) && !m.visible).map(([k]) => k) : [],
        loose: typeof bellView !== 'undefined' ? bellView.loose().length : 0, playerHurt: W.p.maxHp - W.p.hp }; });
    console.log(res.log.join('\n'));
    console.log(`${idea} events: ${res.events.map(e => `${(e.t / 60).toFixed(2)}s ${e.kind} ${e.attack}${e.who !== undefined ? '#' + e.who : ''}`).join(', ')}`);
    if (idea === 'echo') {
      const m = res.events.filter(e => e.kind === 'mimic').map(e => e.attack);
      if (m[0] !== 'echoTwo') fails.push(`echo: two lights came back as ${m[0] || 'nothing'}`);
      if (!m.includes('echoHeavy')) fails.push('echo: the heavy never came back');
      console.log(`echo: given back ${m.join(', ')}`);
    } else if (idea === 'bells') {
      if (res.cut.length < 3) fails.push(`bells: ${res.cut.length} cut of 3`);
      if (res.hidden.length !== res.cut.length) fails.push(`bells: ${res.hidden.length} hidden on his back for ${res.cut.length} cut`);
      if (res.loose < res.cut.length) fails.push(`bells: ${res.loose} loose bells drawn for ${res.cut.length} cut`);
      const used = res.events.filter(e => e.kind === 'start' && res.cut.includes(e.attack) && e.t > res.events.find(c => c.kind === 'cut' && c.attack === e.attack).t);
      if (used.length) fails.push(`bells: a cut move came back (${used.map(e => e.attack)})`);
      console.log(`bells: cut ${res.cut.join(', ')}; hidden ${res.hidden.join(', ')}`);
    } else {
      const st = res.events.filter(e => e.kind === 'start' && e.attack === 'dogPincer');
      const pair = st.find((e, k) => st.some((f, j) => j !== k && f.who !== e.who && Math.abs(f.t - e.t) <= 3));
      if (!pair) fails.push(`pincer: the two never leapt together (${st.map(e => e.who + '@' + e.t)})`);
      console.log(`pincer: starts ${st.map(e => `#${e.who} at ${(e.t / 60).toFixed(2)} s`).join(', ')}`);
    }
    if (clip) {
      const mp4 = path.join(out, `hushfall-${idea}.mp4`);
      execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', '30', '-i', path.join(frames, 'f%05d.jpg'), '-an', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '26', '-preset', 'slow', '-movflags', '+faststart', mp4]);
      console.log(`clip ${path.relative(root, mp4)}: ${nf} frames (${(nf / 30).toFixed(1)} s)`);
    }
    fs.rmSync(frames, { recursive: true, force: true });
  }
  await browser.close(); app.server.close();
  if (errors.length) fails.push('page errors: ' + errors.join(' | '));
  console.log(fails.length ? `FAIL: ${fails.join('; ')}` : `ok: ${IDEAS.join(', ')}`);
  process.exit(fails.length ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
