// A sheet of every key moment of every act, for judging the poses (tools/ow-pose-sheet.cjs screenshots it).
// ?swing=blade|heavy|reach|thrown picks the foe weapon; ?yaw=radians turns the figures; ?player shows the player's look.
import * as THREE from 'three';
import { FILES } from '../../src/ow/data/files.ts';
import { loadData } from '../../src/ow/sim/data.ts';
import { loadPack } from '../../src/ow/view/pack.ts';
import { Figures, ACT, TELL } from '../../src/ow/view/figures.ts';
import type { FoeBuild } from '../../src/ow/sim/foes.ts';

const q = new URLSearchParams(location.search);
const d = loadData(FILES);
const geoms = await loadPack(new URL('/', location.href));
const canvas = document.getElementById('c') as HTMLCanvasElement;
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setSize(innerWidth, innerHeight); renderer.toneMapping = THREE.ACESFilmicToneMapping;
const scene = new THREE.Scene();
scene.add(new THREE.HemisphereLight(0xcfe6ff, 0x6b5a3a, 1.25));
const sun = new THREE.DirectionalLight(0xffe2b8, 3.0); sun.position.set(-5, 8, 4); scene.add(sun);
const ground = new THREE.Mesh(new THREE.PlaneGeometry(200, 200), new THREE.MeshLambertMaterial({ color: 0x6f9a48 })); ground.rotation.x = -Math.PI / 2; scene.add(ground);
const figures = new Figures(scene, geoms, d, 120);
const weapon = { blade: 'weapon-cutlass', heavy: 'weapon-axe', reach: 'weapon-spear', thrown: 'weapon-javelins' }[q.get('swing') || 'blade'] || 'weapon-cutlass';
const build: FoeBuild = { archetype: 'x', region: '', seed: 0, parts: { body: 'body-lean', outfit: q.has('player') ? 'outfit-coat' : 'outfit-vest', armour: 'armour-none', weapon },
  traits: [], moveset: q.get('swing') || 'blade', hp: 0, speed: 0, scale: 1, guard: 0, tint: q.has('player') ? 0x6b4a2e : 0x8a3b2a, skin: 0xd8a882, attackRate: 1, redChance: 0, fleeBelow: 0, fleeWhenAlone: -1, fearMul: 0, guardFront: false, ignoresTurns: false, keepAway: 0 };
const L = figures.look(build);
type Cell = [string, number, number, Partial<{ speed: number; strafe: number; alt: number; combat: boolean; tell: number; tellKind: number; run: number }>];
const A = ACT;
const cells: Cell[] = [
  ['idle', A.IDLE, 0, { combat: false }], ['guard', A.IDLE, 0, { combat: true }], ['run', A.RUN, 0, { speed: 6, run: 1.2 }], ['run b', A.RUN, 0, { speed: 6, run: 1.2 + Math.PI / 2 }],
  ['circle', A.RUN, 0, { speed: 2.5, run: 1.0, combat: true }], ['strafe', A.RUN, 0, { speed: 2.5, run: 1.0, strafe: 1, combat: true }], ['sail', A.SAIL, 0, {}], ['blast', A.BLAST, 0.6, {}],
  ['windup .5', A.WINDUP, 0.5, { tell: 0.6, tellKind: TELL.BLUE }], ['windup 1', A.WINDUP, 1, { tell: 1, tellKind: TELL.BLUE }], ['strike .3', A.STRIKE, 0.3, {}], ['strike 1', A.STRIKE, 1, {}],
  ['follow 1', A.FOLLOW, 1, {}], ['recover .5', A.RECOVER, 0.5, {}], ['back coil', A.WINDUP, 1, { alt: 1, tell: 1, tellKind: TELL.RED }], ['back hit', A.STRIKE, 1, { alt: 1 }],
  ['back follow', A.FOLLOW, 1, { alt: 1 }], ['counter .2', A.COUNTER, 0.2, {}], ['counter .6', A.COUNTER, 0.6, {}], ['stagger .1', A.STAGGER, 0.1, {}],
  ['stun', A.STUN, 1, {}], ['down .2', A.DOWN, 0.2, {}], ['down 2', A.DOWN, 2, {}], ['exec .45', A.EXECUTE, 0.45, {}],
  ['exec .6', A.EXECUTE, 0.6, {}], ['exec .8', A.EXECUTE, 0.8, {}], ['dodge .3', A.DODGE, 0.3, {}], ['vault .5', A.VAULT, 0.5, {}],
];
const cols = 7, yaw = Number(q.get('yaw') ?? 0.6);
const rows = Math.ceil(cells.length / cols), cw = innerWidth / cols, chh = innerHeight / rows;
const camera = new THREE.PerspectiveCamera(32, cw / chh, 0.1, 100);
camera.position.set(0, 1.6, 5.2); camera.lookAt(0, 0.85, 0); camera.updateMatrixWorld();
renderer.setScissorTest(true); renderer.autoClear = false;
renderer.setClearColor(0x9cb8c4);
cells.forEach(([name, act, p, opt], i) => {
  const cx = i % cols, cy = Math.floor(i / cols);
  figures.begin(1 / 60);
  Object.assign(figures.o, { run: 0, speed: 0, strafe: 0, alt: 0, flash: 0, tell: 0, tellKind: 0, combat: true, outline: true }, opt);
  figures.draw(L, i, 0, 0, 0, yaw, act, p);
  figures.end();
  const x = cx * cw, y = innerHeight - (cy + 1) * chh;
  renderer.setViewport(x, y, cw, chh); renderer.setScissor(x, y, cw, chh); renderer.clear();
  renderer.render(scene, camera);
  const el = document.createElement('div'); el.className = 'l'; el.textContent = name;
  el.style.left = (x + cw / 2) + 'px'; el.style.top = ((cy + 1) * chh - 18) + 'px'; document.body.appendChild(el);
});
(window as unknown as { done: boolean }).done = true;
