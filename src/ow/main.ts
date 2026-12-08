// The Open World mode's page (open-world.html): the sea, its islands, the ship and the fights, drawn from the
// simulation that runs in a Worker (src/ow/sim/worker.ts). Built from scratch (docs/open-world/PLAN.md): nothing from
// src/game. It reads the shared, reviewed systems only: the bind table, the camera rig, island streaming.
//
// Each frame: read the controls, post them to the Worker with the time passed, draw the newest snapshot the Worker sent
// back. The Worker owns every rule; this file only draws and listens.
import * as THREE from 'three';
import { FILES } from './data/files.ts';
import { loadData } from './sim/data.ts';
import { FS, PS, SIGN, OBJ, HEAD, FOE_STRIDE, PROJ_STRIDE, MAX_PROJ, HERO_STRIDE, freshSave, type Save, type WorldEvent } from './sim/world.ts';
import { RemoteSim } from './net.ts';
import type { FoeBuild } from './sim/foes.ts';
import { heightAt, wallPush } from './sim/island.ts';
import { levelOf, pointsLeft, cannotLearn, cannotUpgrade } from './sim/progress.ts';
import { loadPack } from './view/pack.ts';
import { Figures, ACT, type Look } from './view/figures.ts';
import { Islands, makeSea, makeSky, makeStorm } from './view/islands.ts';
import { Grass } from './view/grass.ts';
import { Sparks } from './view/sparks.ts';
import { Sfx } from './view/sfx.ts';
import { Controls } from './view/input.ts';
import { Hud } from './view/hud.ts';
import { CameraRig, type CamBody } from '../systems/camera/rig.ts';

declare global { interface Window { __ow?: Record<string, unknown> } }

const SAVE_KEY = 'combat-arena-3d.open-world.v1';
const t0 = performance.now();
const params = new URLSearchParams(location.search);
const ow: Record<string, unknown> = { ready: false, frames: [] as number[] };
window.__ow = ow;

function loadSave(): Save | null {
  if (params.has('fresh')) return null;
  try { const s = JSON.parse(localStorage.getItem(SAVE_KEY) || 'null'); return s && s.v === 1 ? s : null; } catch { return null; }
}
function writeSave(s: Save): void { try { localStorage.setItem(SAVE_KEY, JSON.stringify(s)); } catch { /* storage full or blocked: the run goes on */ } }

async function main(): Promise<void> {
  const d = loadData(FILES);
  const geoms = await loadPack(new URL('./', location.href));
  const canvas = document.getElementById('ow-view') as HTMLCanvasElement;
  const quality = params.get('quality') || 'normal';
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: quality !== 'low', powerPreference: 'high-performance' });
  renderer.setPixelRatio(quality === 'high' ? Math.min(2, devicePixelRatio) : 1);
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
  // sun shadows round the player on Normal and High (one 2048 map that follows the player)
  const shadows = quality !== 'low';
  if (shadows) { renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; }
  const scene = new THREE.Scene();
  const haze = new THREE.Color(0xc9dde3);
  scene.fog = new THREE.Fog(haze, 160, 1500);
  scene.add(makeSky(haze));
  scene.add(new THREE.HemisphereLight(0xcfe6ff, 0x6b5a3a, 1.25));
  const sun = new THREE.DirectionalLight(0xffe2b8, 3.0);
  const SUN = new THREE.Vector3(-0.55, 0.75, 0.38).normalize();
  if (shadows) {
    sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
    const c = sun.shadow.camera; c.left = c.bottom = -45; c.right = c.top = 45; c.near = 1; c.far = 260;
    sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.6;
  }
  scene.add(sun, sun.target);
  const camera = new THREE.PerspectiveCamera(60, 1, 0.3, 4000);
  const resize = () => { renderer.setSize(innerWidth, innerHeight, false); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); };
  addEventListener('resize', resize); resize();

  const figures = new Figures(scene, geoms, d);
  const islands = new Islands(scene, geoms, d);
  const sea = makeSea(); scene.add(sea.mesh);
  const storm = makeStorm(); scene.add(storm.mesh);
  const RING_SEA = [0x1f6286, 0x23495e, 0x142a46];
  const grass = new Grass(); scene.add(grass.mesh);
  const sparks = new Sparks(); scene.add(sparks.mesh);
  const sfx = new Sfx();
  // where each foe stood in the last snapshot (for a hit's sparks), its hit flash, and the hitstop (a held frame on a
  // heavy blow: the sim's clock stops for that long, so the blow lands with weight)
  const slotX = new Float32Array(d.tuning.world.maxActive + 1), slotY = new Float32Array(slotX.length), slotZ = new Float32Array(slotX.length);
  const flash = new Float32Array(slotX.length);
  let playerFlash = 0, stopUntil = 0;
  const HITSTOP: Record<string, number> = { strike: 0, flurry: 0.02, counter: 0.06, execute: 0.11, ground: 0.09, blast: 0.09, glance: 0.03 };
  const SPARK: Record<string, [number, number, number]> = { strike: [0xffb060, 10, 5], flurry: [0xffd080, 6, 4], counter: [0x6fc4ff, 16, 7], execute: [0xff4030, 28, 8], ground: [0xff5a40, 20, 6], blast: [0xffe0a0, 8, 9], glance: [0xffffff, 8, 6] };
  const near = (slot: number) => { const dx = slotX[slot] - camera.position.x, dz = slotZ[slot] - camera.position.z; return Math.max(0, 1 - Math.hypot(dx, dz) / 60); };
  islands.warm(renderer, camera);
  const propMat = new THREE.MeshLambertMaterial({ vertexColors: true });
  const hull = new THREE.Mesh(geoms.get('ship-hull')!, propMat), sail = new THREE.Mesh(geoms.get('ship-sail')!, propMat);
  hull.castShadow = sail.castShadow = true;
  const ship = new THREE.Group(); ship.add(hull); sail.position.set(0, 7.4, 0.8); ship.add(sail); scene.add(ship);
  const projMesh = new THREE.InstancedMesh(geoms.get('projectile')!, propMat, 32); projMesh.count = 0; projMesh.frustumCulled = false; scene.add(projMesh);
  // the signs over heads: blue (counter) and red (dodge); the captain's is larger
  // the signs: a glowing blue lozenge (counter it) and a red spike (dodge it), drawn once to small textures
  const signTex = (rgb: string, spike: boolean) => {
    const c = document.createElement('canvas'); c.width = c.height = 64;
    const g = c.getContext('2d')!, glow = g.createRadialGradient(32, 32, 2, 32, 32, 31);
    glow.addColorStop(0, `rgba(${rgb},0.9)`); glow.addColorStop(0.45, `rgba(${rgb},0.35)`); glow.addColorStop(1, `rgba(${rgb},0)`);
    g.fillStyle = glow; g.fillRect(0, 0, 64, 64);
    g.beginPath();
    if (spike) { g.moveTo(32, 6); g.lineTo(42, 40); g.lineTo(32, 58); g.lineTo(22, 40); } else { g.moveTo(32, 12); g.lineTo(46, 32); g.lineTo(32, 52); g.lineTo(18, 32); }
    g.closePath(); g.fillStyle = '#fff'; g.fill(); g.lineWidth = 3; g.strokeStyle = `rgb(${rgb})`; g.stroke();
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
  };
  const signMat = [new THREE.SpriteMaterial({ map: signTex('80,180,255', false), depthTest: false, fog: false, toneMapped: false, transparent: true }),
    new THREE.SpriteMaterial({ map: signTex('255,70,40', true), depthTest: false, fog: false, toneMapped: false, transparent: true })];
  const signs: THREE.Sprite[] = [];
  for (let i = 0; i < 24; i++) { const s = new THREE.Sprite(signMat[0]); s.scale.set(0.35, 0.35, 1); s.visible = false; s.renderOrder = 10; scene.add(s); signs.push(s); }
  const targetRing = new THREE.Mesh(new THREE.RingGeometry(0.55, 0.7, 24), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.5, depthWrite: false }));
  targetRing.rotation.x = -Math.PI / 2; targetRing.visible = false; scene.add(targetRing);

  // the player's look: the same skeleton and parts as every foe
  const playerBuild: FoeBuild = { archetype: 'player', region: '', seed: 0, parts: { body: 'body-lean', outfit: 'outfit-coat', armour: 'armour-none', weapon: 'weapon-cutlass' },
    traits: [], moveset: 'blade', hp: 0, speed: 0, scale: 1.0, guard: 0, tint: 0x2c3e66, skin: 0xd8a882, attackRate: 1, redChance: 0, fleeBelow: 0, fleeWhenAlone: -1, fearMul: 0, guardFront: false, ignoresTurns: false, keepAway: 0 };
  let playerLook = figures.look(playerBuild);
  const looks: (Look | null)[] = [], builds: (FoeBuild | null)[] = [], captainSlot: boolean[] = [];
  const phase = new Float32Array(d.tuning.world.maxActive + 1);

  const controls = new Controls(canvas);
  const hud = new Hud();
  const rig = new CameraRig({ distance: 4.6, crowdWide: 1.6, crowdPull: 0.35, maxPull: 3.5 });
  const camBodies: CamBody[] = Array.from({ length: 16 }, () => ({ x: 0, y: 0, z: 0, radius: 0.5, height: 1.8 }));
  const fighting: CamBody[] = [];
  const focus: CamBody = { x: 0, y: 0, z: 0, radius: 0.6, height: 2.2 };
  let save = loadSave();
  // the player wears the same parts the foes do: what the save says he has on, over the starting look
  const dressPlayer = () => {
    const parts = { ...playerBuild.parts };
    for (const id of Object.values(save?.wear || {})) { const g = save!.gear.find(x => x.id === id), P = g && d.parts.get(g.part); if (P && P.slot !== 'body') parts[P.slot] = P.id; }
    playerLook = figures.look({ ...playerBuild, parts });
  };
  dressPlayer();

  // ---- the Worker ----------------------------------------------------------------------------------------------------
  // alone, the sim runs in a Worker; in co-op (?coop to host, ?join=CODE to join) on the server, through RemoteSim
  const coop = params.has('join') ? params.get('join')! : params.has('coop') ? '' : null;
  const worker = coop !== null ? new RemoteSim(coop, d.tuning.world.maxActive) : new Worker(new URL('./sim/worker.ts', import.meta.url), { type: 'module' });
  if (worker instanceof RemoteSim) worker.onstatus = st => {
    const link = st.code ? `${location.origin}${location.pathname}?join=${st.code}` : '';
    if (st.state === 'open') hud.set('ow-coop', `Co-op world ${st.code}${st.hero ? '' : '  ·  friends join at ' + link}`);
    else if (st.state === 'connecting') hud.set('ow-coop', 'Joining the world…');
    else { hud.set('ow-coop', ''); hud.banner(st.state === 'error' ? 'Co-op failed' : 'Co-op ended', st.message); }
    document.getElementById('ow-coop-link')!.textContent = st.state === 'open' && !st.hero ? `Invite: ${link}` : '';
  };
  ow.coop = worker instanceof RemoteSim ? worker.status : null;
  // co-op needs the game's own server (its /api/lobby answers): elsewhere (a static preview) the button stays hidden
  const friends = document.getElementById('ow-friends')!;
  friends.style.display = 'none';
  if (coop === null) fetch('/api/lobby', { cache: 'no-store' }).then(r => { if (r.ok && (r.headers.get('content-type') || '').includes('json')) friends.style.display = ''; }).catch(() => {});
  document.getElementById('ow-friends')!.addEventListener('click', () => { const q = new URLSearchParams(location.search); q.delete('fresh'); q.set('coop', ''); location.search = q.toString(); });
  let snap: Float32Array | null = null, spare: ArrayBuffer | null = null, ready = false;
  const tally: Record<string, number> = {};
  ow.tally = tally;
  const onEvent = (e: WorldEvent) => {
    tally[e.type] = (tally[e.type] || 0) + 1;
    switch (e.type) {
      case 'build': builds[e.slot] = e.build; looks[e.slot] = figures.look(e.build, e.captain ? 0.6 : 1); captainSlot[e.slot] = !!e.captain; break;
      case 'free': builds[e.slot] = null; looks[e.slot] = null; captainSlot[e.slot] = false; break;
      case 'captain': hud.captain(e); sfx.play('roar'); break;
      case 'hit': {
        const [c, n, sp] = SPARK[e.kind] || SPARK.strike, L = near(e.slot);
        sparks.burst(slotX[e.slot], slotY[e.slot] + 1.2, slotZ[e.slot], c, n, sp);
        flash[e.slot] = e.kind === 'glance' ? 0.3 : 1;
        stopUntil = Math.max(stopUntil, performance.now() + (HITSTOP[e.kind] || 0) * 1000);
        sfx.play(e.kind === 'glance' ? 'glance' : e.kind === 'counter' ? 'counter' : e.kind === 'execute' || e.kind === 'ground' ? 'execute' : e.kind === 'blast' ? 'blast' : e.kind === 'flurry' ? 'hit' : 'heavy', L);
        break;
      }
      case 'kill': sfx.play('kill', near(e.slot)); stopUntil = Math.max(stopUntil, performance.now() + 40); break;
      case 'hurt': playerFlash = 1; sfx.play('hurt'); break;
      case 'stun': if (e.outcome === 'reel' || e.outcome === 'down') { sfx.play('stun', near(e.slot)); sparks.burst(slotX[e.slot], slotY[e.slot] + 1.7, slotZ[e.slot], 0xfff3a0, 10, 3); } break;
      case 'deflect': sfx.play('counter', 0.7); break;
      case 'vault': sfx.play('whoosh'); break;
      case 'captainDown': hud.banner('Captain beaten', 'He will remember this.'); break;
      case 'enraged': hud.banner('Enraged', e.line); break;
      case 'found': hud.banner(e.name, e.modifiers.map(id => d.modifiers.get(id)!.name).join('  ·  ') || 'An island'); break;
      case 'land': if (e.island === 'start') hud.banner(d.islands.find(i => i.id === 'start')!.name, 'The open sea'); break;
      case 'level': hud.banner(`Level ${e.level}`, 'A skill point to spend (Esc)'); break;
      case 'worn': queueMicrotask(() => { dressPlayer(); drawSkills(); }); break;
      case 'broken': hud.banner('He kneels', 'T to recruit him, or finish him'); sfx.play('roar', 0.6); break;
      case 'recruited': hud.banner(`${e.name} joins your crew`, 'He fights at your side'); break;
      case 'loot': hud.toast(`Picked up: ${e.gear.rarity} ${e.gear.part.replace(/^\w+-/, '')}`); break;
      case 'learned': { const n = d.progression.trees.flatMap(t => t.nodes).find(x => x.id === e.id); hud.toast(`Learned: ${n?.name ?? e.id}`); queueMicrotask(drawSkills); break; }
      case 'xp': { const sv = d.progression.salvage[(e.why === 'recruited' ? 'captain' : e.why) as keyof typeof d.progression.salvage]; hud.toast(`+${e.amount} xp${sv ? `  +${sv} salvage` : ''}  ${e.why}`); break; }
      case 'storm': { const g = d.rings[e.ring], boss = d.captains.get(d.rings[e.ring - 1]?.boss || '');
        hud.banner('Rough water', e.need === 'boss' ? `Beat ${boss?.name ?? 'the ring\'s boss'} to sail into ${g.name}` : `Upgrade the hull to sail into ${g.name} (Esc)`); break; }
      case 'ring': if (e.ring > 0) hud.banner(d.rings[e.ring].name, 'The sea grows more dangerous'); break;
      case 'upgraded': { const L = d.progression.ship[e.part][e.level - 1]; hud.banner('Ship upgraded', L.desc); queueMicrotask(drawSkills); break; }
      case 'chest': hud.toast(`Found: ${e.gear.rarity} ${d.parts.get(e.gear.part)?.id.replace(/^\w+-/, '') ?? e.gear.part}`); break;
      case 'died': hud.banner('You fell', 'Back to the last landing'); break;
      case 'board': hud.toast('Aboard. Steer with the move keys, T to land near a dock.'); break;
    }
  };
  worker.onmessage = (ev: MessageEvent) => {
    const m = ev.data;
    if (m.type === 'error') { console.error('open world sim: ' + m.message); return; }
    if (m.type !== 'snap') return;
    if (snap) spare = snap.buffer as ArrayBuffer;
    snap = new Float32Array(m.buf);
    for (const e of m.events as WorldEvent[]) onEvent(e);
    if (m.save) { save = m.save; writeSave(m.save); }
    if (!ready) { ready = true; }
  };
  worker.onerror = e => console.error('open world worker: ' + e.message);
  // a new game: where to go first on Firstlight Isle
  if (!save && coop === null) setTimeout(() => hud.banner(d.islands.find(i => i.start)?.name ?? '', 'Raiders camp west of the ruin. The ship waits at the pier (T).'), 1200);
  worker.postMessage({ type: 'init', seed: Number(params.get('seed') || 1), save: save || freshSave(), start: params.get('start') || undefined });

  // ---- pause ------------------------------------------------------------------------------------------------------------
  const pause = document.getElementById('ow-pause')!;
  controls.onPause = () => {
    controls.paused = !controls.paused; pause.classList.toggle('on', controls.paused);
    if (controls.paused) document.exitPointerLock?.();
  };
  document.getElementById('ow-resume')!.addEventListener('click', () => controls.onPause!());
  // the skill trees: one column a tree, a node a button; learned in gold, learnable in blue
  const treesEl = document.getElementById('ow-trees')!, pointsEl = document.getElementById('ow-points')!;
  const drawSkills = () => {
    const sv = save || freshSave(), P = d.progression, left = pointsLeft(P, sv.xp, sv.trees);
    pointsEl.textContent = left > 0 ? `${left} skill point${left > 1 ? 's' : ''} to spend` : 'Skill points come with each level';
    treesEl.replaceChildren(...P.trees.map(tree => {
      const col = document.createElement('div'); col.className = 'ow-tree';
      const h = document.createElement('h3'); h.textContent = tree.name; const p = document.createElement('p'); p.textContent = tree.desc;
      col.append(h, p);
      for (const n of tree.nodes) {
        const why = cannotLearn(P, sv.xp, sv.trees, n.id), b = document.createElement('button');
        b.className = 'ow-node ' + (why === 'learned' ? 'have' : why ? 'no' : 'can');
        const name = document.createElement('b'); name.textContent = `${n.name} (${n.cost})`;
        const desc = document.createElement('span'); desc.textContent = n.desc + (why && why !== 'learned' ? ` · ${why}` : '');
        b.append(name, desc);
        if (!why) b.addEventListener('click', () => worker.postMessage({ type: 'learn', id: n.id }));
        col.append(b);
      }
      return col;
    }), shipColumn(sv), gearColumn(sv));
  };
  const SHIP_PARTS = [['hull', 'Hull', 'Opens the outer rings.'], ['sails', 'Sails', 'Speed at sea.'], ['crew', 'Crew', 'How many of the crew come ashore.']] as const;
  const shipColumn = (sv: Save) => {
    const col = document.createElement('div'); col.className = 'ow-tree ow-ship';
    const h = document.createElement('h3'); h.textContent = 'Ship'; const p = document.createElement('p'); p.textContent = `${sv.salvage || 0} salvage. Chests, foes, captains and new islands give it.`;
    col.append(h, p);
    for (const [part, name, what] of SHIP_PARTS) {
      const L = d.progression.ship[part], at = sv.ship?.[part] || 0, why = cannotUpgrade(d.progression, sv.ship || {}, sv.salvage || 0, part), b = document.createElement('button');
      b.className = 'ow-node ' + (why === 'fully upgraded' ? 'have' : why ? 'no' : 'can');
      const t = document.createElement('b'); t.textContent = `${name} ${at}/${L.length}` + (at < L.length ? ` · ${L[at].cost} salvage` : '');
      const desc = document.createElement('span'); desc.textContent = (at < L.length ? L[at].desc : what + ' Fully upgraded.') + (why && why !== 'fully upgraded' ? ` · ${why}` : '');
      b.append(t, desc);
      if (!why) b.addEventListener('click', () => worker.postMessage({ type: 'upgrade', part }));
      col.append(b);
    }
    return col;
  };
  const gearColumn = (sv: Save) => {
    const col = document.createElement('div'); col.className = 'ow-tree ow-gear';
    const h = document.createElement('h3'); h.textContent = 'Gear'; const p = document.createElement('p'); p.textContent = sv.gear.length ? 'Click to wear or take off.' : 'Chests, foes and beaten captains drop the parts they wear.';
    col.append(h, p);
    const worn = new Set(Object.values(sv.wear || {}));
    for (const g of [...sv.gear].reverse().slice(0, 12)) {
      const P = d.parts.get(g.part); if (!P) continue;
      const b = document.createElement('button'), on = worn.has(g.id);
      b.className = 'ow-node ' + (on ? 'have' : 'can');
      const name = document.createElement('b'); name.textContent = `${g.rarity} ${g.part.replace(/^\w+-/, '')} · ${P.slot}`;
      const desc = document.createElement('span'); desc.textContent = (g.perks.map(k => d.progression.perks.find(x => x.id === k)?.desc).filter(Boolean).join(' ') || 'No perks.') + (P.guard ? ` Turns ${Math.round(P.guard * 100)}% of blows.` : '');
      b.append(name, desc);
      b.addEventListener('click', () => worker.postMessage(on ? { type: 'wear', id: '', slot: P.slot } : { type: 'wear', id: g.id }));
      col.append(b);
    }
    return col;
  };
  const onPauseWas = controls.onPause;
  controls.onPause = () => { onPauseWas(); if (controls.paused) drawSkills(); };

  // ---- the frame --------------------------------------------------------------------------------------------------------
  let last = performance.now(), time = 0, first = true, lastX = 0, lastZ = 0, lastPst = -1;
  const v3 = new THREE.Vector3(), mtx = new THREE.Matrix4(), q = new THREE.Quaternion(), one = new THREE.Vector3(1, 1, 1), e3 = new THREE.Euler();
  const frames = ow.frames as number[];
  const long: { ms: number; js: number; render: number; building: boolean; sailing: boolean }[] = [];
  const boomFit = (x: number, y: number, z: number, ox: number, oy: number, oz: number) => {
    for (let i = 1; i <= 6; i++) {
      const f = i / 6, px = x + ox * f, py = y + oy * f, pz = z + oz * f;
      if (py < groundAt(px, pz) + 0.5 || inWall(px, py, pz) || inShip(px, py, pz)) return (i - 1) / 6;
    }
    return 1;
  };
  // ashore, the moored ship stops the boom too: from the pier the camera sat inside its hull, under the sail (2026-12-08)
  let onShip = false;
  const inShip = (x: number, y: number, z: number) => {
    if (onShip) return false;
    const dx = x - ship.position.x, dz = z - ship.position.z, c = Math.cos(ship.rotation.y), s = Math.sin(ship.rotation.y);
    return y < 11 && Math.abs(dx * c - dz * s) < 2.6 && Math.abs(dx * s + dz * c) < 8.5;
  };
  // the fort's walls stop the camera's boom as the ground does (wallPush with no radius: inside the wall's thickness)
  const wallTmp = { x: 0, z: 0 };
  const inWall = (x: number, y: number, z: number) => {
    for (const I of islands.built.values()) if (I.fort && Math.abs(I.fort.x - x) < 40 && Math.abs(I.fort.z - z) < 40 && y < I.fort.h + 5 && wallPush(I, x, z, 0.4, wallTmp)) return true;
    return false;
  };
  const groundAt = (x: number, z: number) => {
    let best = -3;
    for (const I of islands.built.values()) if (Math.abs(I.x - x) < I.radius * 1.4 && Math.abs(I.z - z) < I.radius * 1.4) best = Math.max(best, heightAt(I, x, z));
    return best;
  };

  // a hero's pose from its state and time in it (the player's, and in co-op each friend's)
  let actP = 0;
  const heroAct = (pst: number, pt: number): number => {
    let act: number = ACT.IDLE, p = 0;
    const T = d.tuning;
    switch (pst) {
      case PS.FREE: case PS.ZIP: act = ACT.RUN; break;
      case PS.STRIKE: if (pt < T.strike.hitAt) { act = ACT.WINDUP; p = pt / T.strike.hitAt; } else { act = ACT.STRIKE; p = Math.min(1, (pt - T.strike.hitAt) / 0.12); } break;
      case PS.COUNTER: case PS.WHIFF: case PS.STUN: act = ACT.STRIKE; p = Math.min(1, pt / 0.15); break;
      case PS.FLURRY: if (pt < T.flurry.hitAt) { act = ACT.WINDUP; p = pt / T.flurry.hitAt; } else { act = ACT.STRIKE; p = Math.min(1, (pt - T.flurry.hitAt) / 0.08); } break;
      case PS.GROUND: act = ACT.EXECUTE; p = pt / T.ground.time; break;
      case PS.DODGE: act = ACT.DODGE; p = pt / T.player.dodge.time; break;
      case PS.VAULT: act = ACT.VAULT; p = pt / T.player.vault.time; break;
      case PS.EXECUTE: act = ACT.EXECUTE; p = pt / T.execute.time; break;
      case PS.BLAST: act = ACT.BLAST; p = pt / 0.6; break;
      case PS.HURT: case PS.GLANCE: act = ACT.HURT; p = pt / 0.4; break;
      case PS.DEAD: act = ACT.DEAD; p = pt; break;
      case PS.SAIL: act = ACT.SAIL; break;
    }
    actP = p;
    return act;
  };
  // the friends in a co-op world wear the player's parts in another coat
  const friendLooks = [0x7a2e24, 0x2f6a3a, 0x6a5a20].map(tint => figures.look({ ...playerBuild, tint }));
  const friendPhase = new Float32Array(4);

  const frame = (now: number) => {
    requestAnimationFrame(frame);
    const start = performance.now();
    const dt = Math.min(0.1, (now - last) / 1000); last = now; time += dt;
    if (frames.length < 20000) frames.push(dt * 1000);
    // a long frame, with what the page was doing before it (perf-bench reports these)
    if (dt > 0.018 && long.length < 200) long.push({ ms: Math.round(dt * 1000), js: +((ow.jsMs as number) || 0).toFixed(1), render: +((ow.renderMs as number) || 0).toFixed(1), building: islands.building, sailing: !!ow.sailing });
    const input = controls.read(dt);
    const held = now < stopUntil;   // hitstop: the sim's clock waits (the press carries to the next step)
    worker.postMessage({ type: 'frame', dt: controls.paused || held ? 0 : dt, input, buf: spare }, spare ? [spare] : []);
    spare = null;
    if (!snap) return;
    const S = snap, px = S[1], py = S[2], pz = S[3], pyaw = S[4], pst = S[5], pt = S[6];
    const sailing = pst === PS.SAIL;
    onShip = sailing;
    islands.streamer.update(px, pz, sailing ? Math.sin(S[13]) * S[14] : 0, sailing ? Math.cos(S[13]) * S[14] : 0);

    // the figures
    figures.begin();
    let nSign = 0, nFight = 0, capFocus = false;
    const foes = S[26];
    for (let i = 0; i < foes; i++) {
      const k = HEAD + i * FOE_STRIDE, slot = S[k], L = looks[slot], b = builds[slot];
      if (!L || !b) continue;
      const x = S[k + 1], y = S[k + 2], z = S[k + 3];
      slotX[slot] = x; slotY[slot] = y; slotZ[slot] = z;
      if (flash[slot] > 0) flash[slot] = Math.max(0, flash[slot] - dt * 7);
      if (Math.abs(x - px) > 140 || Math.abs(z - pz) > 140) continue;
      const st = S[k + 5], t = S[k + 6], sp = S[k + 9];
      phase[slot] += sp * dt * 1.7;
      const atk = S[k + 12] >= 0 ? d.movesets.get(b.moveset)!.attacks[S[k + 12]] : null;
      let act: number = ACT.IDLE, p = 0;
      switch (st) {
        case FS.CIRCLE: case FS.FLEE: case FS.HOME: act = ACT.RUN; break;
        case FS.WINDUP: act = ACT.WINDUP; p = S[k + 11]; break;
        case FS.ACTIVE: act = ACT.STRIKE; p = atk ? t / atk.hits[0].active : 1; break;
        case FS.FOLLOW: act = ACT.STRIKE; p = 1; break;
        case FS.RECOVER: act = ACT.RECOVER; p = atk ? t / atk.recovery : 1; break;
        case FS.STAGGER: act = ACT.STAGGER; p = t / 0.5; break;
        case FS.STUN: act = ACT.STUN; p = t; break;
        case FS.DOWN: act = ACT.DOWN; p = t; break;
        case FS.DEAD: act = ACT.DEAD; p = t; break;
      }
      figures.draw(L, x, y, z, S[k + 4], act, p, phase[slot], st === FS.CIRCLE ? sp : sp, slot, flash[slot]);
      const sign = S[k + 8];
      if (sign !== SIGN.NONE && nSign < signs.length) {
        figures.boneWorld('head', v3);
        const s = signs[nSign++];
        s.material = signMat[sign === SIGN.RED ? 1 : 0]; s.position.set(v3.x, v3.y + 0.55, v3.z); s.visible = true;
        const big = captainSlot[slot] ? 0.75 : 0.55; s.scale.set(big, big, 1);
      }
      const flags = S[k + 10];
      if (flags & 1 && st !== FS.DEAD && nFight < camBodies.length && Math.hypot(x - px, z - pz) < 14) {
        const c = camBodies[nFight++]; c.x = x; c.y = y; c.z = z; c.radius = 0.5 * b.scale; c.height = 1.8 * b.scale; fighting.length = nFight; fighting[nFight - 1] = c;
      }
      if (flags & 4 && st !== FS.DEAD && flags & 1) { focus.x = x; focus.y = y; focus.z = z; focus.height = 2.3 * b.scale; capFocus = true; }
    }
    fighting.length = nFight;
    for (let i = nSign; i < signs.length; i++) signs[i].visible = false;
    const tslot = S[18];
    if (tslot >= 0) {
      let found = false;
      for (let i = 0; i < foes; i++) { const k = HEAD + i * FOE_STRIDE; if (S[k] === tslot) { targetRing.position.set(S[k + 1], S[k + 2] + 0.06, S[k + 3]); found = true; break; } }
      targetRing.visible = found;
    } else targetRing.visible = false;

    // the player
    const act = heroAct(pst, pt), p = actP;
    const pspeed = S[19];
    phase[phase.length - 1] += pspeed * dt * 1.6;
    // the ship (and the player at its helm while sailing)
    const sx = S[11], sz = S[12], syaw = S[13], bob = Math.sin(time * 1.3) * 0.25;
    ship.position.set(sx, 0.2 + bob, sz); ship.rotation.set(Math.sin(time * 0.9) * 0.03, syaw, Math.sin(time * 1.1) * 0.04, 'YXZ');
    sail.scale.set(1, 1, 1 + Math.min(1, S[14] / 20) * 3);
    if (sailing) {
      const hx = sx - Math.sin(syaw) * 4.2, hz = sz - Math.cos(syaw) * 4.2;
      figures.draw(playerLook, hx, 2.3 + bob, hz, syaw, act, p, 0, 0, 0);
    } else figures.draw(playerLook, px, py, pz, pyaw, act, p, phase[phase.length - 1], pspeed, S[10], playerFlash * 0.6);
    if (playerFlash > 0) playerFlash = Math.max(0, playerFlash - dt * 5);
    // the other heroes (co-op): aboard, at the ship's rail; ashore, where they stand
    const hk = HEAD + d.tuning.world.maxActive * FOE_STRIDE + MAX_PROJ * PROJ_STRIDE;
    for (let i = 0; i < S[hk]; i++) {
      const k = hk + 1 + i * HERO_STRIDE, hi = S[k], hst = S[k + 5], fa = heroAct(hst, S[k + 6]), L = friendLooks[(hi - 1 + 3) % 3];
      friendPhase[i] += S[k + 8] * dt * 1.6;
      if (hst === PS.SAIL) { const side = i % 2 ? 1 : -1; figures.draw(L, sx + Math.cos(syaw) * side * 1.4, 2.3 + bob, sz - Math.sin(syaw) * side * 1.4, syaw, fa, actP, 0, 0, 0); }
      else figures.draw(L, S[k + 1], S[k + 2], S[k + 3], S[k + 4], fa, actP, friendPhase[i], S[k + 8], 0);
    }
    // the player's own sounds: a swing as a blow starts, a whoosh for a dodge
    if (pst !== lastPst) {
      if (pst === PS.STRIKE || pst === PS.FLURRY || pst === PS.GROUND || pst === PS.EXECUTE) sfx.play('swing');
      else if (pst === PS.DODGE) sfx.play('whoosh', 0.7);
      lastPst = pst;
    }
    sparks.update(dt);
    figures.end();

    // thrown spears
    const np = S[27], pk = HEAD + d.tuning.world.maxActive * FOE_STRIDE;
    for (let i = 0; i < np; i++) {
      const o = pk + i * PROJ_STRIDE;
      e3.set(0, S[o + 3], 0); q.setFromEuler(e3); v3.set(S[o], S[o + 1], S[o + 2]);
      mtx.compose(v3, q, one); projMesh.setMatrixAt(i, mtx);
    }
    projMesh.count = np; projMesh.instanceMatrix.needsUpdate = true;

    // the camera: the salvaged Shadow of War rig, wider at sea
    const capHp = S[22];
    // a jump (a landing, a respawn, the dev hook's teleport) cuts the camera: behind the player, facing where they face
    if (Math.hypot(px - lastX, pz - lastZ) > 40) first = true;
    lastX = px; lastZ = pz;
    if (first) controls.yaw = pyaw;
    const shot = rig.update({
      dt, snap: first, yaw: controls.yaw, pitch: controls.pitch, sinceHand: controls.sinceHand, aspect: camera.aspect,
      player: { x: sailing ? sx : px, y: sailing ? 1.5 : py, z: sailing ? sz : pz, radius: 0.45, height: 1.8, vx: sailing ? Math.sin(syaw) * S[14] : Math.sin(pyaw) * pspeed, vz: sailing ? Math.cos(syaw) * S[14] : Math.cos(pyaw) * pspeed, grounded: true, alive: pst !== PS.DEAD, facing: sailing ? syaw : pyaw },
      fighting, focus: capFocus ? focus : null, boomFit, distance: sailing ? 20 : 4.6,
    });
    first = false;
    controls.yaw = shot.yaw;
    camera.position.set(shot.x, Math.max(shot.y, groundAt(shot.x, shot.z) + 0.4, 0.6), shot.z); camera.lookAt(shot.lx, shot.ly, shot.lz);
    if (Math.abs(camera.fov - shot.fov) > 0.01) { camera.fov = shot.fov; camera.updateProjectionMatrix(); }
    sea.update(camera.position.x, camera.position.z, time);
    // the rings: the sea darkens outward, and a storm walls off the rings the ship may not sail yet
    const ringNow = S[29], ringOpen = S[30];
    sea.tint(RING_SEA[Math.min(ringNow, RING_SEA.length - 1)]);
    storm.update(ringOpen < d.rings.length - 1 ? d.rings[ringOpen].radius : 0, time);
    // the sun's shadow box follows the player, snapped to its texels so shadow edges do not crawl
    { const fx = sailing ? S[11] : px, fz = sailing ? S[12] : pz, snapTo = 90 / 2048, sx = Math.round(fx / snapTo) * snapTo, sz = Math.round(fz / snapTo) * snapTo;
      sun.target.position.set(sx, 0, sz); sun.position.set(sx + SUN.x * 150, SUN.y * 150, sz + SUN.z * 150); }

    // the HUD
    const hp = S[7], maxHp = S[8], might = S[9], combo = S[10], level = S[15];
    hud.width('ow-hp-fill', hp / maxHp); hud.width('ow-might-fill', might); hud.show('ow-might', might >= 0.999);
    hud.set('ow-combo', combo >= 2 ? `${combo} hits${S[28] && might < 0.999 ? ' · Execution (F)' : ''}` : ''); hud.set('ow-level', `Level ${level}`); hud.width('ow-xp-fill', S[16] / S[17]);
    const prompt = S[23];
    hud.set('ow-prompt', prompt === 1 ? 'T  Land' : prompt === 2 ? 'T  Board the ship' : prompt === 3 ? 'T  Open the chest' : prompt === 4 ? 'T  Recruit him  ·  or strike him down' : sailing ? '' : '');
    const isl = d.islands[S[20]] ? d.islands[S[20]] : null;
    grass.update(px, pz, !sailing && isl && islands.streamer.state(isl.id) === 'ready' ? islands.built.get(isl.id) ?? null : null, time);
    if (frames.length % 30 === 0) sfx.seaLevel(sailing ? 1 : 0.35);
    hud.set('ow-where', isl ? (sailing ? `At sea  ·  ${d.rings[S[29]]?.name ?? ''}` : isl.name) : '');
    hud.show('ow-cap-bar', S[21] >= 0); hud.width('ow-cap-fill', capHp);
    compass(controls.yaw, sailing ? sx : px, sailing ? sz : pz, sailing ? -1 : S[20]);
    goal(S, controls.yaw, sailing ? sx : px, sailing ? sz : pz);
    hud.tick(dt);

    const js = performance.now() - start;
    renderer.render(scene, camera);
    ow.jsMs = js; ow.renderMs = performance.now() - start - js; ow.calls = renderer.info.render.calls; ow.tris = renderer.info.render.triangles;
    if (!ow.ready && ready) { ow.ready = true; islands.counting = true; ow.loadMs = Math.round(performance.now() - t0); ow.readyAt = Math.round(performance.now()); document.getElementById('ow-loading')!.classList.add('gone'); }
    ow.state = pst; ow.x = px; ow.z = pz; ow.island = isl?.id; ow.sailing = sailing; ow.hp = hp; ow.foes = foes; ow.level = level; ow.xp = levelOf(d.progression, save?.xp ?? 0);
  };

  // the compass: each island's bearing along the top of the screen
  const marks = new Map<string, HTMLElement>();
  const compassEl = document.getElementById('ow-compass')!;
  for (const i of d.islands) { const m = document.createElement('div'); m.className = 'mark'; m.textContent = i.name; compassEl.appendChild(m); marks.set(i.id, m); }
  const compass = (yaw: number, x: number, z: number, here: number) => {
    for (const [k, i] of d.islands.entries()) {
      const m = marks.get(i.id)!, a = Math.atan2(Math.sin(Math.atan2(i.x - x, i.z - z) - yaw), Math.cos(Math.atan2(i.x - x, i.z - z) - yaw));
      const dist = Math.hypot(i.x - x, i.z - z);
      const on = Math.abs(a) < 1.2 && dist > 120 && dist < 3500 && k !== here;   // not the island you stand on   // the near islands only: the outer rings would crowd the bar
      m.style.display = on ? '' : 'none';
      if (on) { m.style.left = (50 - a / 1.2 * 45).toFixed(1) + '%'; m.textContent = `${i.name} ${dist > 1000 ? (dist / 1000).toFixed(1) + ' km' : Math.round(dist) + ' m'}`; }
    }
  };

  // the objective: one line under the compass, and a mark on it, saying what to do next (the sim picks it: World.objective)
  const goalMark = document.createElement('div'); goalMark.className = 'mark goal'; goalMark.textContent = '◆'; compassEl.appendChild(goalMark);
  const far = (m: number) => m > 1000 ? (m / 1000).toFixed(1) + ' km' : Math.round(m / 5) * 5 + ' m';
  const goal = (S: Float32Array, yaw: number, x: number, z: number) => {
    const kind = S[32], gx = S[33], gz = S[34], D = d.islands[S[35]], dist = Math.hypot(gx - x, gz - z);
    const boss = D?.captain ? d.captains.get(D.captain)?.name : undefined;
    hud.set('ow-goal',
      kind === OBJ.CAMP ? `Clear the raiders' camp  ·  ${far(dist)}`
      : kind === OBJ.CAPTAIN ? `Beat the captain who holds this island  ·  ${far(dist)}`
      : kind === OBJ.CHEST ? `Open the chest  ·  ${far(dist)}`
      : kind === OBJ.SHIP ? (D ? `Back to the ship, then sail for ${D.name}` : 'Back to the ship')
      : kind === OBJ.SAIL ? `Sail for ${D?.name}  ·  ${far(dist)}`
      : kind === OBJ.BOSS ? `Beat ${boss ?? 'the captain'} at ${D?.name}  ·  ${far(dist)}`
      : kind === OBJ.HULL ? 'Upgrade the hull to sail further out (Esc)' : '');
    const a = Math.atan2(Math.sin(Math.atan2(gx - x, gz - z) - yaw), Math.cos(Math.atan2(gx - x, gz - z) - yaw));
    const on = kind !== OBJ.NONE && kind !== OBJ.HULL && dist > 6;
    goalMark.style.display = on ? '' : 'none';
    if (on) goalMark.style.left = (50 - Math.max(-1.2, Math.min(1.2, a)) / 1.2 * 45).toFixed(1) + '%';
  };

  // test and dev hooks: what a driver (tools/perf-bench.cjs --only ow, tests) reads and does
  ow.teleport = (id: string, poi?: string) => worker.postMessage({ type: 'teleport', island: id, poi });
  ow.sailAt = (x: number, z: number, yaw: number) => worker.postMessage({ type: 'sailAt', x, z, yaw });
  ow.islandLoadMs = islands.loadMs;
  ow.resetFrames = () => { frames.length = 0; long.length = 0; };
  ow.long = long;
  Object.defineProperty(ow, 'longestSlice', { get: () => islands.longestSlice });
  Object.defineProperty(ow, 'longestAt', { get: () => islands.longestAt });
  ow.bot = (on: boolean) => worker.postMessage({ type: 'bot', on });
  ow.crowd = (n: number) => worker.postMessage({ type: 'crowd', n });
  requestAnimationFrame(frame);
}

main().catch(e => {
  console.error(e);
  const l = document.getElementById('ow-loading');
  if (l) l.textContent = 'The open world did not load. Reload the page.';
});
