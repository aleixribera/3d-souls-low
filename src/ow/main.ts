// The Open World mode's page (open-world.html): the sea, its islands, the ship and the fights, drawn from the
// simulation that runs in a Worker (src/ow/sim/worker.ts). Built from scratch (docs/open-world/PLAN.md): nothing from
// src/game. It reads the shared, reviewed systems only: the bind table, the camera rig, island streaming.
//
// Each frame: read the controls, post them to the Worker with the time passed, draw the newest snapshot the Worker sent
// back. The Worker owns every rule; this file only draws and listens.
import { bountyTier } from './sim/nemesis.ts';
import * as THREE from 'three';
import { FILES } from './data/files.ts';
import { loadData } from './sim/data.ts';
import { FS, PS, OBJ, HEAD, FOE_STRIDE, PROJ_STRIDE, freshSave, type Save, type WorldEvent } from './sim/world.ts';
import { RemoteSim } from './net.ts';
import type { FoeBuild } from './sim/foes.ts';
import { heightAt, wallPush } from './sim/island.ts';
import { levelOf, pointsLeft, cannotLearn, cannotUpgrade } from './sim/progress.ts';
import { loadPack } from './view/pack.ts';
import { Figures } from './view/figures.ts';
import { FightView } from './view/fight.ts';
import { Islands } from './view/islands.ts';
import { makeSea, makeStorm } from './view/sea.ts';
import { Atmosphere } from './view/atmosphere.ts';
import { Grass } from './view/grass.ts';
import { Sparks, FX } from './view/sparks.ts';
import { Sfx } from './view/sfx.ts';
import { Controls } from './view/input.ts';
import { installOffer } from './view/app.ts';
import { Hud } from './view/hud.ts';
import { RingMusic, ringMusicView, type CaptainNear } from './view/music.ts';
import { Entrance } from './view/entrance.ts';
import { CameraRig, type CamBody } from '../systems/camera/rig.ts';

declare global { interface Window { __ow?: Record<string, unknown> } }

const SAVE_KEY = 'combat-arena-3d.open-world.v1';
const t0 = performance.now();
const params = new URLSearchParams(location.search);
const MARK_NAME: Record<string, string> = { landmark: 'a landmark', tower: 'an old tower', wreck: 'a wreck', ruin: 'a ruin', totem: 'a totem', town: 'a town' };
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
  // sun shadows round the player on Normal and High (one 2048 map that follows the player)
  const shadows = quality !== 'low';
  if (shadows) { renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; }
  const scene = new THREE.Scene();
  // the sky, fog, sun and sky light, eased to each ring's mood (view/atmosphere.ts)
  const air = new Atmosphere(scene, renderer, shadows);
  const camera = new THREE.PerspectiveCamera(60, 1, 0.3, 4000);
  const resize = () => { renderer.setSize(innerWidth, innerHeight, false); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); };
  addEventListener('resize', resize); resize();

  const figures = new Figures(scene, geoms, d);
  const islands = new Islands(scene, geoms, d, air.sea);
  const sea = makeSea(air.sea, islands); scene.add(sea.mesh);
  const storm = makeStorm(); scene.add(storm.mesh);
  const grass = new Grass(); scene.add(grass.mesh);
  const sparks = new Sparks(); scene.add(sparks.mesh, sparks.group);
  let fireT = 0;
  const sfx = new Sfx();
  // each ring's song and each ring boss's, crossed by the shared music director (view/music.ts)
  const music = new RingMusic(d, () => sfx.bus());
  // a captain's short, skippable entrance (view/entrance.ts)
  const entrance = new Entrance();
  let entranceDue: { id: string; first: boolean; big: boolean } | null = null;
  /** which captain stands in each foe slot (from 'build' events): the music keys off who is fighting */
  const slotCaptain: (string | undefined)[] = [];
  // the fight on the page: poses, tells, what a landed blow does (view/fight.ts)
  const fight = new FightView(scene, figures, sparks, sfx, d, camera);
  islands.warm(renderer, camera);
  sparks.trail.visible = true; figures.warm(renderer, camera, scene); sparks.trail.visible = false;   // the trail's shader too
  const propMat = new THREE.MeshLambertMaterial({ vertexColors: true });
  const hull = new THREE.Mesh(geoms.get('ship-hull')!, propMat), sail = new THREE.Mesh(geoms.get('ship-sail')!, propMat);
  hull.castShadow = sail.castShadow = true;
  const ship = new THREE.Group(); ship.add(hull); sail.position.set(0, 7.4, 0.8); ship.add(sail); scene.add(ship);
  const projMesh = new THREE.InstancedMesh(geoms.get('projectile')!, propMat, 32); projMesh.count = 0; projMesh.frustumCulled = false; scene.add(projMesh);
  const targetRing = new THREE.Mesh(new THREE.RingGeometry(0.55, 0.7, 24), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.5, depthWrite: false }));
  targetRing.rotation.x = -Math.PI / 2; targetRing.visible = false; scene.add(targetRing);

  // the player's look: the same skeleton and parts as every foe
  const playerBuild: FoeBuild = { archetype: 'player', region: '', seed: 0, parts: { body: 'body-lean', outfit: 'outfit-coat', armour: 'armour-none', weapon: 'weapon-cutlass' },
    traits: [], moveset: 'blade', hp: 0, speed: 0, scale: 1.0, guard: 0, tint: 0x6b4a2e, skin: 0xd8a882, attackRate: 1, redChance: 0, fleeBelow: 0, fleeWhenAlone: -1, fearMul: 0, guardFront: false, ignoresTurns: false, keepAway: 0 };
  let playerLook = figures.look(playerBuild);
  const builds = fight.builds;

  const controls = new Controls(canvas);
  // the HUD's words name the key on the hands in use; on touch the buttons carry them
  const menuWord = () => controls.device === 'touch' ? 'the menu' : controls.key('pause');
  const keyOr = (a: 'interact' | 'execute', touchWord: string) => controls.key(a) || touchWord;
  ow.touch = controls.touch.stats;
  Object.defineProperty(ow, 'yaw', { get: () => controls.yaw });
  const hud = new Hud();
  const rig = new CameraRig({ distance: 5.4, pitch: 0.22, crowdWide: 0.9, crowdPull: 0.3, maxPull: 2.4, crowdRaise: 0.36, crowdCentre: 0.35, maxDown: 0.72, foeDown: 0.8, foeCrane: 0.3, followAfter: 0.8, followRate: 1.8, followMax: 2.6 });   // in a fight the view rises to a three-quarter look down on the ring (the fourth review: a low camera queued the crowd up behind the foe struck; the Story fights look down at about 35 degrees)   // a turn back on the open map: the view is round behind him in about 1.5 s (the third review: the camera faced him on long walks)
  const camBodies: CamBody[] = Array.from({ length: 16 }, () => ({ x: 0, y: 0, z: 0, radius: 0.5, height: 1.8 }));
  const fighting: CamBody[] = [];
  const focus: CamBody = { x: 0, y: 0, z: 0, radius: 0.6, height: 2.2 };
  let save = loadSave();
  let bountyName = bountyTier(d.nemesis, save?.bounty || 0).name;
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
      case 'hurt': controls.rumble(0.55, 0.35, 140);
        fight.onEvent(e, performance.now()); break;
      case 'hit': if (e.kind === 'execute' || e.kind === 'ground') controls.rumble(0.9, 0.6, 220); else if (e.kind === 'counter') controls.rumble(0.25, 0.45, 70);
        fight.onEvent(e, performance.now()); break;
      case 'build': case 'free': slotCaptain[e.slot] = e.type === 'build' ? e.captain : undefined; fight.onEvent(e, performance.now()); break;
      case 'kill': case 'stun': case 'deflect': case 'vault': fight.onEvent(e, performance.now()); break;
      case 'captain': {
        // an overlord or warchief gets the entrance card; any captain the sting and the camera's short entrance
        const ring = d.rings.find(g => g.boss === e.id);
        if (e.title) hud.entrance(e, 4); else hud.captain(e);
        sfx.play('roar', 0.6); sfx.play(ring || e.title ? 'stingBoss' : 'sting');
        entranceDue = { id: e.id, first: e.mood === 'first', big: !!ring || !!e.title };
        break;
      }
      case 'captainDown': controls.rumble(1, 0.8, 350); hud.captainGone(); hud.banner('Captain beaten', 'He will remember this.'); break;
      case 'enraged': hud.banner('Enraged', e.line); break;
      case 'found': hud.banner(e.name, e.modifiers.map(id => d.modifiers.get(id)!.name).join('  ·  ') || 'An island'); break;
      case 'land': if (e.island === 'start') hud.banner(d.islands.find(i => i.id === 'start')!.name, 'The open sea'); break;
      case 'level': hud.banner(`Level ${e.level}`, `A skill point to spend (${menuWord()})`); break;
      case 'worn': queueMicrotask(() => { dressPlayer(); drawSkills(); }); break;
      case 'broken': hud.captainGone(); hud.banner('He kneels', `${keyOr('interact', 'The hand')} to recruit him, or finish him`); sfx.play('roar', 0.6); break;
      case 'recruited': hud.captainGone(); hud.banner(`${e.name} joins your crew`, 'He fights at your side'); break;
      case 'loot': hud.toast(`Picked up: ${e.gear.rarity} ${e.gear.part.replace(/^\w+-/, '')}`); break;
      case 'learned': { const n = d.progression.trees.flatMap(t => t.nodes).find(x => x.id === e.id); hud.toast(`Learned: ${n?.name ?? e.id}`); queueMicrotask(drawSkills); break; }
      case 'xp': { const sv = d.progression.salvage[(e.why === 'recruited' ? 'captain' : e.why) as keyof typeof d.progression.salvage]; hud.toast(`+${e.amount} xp${sv ? `  +${sv} salvage` : ''}  ${e.why}`); break; }
      case 'storm': { const g = d.rings[e.ring], boss = d.captains.get(d.rings[e.ring - 1]?.boss || '');
        hud.banner('Rough water', e.need === 'boss' ? `Beat ${boss?.name ?? 'the ring\'s boss'} to sail into ${g.name}` : `Upgrade the hull to sail into ${g.name} (${menuWord()})`); break; }
      case 'tail': if (!d.islands.some(i => i.id === e.def.id)) { d.islands.push(e.def); islands.add(e.def); } break;
      case 'ring': if (e.ring > 0) hud.banner(d.rings[e.ring].name, 'The sea grows more dangerous'); break;
      case 'upgraded': { const L = d.progression.ship[e.part][e.level - 1]; hud.banner('Ship upgraded', L.desc); queueMicrotask(drawSkills); break; }
      case 'promoted': hud.banner(`${e.name} rises`, e.why === 'killed' ? 'The one who cut you down is a captain now' : 'A new captain takes the fallen one\'s place'); break;
      case 'bounty': bountyName = e.tier; hud.banner(`Bounty: ${e.tier}`, 'Hunters will come looking'); break;
      case 'held': hud.banner(`${e.name} holds the island`, 'It stays yours, and pays its tribute'); break;
      case 'band': hud.banner(e.kind === 'hunter' ? 'Bounty hunters' : 'A rival crew', `${e.name} came for you`); sfx.play('roar', 0.7); break;
      case 'duel': hud.toast(`While you sailed, ${e.winnerName} killed ${e.loserName} and rose`); break;
      case 'betrayed': hud.banner(`${e.name} betrays you`, 'You killed his blood brother'); sfx.play('roar', 0.8); break;
      case 'tribute': hud.toast(`Tribute: +${e.salvage} salvage`); break;
      case 'alarm': hud.banner('The horn sounds', 'More raiders are coming'); break;
      case 'ambush': hud.banner('Raiders', 'A patrol has found you'); sfx.play('roar', 0.5); break;
      case 'mark': hud.toast(`Found: ${MARK_NAME[e.kind] ?? 'a landmark'}`); break;
      case 'chest': hud.toast(`Found: ${e.gear.rarity} ${d.parts.get(e.gear.part)?.id.replace(/^\w+-/, '') ?? e.gear.part}`); break;
      case 'died': hud.banner('You fell', 'Back to the last landing'); break;
      case 'board': hud.toast(controls.device === 'touch' ? 'Aboard. Steer with the stick, the hand to land near a dock.' : `Aboard. Steer with the move keys, ${controls.key('interact')} to land near a dock.`); break;
    }
  };
  worker.onmessage = (ev: MessageEvent) => {
    const m = ev.data;
    if (m.type === 'error') { console.error('open world sim: ' + m.message); return; }
    if (m.type !== 'snap') return;
    if (snap) spare = snap.buffer as ArrayBuffer;
    snap = new Float32Array(m.buf);
    ow.simSteps = ((ow.simSteps as number) || 0) + (m.steps || 0);
    for (const e of m.events as WorldEvent[]) { onEvent(e); if (ow.log) (ow.log as unknown[]).push([ow.simSteps, e.type]); }
    if (m.save) { save = m.save; writeSave(m.save); }
    if (!ready) { ready = true; }
  };
  worker.onerror = e => console.error('open world worker: ' + e.message);
  // a new game: where to go first on Firstlight Isle
  if (!save && coop === null) setTimeout(() => hud.banner(d.islands.find(i => i.start)?.name ?? '', `Raiders camp west of the ruin. The ship waits at the pier${controls.device === 'touch' ? '' : ` (${controls.key('interact')})`}.`), 1200);
  worker.postMessage({ type: 'init', seed: Number(params.get('seed') || 1), save: save || freshSave(), start: params.get('start') || undefined });

  // ---- pause ------------------------------------------------------------------------------------------------------------
  const pause = document.getElementById('ow-pause')!;
  controls.onPause = () => {
    controls.paused = !controls.paused; pause.classList.toggle('on', controls.paused);
    if (controls.paused) { document.exitPointerLock?.(); controls.touch.release(); }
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
    const h = document.createElement('h3'); h.textContent = 'Gear'; const p = document.createElement('p'); p.textContent = sv.gear.length ? `${controls.device === 'touch' ? 'Tap' : 'Click'} to wear or take off.` : 'Chests, foes and beaten captains drop the parts they wear.';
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
  // the menu's help names the hands in use; the install offer (view/app.ts)
  const keysEl = document.getElementById('ow-keys')!, keysText = keysEl.textContent || '';
  const TOUCH_HELP = 'Left thumb: move anywhere on the left. Right thumb: drag to turn the camera. Attack is the big button; Counter (shield) on a blue sign; Dodge toward a foe to vault; Stun (bolt); Execution and Might Blast light up at full Might; the hand lands, boards and opens chests.';
  installOffer(document.getElementById('ow-install') as HTMLButtonElement, document.getElementById('ow-install-how')!);
  const onPauseWas = controls.onPause;
  void keysText; void TOUCH_HELP;
  controls.onPause = () => { onPauseWas(); if (controls.paused) { keysEl.textContent = controls.help(); drawSkills(); } };
  controls.onDevice = () => { if (controls.paused) keysEl.textContent = controls.help(); };

  // ---- the frame --------------------------------------------------------------------------------------------------------
  let last = performance.now(), time = 0, first = true, lastX = 0, lastZ = 0;
  const idle = { mx: 0, mz: 0, press: 0, hold: 0 };
  const v3 = new THREE.Vector3(), mtx = new THREE.Matrix4(), q = new THREE.Quaternion(), one = new THREE.Vector3(1, 1, 1), e3 = new THREE.Euler();
  const frames = ow.frames as number[];
  const long: { ms: number; js: number; render: number; building: boolean; sailing: boolean }[] = [];
  const boomFit = (x: number, y: number, z: number, ox: number, oy: number, oz: number) => {
    for (let i = 1; i <= 6; i++) {
      const f = i / 6, px = x + ox * f, py = y + oy * f, pz = z + oz * f;
      if (py < groundAt(px, pz) + 0.5 || inWall(px, py, pz) || inShip(px, py, pz) || inProp(px, py, pz)) return (i - 1) / 6;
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
  // the island's props stop it too: tents, towers, ruins, wrecks, trunks, rocks (view/solids.ts)
  const inProp = (x: number, y: number, z: number) => {
    for (const [id, s] of islands.solids) { const I = islands.built.get(id)!; if (Math.abs(I.x - x) < I.radius * 1.3 && Math.abs(I.z - z) < I.radius * 1.3 && s.at(x, y, z)) return true; }
    return false;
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

  // the friends in a co-op world wear the player's parts in another coat
  const friendLooks = [0x7a2e24, 0x2f6a3a, 0x6a5a20].map(tint => figures.look({ ...playerBuild, tint }));
  const shipAt = { x: 0, z: 0, yaw: 0, bob: 0 };
  /** frames drawn; frames and the longest run (s) with the player hidden from the camera; the biggest move between two
   *  frames that was no cut (m, per 1/60 s); frames closer than 1.6 m */
  let lastEb = 0;
  const cam = { frames: 0, blocked: 0, blockedNow: 0, blockedMost: 0, maxJump: 0, close: 0, running: 0, front: 0, frontNow: 0, frontMost: 0, maxJumpAt: 0, maxJumpSail: false, maxJumpWhy: '', cut: true, lx: 0, ly: 0, lz: 0 };

  const solo = !(worker instanceof RemoteSim);
  const captainsNear: CaptainNear[] = [];
  let entranceAt: { x: number; y: number; z: number; lx: number; ly: number; lz: number } | null = null, entranceShown = false;
  const showEntrance = (on: boolean) => {
    if (on === entranceShown) return;
    entranceShown = on; hud.show('ow-skip', on && solo && !entrance.boss); document.getElementById('ow-letterbox')!.classList.toggle('on', on && solo);
  };
  ow.entrance = entrance;
  ow.music = () => music.state();
  const frame = (now: number) => {
    requestAnimationFrame(frame);
    const start = performance.now();
    const realDt = Math.min(0.5, Math.max(0, (now - last) / 1000)), dt = Math.min(0.1, realDt); last = now; time += dt;
    if (frames.length < 20000) frames.push(dt * 1000);
    // a long frame, with what the page was doing before it (perf-bench reports these)
    if (dt > 0.018 && long.length < 200) long.push({ ms: Math.round(dt * 1000), js: +((ow.jsMs as number) || 0).toFixed(1), render: +((ow.renderMs as number) || 0).toFixed(1), building: islands.building, sailing: !!ow.sailing });
    const input = controls.read(dt);
    // a captain's entrance: alone, the fight waits while it plays and the press that skips it goes nowhere else
    const wasOn = entrance.on;
    // on the wall clock: a slow frame rate must not stretch it (software GL ran a 3.4 s entrance for 8 s)
    const holding = entrance.update(controls.paused ? 0 : realDt, !controls.paused && input.press !== 0) && solo;
    if (holding) input.press = 0;
    if (wasOn && !entrance.on) hud.skipEntrance();   // the overlord's card ends with the entrance
    showEntrance(entrance.on);
    // hitstop and an Execution's slow beat: the sim's clock waits or slows (a press carries to the next step)
    // a phone held upright shows "turn your phone" and the world waits behind it
    const upright = controls.device === 'touch' && innerHeight > innerWidth;
    worker.postMessage({ type: 'frame', dt: controls.paused || upright || holding ? 0 : fight.simDt(dt, now), input: upright ? idle : input, buf: spare }, spare ? [spare] : []);
    spare = null;
    if (!snap) return;
    const S = snap, px = S[1], py = S[2], pz = S[3], pyaw = S[4], pst = S[5];
    const sailing = pst === PS.SAIL;
    onShip = sailing;
    islands.streamer.update(px, pz, sailing ? Math.sin(S[13]) * S[14] : 0, sailing ? Math.cos(S[13]) * S[14] : 0);

    // the figures: poses, tells and blows (view/fight.ts)
    figures.begin(dt);
    fight.drawFoes(S, dt, now);
    // the camera's crowd: the foes fighting near the player, and the captain
    let nFight = 0, capFocus = false;
    const foes = S[26];
    for (let i = 0; i < foes; i++) {
      const k = HEAD + i * FOE_STRIDE, b = builds[S[k]];
      if (!b) continue;
      const x = S[k + 1], y = S[k + 2], z = S[k + 3], st = S[k + 5], flags = S[k + 10];
      if (flags & 1 && st !== FS.DEAD && nFight < camBodies.length && Math.hypot(x - px, z - pz) < 14) {
        const c = camBodies[nFight++]; c.x = x; c.y = y; c.z = z; c.radius = 0.5 * b.scale; c.height = 1.8 * b.scale; fighting.length = nFight; fighting[nFight - 1] = c;
      }
      if (flags & 4 && st !== FS.DEAD && flags & 1) { focus.x = x; focus.y = y; focus.z = z; focus.height = 2.3 * b.scale; capFocus = true; }
    }
    fighting.length = nFight;
    const tslot = S[18];
    if (tslot >= 0) {
      let found = false;
      for (let i = 0; i < foes; i++) { const k = HEAD + i * FOE_STRIDE; if (S[k] === tslot) { targetRing.position.set(S[k + 1], S[k + 2] + 0.06, S[k + 3]); found = true; break; } }
      targetRing.visible = found;
    } else targetRing.visible = false;

    // the ship (and the player at its helm while sailing)
    const pspeed = S[19];
    const sx = S[11], sz = S[12], syaw = S[13], bob = Math.sin(time * 1.3) * 0.25;
    ship.position.set(sx, 0.2 + bob, sz); ship.rotation.set(Math.sin(time * 0.9) * 0.03, syaw, Math.sin(time * 1.1) * 0.04, 'YXZ');
    sail.scale.set(1, 1, 1 + Math.min(1, S[14] / 20) * 3);
    // the player and co-op friends
    shipAt.x = sx; shipAt.z = sz; shipAt.yaw = syaw; shipAt.bob = bob;
    fight.drawHeroes(S, dt, playerLook, friendLooks, shipAt);
    sparks.update(dt, camera);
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
    if (first) { controls.yaw = pyaw; cam.cut = true; }
    const shot = rig.update({
      dt, snap: first, yaw: controls.yaw, pitch: controls.pitch, sinceHand: controls.sinceHand, aspect: camera.aspect,
      player: { x: sailing ? sx : px, y: sailing ? 1.5 : py, z: sailing ? sz : pz, radius: 0.45, height: 1.8, vx: sailing ? Math.sin(syaw) * S[14] : Math.sin(pyaw) * pspeed, vz: sailing ? Math.cos(syaw) * S[14] : Math.cos(pyaw) * pspeed, grounded: true, alive: pst !== PS.DEAD, facing: sailing ? syaw : pyaw },
      fighting, focus: capFocus ? focus : null, boomFit, distance: sailing ? 20 : 5.4,
    });
    first = false;
    controls.yaw = shot.yaw;
    // the entrance's shot: in front of the captain, a little to the side, at his face, pushing in slowly; blended
    // from and back to the rig's shot so the camera never cuts
    if (entranceDue && S[21] >= 0) {
      entrance.start(S[21], entranceDue.big, entranceDue.first); entranceDue = null;
      entranceAt = null;
    } else if (entranceDue && S[21] < 0) entranceDue = null;
    // Shadow of War cuts to a captain's introduction and cuts back: a swing of 30 m or more in half a second read as the
    // camera whipping across the island (the fourth review's 8.1 m jump), so the entrance is a clean cut both ways
    const eb = solo && entrance.on && entranceAt ? 1 : 0;
    if (eb !== lastEb) { cam.cut = true; lastEb = eb; }
    if (entrance.on) for (let i = 0; i < foes; i++) {
      const k = HEAD + i * FOE_STRIDE;
      if (S[k] !== entrance.slot) continue;
      // in front of him, where he faces (he turns to the player as he wakes), to the player's side of that
      const sc = S[k + 13] || 1, cx = S[k + 1], cy = S[k + 2], cz = S[k + 3], ux = Math.sin(S[k + 4]), uz = Math.cos(S[k + 4]);
      const push = 1 - 0.18 * Math.min(1, entrance.t / entrance.dur), dist = (2.6 + 1.6 * sc) * push;
      entranceAt = { x: cx + ux * dist - uz * 1.4 * sc, y: cy + 1.5 * sc, z: cz + uz * dist + ux * 1.4 * sc, lx: cx, ly: cy + 1.55 * sc, lz: cz };
      entranceAt.y = Math.max(entranceAt.y, groundAt(entranceAt.x, entranceAt.z) + 0.5);
    }
    if (eb > 0.001 && entranceAt) {
      const E = entranceAt, mix = (a: number, b: number) => a + (b - a) * eb;
      camera.position.set(mix(shot.x, E.x), mix(Math.max(shot.y, groundAt(shot.x, shot.z) + 0.4, 0.6), E.y), mix(shot.z, E.z));
      camera.lookAt(mix(shot.lx, E.lx), mix(shot.ly, E.ly), mix(shot.lz, E.lz));
    } else camera.position.set(shot.x, Math.max(shot.y, groundAt(shot.x, shot.z) + 0.4, 0.6), shot.z), camera.lookAt(shot.lx, shot.ly, shot.lz);
    // the camera's own numbers for the bench (finish-line row 12): the player hidden from it, a jump, too close
    {
      const tx = sailing ? sx : px, ty = (sailing ? 1.5 : py) + 1.4, tz = sailing ? sz : pz, cx = camera.position.x, cy = camera.position.y, cz = camera.position.z;
      const seen = boomFit(tx, ty, tz, cx - tx, cy - ty, cz - tz), jump = Math.hypot(cx - cam.lx, cy - cam.ly, cz - cam.lz), near = Math.hypot(cx - tx, cy - ty, cz - tz);
      cam.frames++;
      if (seen < 0.99) { cam.blocked++; cam.blockedNow += dt; cam.blockedMost = Math.max(cam.blockedMost, cam.blockedNow); } else cam.blockedNow = 0;
      if (!cam.cut && cam.frames > 1) { const j = jump / Math.max(dt, 1 / 240) * (1 / 60); if (j > cam.maxJump) { cam.maxJump = j; cam.maxJumpAt = time; cam.maxJumpSail = sailing; cam.maxJumpWhy = `dt ${dt.toFixed(3)} step ${jump.toFixed(2)} m, entrance ${eb.toFixed(2)}${entrance.on ? ' on' : ''}, fighting ${fighting.length}, focus ${capFocus}`; } }
      if (!sailing && near < 1.6) cam.close++;
      // running toward the lens: the camera looks back at his face with the way ahead off screen (the reviews' worst camera note)
      if (!sailing && pspeed > 2) {
        cam.running++;
        const off = Math.abs(((pyaw - shot.yaw) % (2 * Math.PI) + 3 * Math.PI) % (2 * Math.PI) - Math.PI);
        if (off > Math.PI * 0.6) { cam.front++; cam.frontNow += dt; cam.frontMost = Math.max(cam.frontMost, cam.frontNow); } else cam.frontNow = 0;
      } else cam.frontNow = 0;
      cam.cut = false; cam.lx = cx; cam.ly = cy; cam.lz = cz;
    }
    islands.near.cam.value.copy(camera.position); islands.near.player.value.set(sailing ? sx : px, sailing ? 1.5 : py, sailing ? sz : pz);
    if (Math.abs(camera.fov - shot.fov) > 0.01) { camera.fov = shot.fov; camera.updateProjectionMatrix(); }
    sea.update(camera.position.x, camera.position.z, time);
    // the rings: the sea darkens outward, and a storm walls off the rings the ship may not sail yet
    const ringNow = S[29], ringOpen = S[30];
    storm.update(ringOpen < d.rings.length - 1 ? d.rings[ringOpen].radius : 0, time);

    // the HUD
    const hp = S[7], maxHp = S[8], might = S[9], combo = S[10], level = S[15];
    hud.width('ow-hp-fill', hp / maxHp); hud.width('ow-might-fill', might); hud.show('ow-might', might >= 0.999);
    hud.set('ow-combo', combo >= 2 ? `${combo} hits${S[28] && might < 0.999 ? ` · Execution${controls.device === 'touch' ? '' : ` (${controls.key('execute')})`}` : ''}` : ''); hud.set('ow-level', bountyName && bountyName !== d.nemesis.bounty.tiers[0].name ? `Level ${level}  ·  ${bountyName}` : `Level ${level}`); hud.width('ow-xp-fill', S[16] / S[17]);
    const prompt = S[23];
    const ik = controls.key('interact'), act = prompt === 1 ? 'Land' : prompt === 2 ? 'Board' : prompt === 3 ? 'Open' : prompt === 4 ? 'Recruit' : '';
    hud.set('ow-prompt', ik && act ? `${ik}  ${prompt === 2 ? 'Board the ship' : prompt === 3 ? 'Open the chest' : prompt === 4 ? 'Recruit him  ·  or strike him down' : act}` : '');
    if (controls.touch.enabled) controls.touch.update(might, act, fight.signNear);
    const isl = d.islands[S[20]] ? d.islands[S[20]] : null;
    // the air eases to the ring's mood; the sun's shadow box follows the player (or the ship)
    const isLook = isl && !sailing ? islands.built.get(isl.id)?.look : undefined;
    air.update(ringNow, sailing ? S[11] : px, sailing ? S[12] : pz, dt, time, isLook?.fog ?? 0, isLook?.sky);
    islands.tick(time);
    // (the seventh review: "the fire still reads as a cone on a grey disc") a camp's fire glows and flickers, and throws
    // embers up, so it reads as fire at play distance
    fireT -= dt;
    if (fireT <= 0 && isl && !sailing) {
      fireT = 0.1;
      const I = islands.built.get(isl.id);
      if (I) for (const q of I.props) if (q.kind === 'poi-camp' && Math.abs(q.x - px) < 70 && Math.abs(q.z - pz) < 70) {
        const y = heightAt(I, q.x, q.z), f = 0.8 + 0.22 * Math.sin(time * 13 + q.x) + 0.12 * Math.sin(time * 29 + q.z);
        sparks.flash(FX.GLOW, q.x, y + 0.55 * q.s, q.z, 0xff7a22, 2.4 * f * q.s, 0.18);
        if (Math.sin(time * 7.3 + q.x * 3) > 0.3) sparks.burst(q.x, y + 0.7 * q.s, q.z, 0xffa040, 1, 1.1);
      }
    }
    // standing on an island still building (a teleport; a slow machine that only gets a few 3 ms pieces a second): the
    // player would fight on bare sea, so it builds in big pieces until it stands
    islands.urgent = !sailing && !!isl && islands.streamer.state(isl.id) !== 'ready';
    grass.update(px, pz, !sailing && isl && islands.streamer.state(isl.id) === 'ready' ? islands.built.get(isl.id) ?? null : null, time);
    if (frames.length % 30 === 0) sfx.seaLevel(sailing ? 1 : 0.35);
    // the songs: the ring's, or the boss's while he fights you; pause and death duck them
    captainsNear.length = 0;
    for (let i = 0; i < foes; i++) {
      const k = HEAD + i * FOE_STRIDE, flags = S[k + 10], id = slotCaptain[S[k]];
      if (!(flags & 4) || flags & 8 || !id) continue;
      captainsNear.push({ id, x: S[k + 1], z: S[k + 3], alive: S[k + 5] !== FS.DEAD, fighting: !!(flags & 1) });
    }
    sfx.mood = controls.paused ? 'pause' : pst === PS.DEAD ? 'death' : 'open';
    music.tick(dt, ringMusicView(d, ringNow, sailing ? { x: S[11], z: S[12] } : { x: px, z: pz }, captainsNear, controls.paused));
    hud.set('ow-where', isl ? (sailing ? `At sea  ·  ${d.rings[S[29]]?.name ?? ''}` : isl.name) : '');
    hud.show('ow-cap-bar', S[21] >= 0 && !entrance.on); hud.width('ow-cap-fill', capHp);
    compass(controls.yaw, sailing ? sx : px, sailing ? sz : pz, sailing ? -1 : S[20]);
    goal(S, controls.yaw, sailing ? sx : px, sailing ? sz : pz);
    hud.tick(dt);

    const js = performance.now() - start;
    renderer.render(scene, camera);
    ow.jsMs = js; ow.renderMs = performance.now() - start - js; ow.calls = renderer.info.render.calls; ow.tris = renderer.info.render.triangles;
    // the loading screen lifts once the island underfoot is drawn (it builds in pieces, so it can land a few frames late)
    if (!ow.ready && ready && (!isl || islands.streamer.state(isl.id) === 'ready')) { ow.ready = true; islands.counting = true; ow.loadMs = Math.round(performance.now() - t0); ow.readyAt = Math.round(performance.now()); document.getElementById('ow-loading')!.classList.add('gone'); }
    ow.state = pst; ow.x = px; ow.z = pz; ow.island = isl?.id; ow.sailing = sailing; ow.hp = hp; ow.foes = foes; ow.level = level; ow.xp = levelOf(d.progression, save?.xp ?? 0);
  };

  // the compass: each island's bearing along the top of the screen
  const marks = new Map<string, HTMLElement>();
  const compassEl = document.getElementById('ow-compass')!;
  for (const i of d.islands) { const m = document.createElement('div'); m.className = 'mark'; m.textContent = i.name; compassEl.appendChild(m); marks.set(i.id, m); }
  // labels never overlap: nearest islands first, and a label too close to one already shown is left out
  const shown: number[] = [];
  const compass = (yaw: number, x: number, z: number, here: number) => {
    const order = d.islands.map((i, k) => ({ i, k, dist: Math.hypot(i.x - x, i.z - z) })).sort((a, b) => a.dist - b.dist);
    shown.length = 0;
    for (const { i, k, dist } of order) {
      let m = marks.get(i.id)!;
      if (!m) { m = document.createElement('div'); m.className = 'mark'; compassEl.appendChild(m); marks.set(i.id, m); }   // a long-tail island, found as the ship sails
      const a = Math.atan2(Math.sin(Math.atan2(i.x - x, i.z - z) - yaw), Math.cos(Math.atan2(i.x - x, i.z - z) - yaw));
      const left = 50 - a / 1.2 * 45;
      // not the island you stand on, the near ones only, and room for the label (about 16% of the bar)
      const on = Math.abs(a) < 1.2 && dist > 120 && dist < 3500 && k !== here && shown.every(l => Math.abs(l - left) > 16);
      m.style.display = on ? '' : 'none';
      if (on) { shown.push(left); m.style.left = left.toFixed(1) + '%'; m.textContent = `${i.name} ${dist > 1000 ? (dist / 1000).toFixed(1) + ' km' : Math.round(dist) + ' m'}`; }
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
      : kind === OBJ.MARK ? `Explore the landmark  ·  ${far(dist)}`
      : kind === OBJ.SHIP ? (D ? `Back to the ship, then sail for ${D.name}` : 'Back to the ship')
      : kind === OBJ.SAIL ? `Sail for ${D?.name}  ·  ${far(dist)}`
      : kind === OBJ.BOSS ? `Beat ${boss ?? 'the captain'} at ${D?.name}  ·  ${far(dist)}`
      : kind === OBJ.HULL ? `Upgrade the hull to sail further out (${menuWord()})` : '');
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
  ow.bot = (on: boolean, kind?: 'test' | 'new', skill?: number) => worker.postMessage({ type: 'bot', on, kind, skill });
  ow.speed = (x: number) => worker.postMessage({ type: 'speed', x });
  ow.cam = cam;
  ow.crowd = (n: number) => worker.postMessage({ type: 'crowd', n });
  requestAnimationFrame(frame);
}

main().catch(e => {
  console.error(e);
  const l = document.getElementById('ow-loading');
  if (l) l.textContent = 'The open world did not load. Reload the page.';
});
