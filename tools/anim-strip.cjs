'use strict';
// A strip of the player's motion for the animation judge (PLAN.md item 3c): the game stepped by hand in an empty arena,
// one frame every `every` steps from a fixed camera, tiled into one JPEG.
//   node tools/anim-strip.cjs <move> <out.jpg> [frames=14] [every=2] [zoom=1] [width=640] [height=480]   (zoom 2: the camera half as far)
// Moves: states (pass 253: one frame of each state at the game's own camera: idle, run (pass 363), stance, the string, heavy, roll, roll attack, parry, clang, finisher), or VIEW=closeBack|closeFront|closeSide for a close camera turned with the body (pass 363), turn (pass 246: the player turned round at the game camera's distance), fight (pass 182: the stance, a strafe, the light string and a heavy, locked on to a boss), dash (a dash to the right across the view), deflect (a blow turned aside, filmed from the sword side),
// finisher (pass 103: three counters on a boss, the third the Finishing Blow, through the game's own camera; `frames`
// spread over the blow, two from each counter before it), boss:<attackId> (pass 111, docs/bosses/system.md: that boss
// attack from wind-up to recovery, filmed from the side at a fixed camera, the player standing in front out of reach,
// `frames` spread over the attack; `every` unused). With CLIP=<file.mp4> every step is also written as a 60 fps clip
// (ffmpeg on PATH). For boss:<attackId> clips (pass 113): REPEAT=<n> plays the attack n times (the strip keeps the first),
// VIEW=game films through the game's own camera behind the player instead of from the side; VIEW=other from his other side, VIEW=front from in front at his hips (pass 357), VIEW=figure his whole body from the front three-quarter (pass 442). HOLD=<s> (pass 115): every
// hit with a `hold` takes it, for exactly that long (0: never), so a delayed wind-up can be filmed the same way twice.
// boss:<attackId>@<bossId> (pass 127) picks the boss when two share an attack id. NEAR=<m> (pass 231): the player stands
// that far in front of him instead, left free (unkillable), so the blows land and what they do to a body shows (a hook's pull). STYLE=<id> (pass 116): drawn in that art style (js/data/styles.js; cel is the game's chosen look).
// One headless Edge, closed at the end; idle priority. Run it under node tools/browser-lock.cjs run <pass> --.
require('../tests/low-priority.cjs');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('../tests/browser.cjs');
const { createServer } = require('../server/index.cjs');

const [move = 'dash', out = '.scratch/strip.jpg', frames = '14', every = '2', zoom = '1', width = '640', height = '480'] = process.argv.slice(2);
const CLIP = process.env.CLIP || '';
const NOVIA = !!process.env.NOVIA;   // NOVIA=1: every key pose's in-between keys left out (a before/after of a `via`)
const STYLE = process.env.STYLE ? `?style=${encodeURIComponent(process.env.STYLE)}` : '';
const TILE = (process.env.TILE || '320x240').split('x').map(Number);   // TILE=<w>x<h> (pass 239): each frame's tile, for a closer look
const SEQ = process.env.SEQ || '';   // SEQ=<attackId> with states (pass 259): instead of the state frames, that blow's first time through the run, every 3rd step from its wind-up to the end of its recovery
const SPAN = process.env.SPAN || '';   // SPAN=hit (pass 346): a boss attack's strip ends with its last hit's follow-through
const REPEAT = Math.max(1, +process.env.REPEAT || 1), VIEW = process.env.VIEW || 'side', HOLD = process.env.HOLD ?? null, NEAR = +process.env.NEAR || 0;

(async () => {
  const app = createServer({ dev: true }); await new Promise(r => app.server.listen(0, '127.0.0.1', r));
  const browser = await chromium.launch({ channel: 'msedge', headless: true });
  try {
    const page = await browser.newPage({ viewport: { width: +width, height: +height } });
    const errors = []; page.on('pageerror', e => errors.push(e.message));
    await page.addInitScript(() => localStorage.setItem('combat-arena-3d.settings', JSON.stringify({ graphics: 'normal', volume: 0 })));
    await page.goto(`http://127.0.0.1:${app.server.address().port}/combat-arena-3d.html${STYLE}#dev`);
    await page.waitForFunction(() => window.__arenaReady, null, { timeout: 120000 });
    await page.addStyleTag({ content: '#fpsCounter{display:none!important}' });   // #dev shows it; players don't see it (pass 183)
    if (process.env.PATCH) await page.evaluate(fs.readFileSync(process.env.PATCH, 'utf8'));   // PATCH=<file.js> (pass 253): run in the page first, to try a pose before writing it
    const data = await page.evaluate(async ([move, frames, every, zoom, clip, novia, repeat, view, hold, near, tile, seq, span]) => {
      const trace = [];
      if (novia) for (const P of Object.values(ATTACK_POSES)) for (const h of P.hits || []) delete h.via;
      const STEP = CONFIG.step; let clock = 0;
      Game.manualClock = true; input.now = () => clock; gamepad.poll = () => {}; gamepad.move = { x: 0, y: 0 };
      let mv = null; Game.moveInput = () => mv ? { x: mv.x, z: mv.z, has: true } : { x: 0, z: 0, has: false };
      input.clear();
      const [bossAttack, bossOnly] = move.startsWith('boss:') ? move.slice(5).split('@') : [null, null];   // boss:<attackId>@<bossId> (pass 127: ids like 'sweep' are shared)
      const bossDef = bossAttack && ENEMY_DEFS.find(d => (!bossOnly || d.id === bossOnly) && d.attacks.some(a => a.id === bossAttack));
      if (bossAttack && !bossDef) throw new Error('no enemy has the attack ' + bossAttack);
      Game.startFight(move === 'finisher' || move === 'fight' || move === 'states' ?'pillagerCaptain' : bossDef ? bossDef.id : 'hollow'); Game.loading = 0;
      if (move !== 'finisher' && move !== 'fight' && move !== 'states' && !bossDef) { for (const e of Game.enemies) e.rig.dispose(); Game.enemies = []; for (const z of Game.zones) z.actors = []; }
      const p = Game.player;
      // (pass 363) VIEW=closeBack|closeFront|closeSide with states: a close camera in the body's frame ([right, up, forward] m, then the
      // point looked at), to see the hands; any other VIEW keeps the game's own camera.
      const STATE_VIEWS = { closeBack: [[-0.9, 1.55, -2.7], [0, 1.0, 0.4]], closeFront: [[-0.8, 1.35, 2.9], [0, 0.95, 0]], closeSide: [[-3.0, 1.3, 0.4], [0, 0.95, 0.4]] };
      const cam = { pos: new THREE.Vector3(), look: new THREE.Vector3() }, at = new THREE.Vector3();
      let aim = () => {};
      // Every step is drawn, as the game draws each frame at 60 Hz: the pose's visual clocks (the deflect's, the
      // landing's, afterimages) run on the drawn frames' time, so drawing only the filmed steps slowed them (pass 102).
      const draw = () => {
        if (move === 'finisher' || (move === 'states' && !STATE_VIEWS[view]) || view === 'game') { Game.render(1, STEP); return; }   // the game's own camera
        if (move === 'states') { const [o, l] = STATE_VIEWS[view], c = Math.cos(p.yaw), s = Math.sin(p.yaw);   // (pass 363) a close view, turned with the body
          cam.pos.set(p.x - o[0] * c + o[2] * s, o[1], p.z + o[0] * s + o[2] * c); cam.look.set(p.x - l[0] * c + l[2] * s, l[1], p.z + l[0] * s + l[2] * c); }
        aim(); at.subVectors(cam.pos, cam.look).divideScalar(zoom).add(cam.look);
        const c = Game.cam; c.prevPos.copy(at); c.pos.copy(at); c.prevLook.copy(cam.look); c.look.copy(cam.look);
        Game.render(1, STEP);
      };
      let seqN = 0, seqDone = false;   // SEQ: steps of that blow filmed so far; done once it has ended
      const step = n => { for (let i = 0; i < n; i++) {
        clock += STEP; Game.update(STEP); draw();
        if (seq && !seqDone) {
          const on = p.state === PS.ATTACK && p.attack && p.attack.id === seq;
          if (on) { if (seqN++ % 3 === 0) shots.push(renderer.domElement.toDataURL('image/jpeg', 0.85)); } else if (seqN) seqDone = true;
        }
      } };
      const shots = [];
      const shoot = () => { if (!seq) shots.push(renderer.domElement.toDataURL('image/jpeg', 0.85)); };
      const press = a => { const code = ACTIONS[a][0]; input.down(code); input.up(code); };
      const film = [];   // every step of the finisher move, for the clip
      // The player at the arena's middle, facing +x, at rest.
      const put = yaw => { p.x = p.px = 0; p.z = p.pz = 0; p.vx = p.vz = 0; p.yaw = p.pyaw = yaw; p.setState(PS.IDLE); };
      if (move === 'dash') {
        // The camera on the sword side and a little behind, following the body like the game's camera (the floor slides by).
        aim = () => { cam.pos.set(p.x - 1.3, 1.5, 4.0); cam.look.set(p.x + 0.4, 0.75, 0); };
        put(Math.PI / 2); step(30); shoot();
        mv = { x: 1, z: 0 }; press('roll');
        for (let i = 1; i < frames; i++) { step(every); shoot(); }
        mv = null;
      } else if (move === 'turn') {
        // (pass 246) a turnaround at the game's own camera distance and height: the camera put where the game's camera
        // sits behind the player at rest, held there, the player turned a step a frame (the judges' cheapest form).
        put(0); for (let i = 0; i < 60; i++) { clock += STEP; Game.update(STEP); Game.render(1, STEP); }
        const off = Game.cam.pos.clone().sub(new THREE.Vector3(p.x, 0, p.z)), lk = Game.cam.look.clone().sub(new THREE.Vector3(p.x, 0, p.z));
        aim = () => { cam.pos.set(p.x + off.x, off.y, p.z + off.z); cam.look.set(p.x + lk.x, lk.y, p.z + lk.z); };
        for (let i = 0; i < frames; i++) { const y = Math.PI + i * 2 * Math.PI / frames; p.yaw = p.pyaw = y; step(every); p.yaw = p.pyaw = y; draw(); shoot(); }
      } else if (move === 'deflect') {
        cam.pos.set(2.4, 1.7, 3.2); cam.look.set(0, 1.0, 0);
        put(Math.PI / 2); step(30);
        input.down(ACTIONS.block[0]); step(3); shoot();
        p.deflectedBlow = { enemy: null, key: 'strip' };
        for (let i = 1; i < frames; i++) { if (i === 4) input.up(ACTIONS.block[0]); step(every); shoot(); }
      } else if (move === 'finisher') {
        // A boss held still between counters, the player in front of it; each counter opened by a deflect, then pressed.
        const e = Game.duel || Game.enemies[0];
        p.maxHp = p.hp = 1e6;
        Game.setLock(e);
        const place = () => {
          const d = e.radius + p.radius + 0.6;
          p.x = p.px = e.x + Math.sin(e.yaw) * d; p.z = p.pz = e.z + Math.cos(e.yaw) * d; p.vx = p.vz = p.kx = p.kz = 0;
          p.yaw = p.pyaw = Math.atan2(e.x - p.x, e.z - p.z);
        };
        const counter = n => { delete e.update; e.hitbox = null; e.setState(ES.PARRIED); place(); p.openCounter(1, 'deflect', e); step(1); press('light'); };
        const roll = (n, keep) => { for (let i = 0; i < n; i++) {
          step(1);
          const shot = clip || (keep && keep(i)) ? renderer.domElement.toDataURL('image/jpeg', 0.85) : null;
          if (clip) film.push(shot);
          if (keep && keep(i)) shots.push(shot);
        } };
        e.update = function () {}; place(); step(60);
        for (let c = 0; c < 2; c++) {
          counter(c); roll(54, i => i === 8 || i === 30);
          e.update = function () {}; roll(40);   // held still (its AI off) past the striker's rest
        }
        counter(2);
        const blowSteps = 90;   // 1.5 s: the whole blow and its held pose
        const pick = new Set(Array.from({ length: frames }, (_, k) => Math.round(k * (blowSteps - 1) / Math.max(1, frames - 1))));
        roll(blowSteps, i => pick.has(i));
        roll(30);
      } else if (move === 'states') {
        // (pass 253) one frame of every state the weapons must read in, through the game's own camera behind the player:
        // idle with no foe near, the stance locked on, each light of the string at its blow, the heavy, mid-roll, an
        // attack out of a roll, the parry held, the parry's clang and the string's last finisher. `frames`/`every` unused.
        const e = Game.duel || Game.enemies[0];
        p.maxHp = p.hp = 1e6; e.update = function () {}; e.yaw = -Math.PI / 2;
        const far = () => { e.x = e.px = 40; e.z = e.pz = 0; }, near = () => { e.x = e.px = 5; e.z = e.pz = 0; };
        const settle = n => { for (let i = 0; i < n; i++) { p.x = p.px = 0; p.z = p.pz = 0; p.vx = p.vz = 0; p.yaw = p.pyaw = Math.PI / 2; step(1); } };
        // What a player sees of each: the share of the blade's pixels the body leaves in view at this camera (drawn flat
        // into a small target, alone and then with the whole body in front), printed per frame. (pass 363: the pot-lid's
        // share went with the lid.)
        const RW = renderer.domElement.width, RH = renderer.domElement.height, rt = new THREE.WebGLRenderTarget(RW, RH), px = new Uint8Array(RW * RH * 4), flat = c => new THREE.MeshBasicMaterial({ color: c });
        const ids = { blade: flat(0x00ff00), body: flat(0x0000ff) };
        const seen = [];
        const measure = label => {
          const r = p.rig, meshes = []; r.root.traverse(o => { if (o.isMesh || o.isSprite || o.isPoints || o.isLine) meshes.push([o, o.material, o.visible]); });
          const blade = r.weaponSlotMeshes && r.weaponSlotMeshes.blade;
          const count = only => {
            for (const [o, , v] of meshes) { o.visible = v && o.isSkinnedMesh && (!only || o === only); o.material = o === blade ? ids.blade : ids.body; }
            const clr = renderer.getClearColor(new THREE.Color()), ca = renderer.getClearAlpha();
            renderer.setRenderTarget(rt); renderer.setClearColor(0x000000, 1); renderer.clear(); renderer.render(r.root, camera);
            renderer.readRenderTargetPixels(rt, 0, 0, RW, RH, px); renderer.setRenderTarget(null); renderer.setClearColor(clr, ca);
            let b = 0; for (let i = 0; i < px.length; i += 4) if (px[i + 1] > 200 && px[i] < 60) b++;
            return b;
          };
          const b0 = blade ? count(blade) : 0, b1 = count(null);
          for (const [o, m, v] of meshes) { o.material = m; o.visible = v; }
          return { label, blade: b0 ? b1 / b0 : 0, bladePx: b1, bladeAll: b0 };
        };
        const snap = label => { shoot(); seen.push(measure(label)); };
        // An attack: on to its first active span, measured every step of it (the mean), shot at its middle.
        const atBlow = (from, label) => {
          for (let i = 0; i < 120; i++) {
            const tl = p.state === PS.ATTACK && p.attack && attackTimeline(p.attack, p.attackT);
            if (tl && tl.phase === PHASE.ACTIVE && (!from || p.attack.id !== from)) break;
            step(1);
          }
          const id = p.attack ? p.attack.id : null, tl = p.attack && attackTimeline(p.attack, p.attackT);
          const n = tl ? Math.max(1, Math.round(p.attack.hits[tl.hitIndex].active / STEP)) : 1, rows = [];
          for (let j = 0; j < n; j++) { step(1); rows.push(measure(label ? label + ':' + id : id)); if (j === n >> 1) shoot(); }
          const mean = k => rows.reduce((t, r) => t + r[k], 0) / rows.length;
          seen.push({ label: label ? label + ':' + id : id, blade: mean('blade'), bladePx: Math.round(mean('bladePx')), bladeAll: Math.round(mean('bladeAll')) });
          return id;
        };
        far(); put(Math.PI / 2); settle(90); snap('idle');
        mv = { x: 1, z: 0 }; for (let i = 0; i < 40; i++) { p.z = p.pz = 0; step(1); } snap('run'); mv = null; settle(40);   // (pass 363) the run, away from the foe
        near(); Game.setLock(e); settle(60); snap('stance');
        let was = null;
        for (let k = 0; k < 4; k++) { press('light'); was = atBlow(was); }
        settle(70); press('heavy'); atBlow(null); settle(80);
        mv = { x: 0, z: -1 }; press('roll'); step(Math.round(CONFIG.player.rollTime * 0.45 / STEP)); snap('roll');
        press('light'); atBlow(null, 'roll+light'); mv = null; settle(80);
        input.down(ACTIONS.block[0]); step(4); snap('parry');
        p.deflectedBlow = { enemy: null, key: 'states' }; step(4); snap('clang'); input.up(ACTIONS.block[0]); settle(60);
        for (let k = 0; k < 4; k++) { press('light'); was = atBlow(was); }
        press('heavy'); atBlow(was, 'finisher');
        for (const r of seen) trace.push(`${r.label.padEnd(20)} blade ${(r.blade * 100).toFixed(0).padStart(3)}% (${r.bladePx}/${r.bladeAll} px)`);
      } else if (move === 'fight') {
        // (pass 182, PLAN Now 5a) the player's fighting body: locked on to a boss held still 6 m ahead, the stance at
        // rest, a strafe, the light string and a heavy, filmed from its side, the boss off to the right.
        const e = Game.duel || Game.enemies[0];
        p.maxHp = p.hp = 1e6; e.update = function () {};
        e.x = e.px = 6; e.z = e.pz = 0; e.yaw = -Math.PI / 2;
        put(Math.PI / 2); Game.setLock(e);
        aim = () => { cam.pos.set(p.x - 0.4, 1.45, p.z + 3.9); cam.look.set(p.x + 0.4, 0.85, p.z); };
        const plan = { 60: 'light', 84: 'light', 108: 'light', 150: 'heavy' }, total = 230, strafe = [20, 45];
        const pick = new Set(Array.from({ length: frames }, (_, j) => 10 + Math.round(j * (total - 11) / Math.max(1, frames - 1))));
        for (let i = 0; i < total; i++) {
          mv = i >= strafe[0] && i < strafe[1] ? { x: 0, z: -1 } : null;
          if (plan[i]) press(plan[i]);
          step(1); p.yaw = p.pyaw = Math.atan2(e.x - p.x, e.z - p.z);
          const keep = pick.has(i), shot = clip || keep ? renderer.domElement.toDataURL('image/jpeg', 0.85) : null;
          if (clip) film.push(shot);
          if (keep) shots.push(shot);
          trace.push(`${i} ${p.state} ${p.attack ? p.attack.id : ''}`);
        }
        mv = null;
      } else if (bossDef) {
        // The boss at the middle facing +x, the player in front of it beyond the attack's reach (it tracks them), the
        // camera square to its side. Its AI held while it settles; then the attack, every step drawn, `frames` of it kept.
        const e = Game.duel || Game.enemies[0], a = e.attackById(bossAttack);
        // (pass 145) an attack only a later phase makes is filmed in that phase: its name, its glow, its cast-off weapon
        const inPhase = (e.phaseIds || []).findIndex(id => (e.baseDef.phases[id].attacks || []).includes(bossAttack));
        if (inPhase > 0 && !(e.baseDef.phases[e.phaseIds[0]].attacks || []).includes(bossAttack)) e.enterPhase(inPhase);
        p.maxHp = p.hp = 1e6;
        const k = Math.max(1, e.def.scale || 1), far = view === 'figure' ? -40 : near || (a.range || 3) + (a.lunge || 0) + (view === 'game' ? 2 : 4);   // the game's camera: nearer, as a player stands
        e.x = e.px = 0; e.z = e.pz = 0; e.yaw = Math.PI / 2;
        p.x = p.px = far; p.z = p.pz = 0; p.yaw = p.pyaw = -Math.PI / 2; p.vx = p.vz = 0;
        const sz = view === 'other' ? -1 : 1;   // (pass 243) VIEW=other: from his other side (his left hand's: Brann's hook), the player on the left
        aim = () => { cam.pos.set(e.x + 1.2 * k, 1.7 * k, 7.5 * k * sz); cam.look.set(e.x + 1.2 * k, 1.1 * k, e.z); };
        // (pass 357) VIEW=front: from in front of him and a little to his left, at his hips, framing his legs (a tabard over the shins)
        if (view === 'front') aim = () => { cam.pos.set(e.x + 5.5 * k, 1.0 * k, e.z + 2.6 * k); cam.look.set(e.x, 0.8 * k, e.z); };
        // (pass 442) VIEW=figure: his whole body from the front three-quarter at eye level, the player far off out of frame:
        // the still a figure's blind judge sees (docs/bosses/figure-method.md; frames=1 is his stance as the attack begins)
        // (pass 452) a stature's longer legs (rig.hipY over the skeleton's 0.95) make him taller: the camera steps back to keep the whole body
        const tall = view === 'figure' ? k * (1 + Math.max(0, ((e.rig && e.rig.hipY) || 0.95) - 0.95) / 2.1) : k;
        if (view === 'figure') aim = () => { cam.pos.set(e.x + 2.5 * tall, 1.2 * tall, e.z + 1.45 * tall); cam.look.set(e.x, 1.02 * tall, e.z); };
        // (pass 136) the attack itself, not what it breaks off into: the player stands beyond reach, past a hit's `abort`
        // distance, so the Gate Drop turned into Shoulder the Gate mid-wind-up (its red halo going blue, judge bars-1)
        for (const h of a.hits) if (h.abort) h.abort = { ...h.abort, beyond: Infinity };
        let held = 0;
        if (hold !== null) for (const h of a.hits) if (h.hold) { h.hold = { ...h.hold, chance: +hold > 0 ? 1 : 0, time: [+hold, +hold] }; held += +hold; }
        // SPAN=hit (pass 346): the tell and the hit only, from the wind-up's start to the end of the last hit's follow-through
        const total = Math.round((phaseSpan(a, 'recovery', a.hits.length - 1)[0] + (span === 'hit' ? 0 : a.recovery) + held) / STEP) + 6;
        const pick = new Set(Array.from({ length: frames }, (_, j) => Math.round(j * (total - 1) / Math.max(1, frames - 1))));
        for (let n = 0; n < repeat; n++) {
          e.update = function () {}; step(view === 'game' && !n ? 120 : 40); delete e.update;   // the game's camera settles behind the player first
          if (clip && n) for (let i = 0; i < 20; i++) { e.update = function () {}; step(1); delete e.update; film.push(renderer.domElement.toDataURL('image/jpeg', 0.85)); }
          e.x = e.px = 0; e.z = e.pz = 0;
          if (near) { p.x = p.px = far; p.z = p.pz = 0; p.vx = p.vz = 0; p.hp = p.maxHp; p.setState(PS.IDLE); }
          if (view !== 'figure') e.beginAttack(a);   // (pass 442) the figure stands at rest: no tell on the blade
          for (let i = 0; i < total; i++) {
            if (!near) { p.x = p.px = far; p.z = p.pz = 0; p.vx = p.vz = 0; }   // the player stays put, out of reach
            if (view === 'game') p.yaw = p.pyaw = Math.atan2(e.x - p.x, e.z - p.z);
            if (view === 'figure') e.update = function () {};   // (pass 442) the figure holds still: his AI never turns or walks him
            step(1);
            if (view === 'figure') delete e.update;
            const keep = !n && pick.has(i), shot = clip || keep ? renderer.domElement.toDataURL('image/jpeg', 0.85) : null;
            if (clip) film.push(shot);
            if (keep) shots.push(shot);
            trace.push(`${n} ${i} ${e.state} ${e.stateTime.toFixed(3)} ${e.holdLeft}`);
          }
        }
      } else throw new Error('unknown move ' + move);
      // Tile: one row, each frame cropped to the middle and numbered.
      const imgs = await Promise.all(shots.map(src => new Promise(ok => { const im = new Image(); im.onload = () => ok(im); im.src = src; })));
      const [W, H] = tile, cols = Math.min(imgs.length, 7), rows = Math.ceil(imgs.length / cols);
      const cv = document.createElement('canvas'); cv.width = W * cols; cv.height = H * rows;
      const g = cv.getContext('2d');
      imgs.forEach((im, i) => {
        const sx = 0, sw = im.width;
        const scale = Math.min(W / sw, H / im.height), dw = sw * scale, dh = im.height * scale;
        g.fillStyle = '#000'; g.fillRect((i % cols) * W, Math.floor(i / cols) * H, W, H);
        g.drawImage(im, sx, 0, sw, im.height, (i % cols) * W + (W - dw) / 2, Math.floor(i / cols) * H + (H - dh) / 2, dw, dh);
        g.fillStyle = '#ff0'; g.font = '16px sans-serif'; g.fillText(String(i), (i % cols) * W + 4, Math.floor(i / cols) * H + 18);
      });
      return { strip: cv.toDataURL('image/jpeg', 0.82), film, trace };
    }, [move, +frames, +every, +zoom, !!CLIP, NOVIA, REPEAT, VIEW, HOLD, NEAR, TILE, SEQ, SPAN]);
    if (process.env.TRACE || move === 'states') console.log(data.trace.join('\n'));   // TRACE=1: the boss's state each step
    fs.mkdirSync(path.dirname(path.resolve(out)), { recursive: true });
    fs.writeFileSync(out, Buffer.from(data.strip.split(',')[1], 'base64'));
    if (CLIP && data.film.length) {   // the clip: every step at 60 fps
      const dir = fs.mkdtempSync(path.join(require('node:os').tmpdir(), 'anim-strip-'));
      data.film.forEach((src, i) => fs.writeFileSync(path.join(dir, `f${String(i).padStart(4, '0')}.jpg`), Buffer.from(src.split(',')[1], 'base64')));
      require('node:child_process').execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', '60', '-i', path.join(dir, 'f%04d.jpg'), '-vf', 'pad=ceil(iw/2)*2:ceil(ih/2)*2',
        '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '20', CLIP]);
      fs.rmSync(dir, { recursive: true, force: true });
      console.log('wrote', CLIP, `(${data.film.length} frames)`);
    }
    if (errors.length) console.log('page errors:\n  ' + errors.join('\n  '));
    console.log('wrote', out);
  } finally { await browser.close(); await app.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
