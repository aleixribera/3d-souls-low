// Motion strips: one figure stepped through time, a row per move, a column per frame (tools/ow-pose-sheet.cjs --page
// ow-motion screenshots it). For judging how a move flows (anticipation, the snap, follow-through, settle) and how a
// run sets off, carries and stops, not only its key poses. ?swing=blade|heavy|reach picks the weapon.
import * as THREE from 'three';
import { FILES } from '../../src/ow/data/files.ts';
import { loadData } from '../../src/ow/sim/data.ts';
import { loadPack } from '../../src/ow/view/pack.ts';
import { Figures, ACT } from '../../src/ow/view/figures.ts';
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
const ground = new THREE.Mesh(new THREE.PlaneGeometry(400, 400), new THREE.MeshLambertMaterial({ color: 0x6f9a48 })); ground.rotation.x = -Math.PI / 2; scene.add(ground);
const figures = new Figures(scene, geoms, d, 40, false);
const weapon = { blade: 'weapon-cutlass', heavy: 'weapon-axe', reach: 'weapon-spear' }[q.get('swing') || 'blade'] || 'weapon-cutlass';
const build: FoeBuild = { archetype: 'x', region: '', seed: 0, parts: { body: 'body-lean', outfit: 'outfit-coat', armour: 'armour-none', weapon },
  traits: [], moveset: q.get('swing') || 'blade', hp: 0, speed: 0, scale: 1, guard: 0, tint: 0x6b4a2e, skin: 0xd8a882, attackRate: 1, redChance: 0, fleeBelow: 0, fleeWhenAlone: -1, fearMul: 0, guardFront: false, ignoresTurns: false, keepAway: 0 };
const L = figures.look(build);
const FR = 10, DT = 1 / 60;
/** a row: its name, and per 60 Hz step what the figure does (act, phase, speed, combat) */
type Step = { act: number; p: number; speed: number; combat: boolean; yawRate?: number };
const swing = (alt: number, sw = -1): Step[] => {
  const out: Step[] = [];
  for (let i = 0; i < 18; i++) out.push({ act: ACT.WINDUP, p: i / 18, speed: 0, combat: true });
  for (let i = 0; i < 8; i++) out.push({ act: ACT.STRIKE, p: i / 8, speed: 0, combat: true });
  for (let i = 0; i < 8; i++) out.push({ act: ACT.FOLLOW, p: i / 8, speed: 0, combat: true });
  for (let i = 0; i < 14; i++) out.push({ act: ACT.RECOVER, p: i / 14, speed: 0, combat: true });
  return out.map(s => ({ ...s, alt, sw } as Step & { alt: number; sw: number }));
};
const runFor = (n: number, sp: (i: number) => number, combat = false): Step[] => Array.from({ length: n }, (_, i) => ({ act: ACT.RUN, p: 0, speed: sp(i), combat }));
const rows: [string, Step[]][] = [
  ['run cycle', runFor(48, () => 7)],
  ['walk cycle', runFor(60, () => 3)],
  ['set off', runFor(30, i => Math.min(7, i * 0.5))],
  ['stop', [...runFor(10, () => 7), ...runFor(30, i => Math.max(0, 7 - i * 0.65))]],
  ['forehand', swing(0)],
  ['backhand', swing(1)],
  ['thrust', swing(0, 2)],
  ['leap', swing(0, 5)],
  ['heavy', swing(0, 1)],
  ['spin', swing(0, 6)],
];
const yaw = Number(q.get('yaw') ?? 1.2);
const cw = innerWidth / FR, chh = innerHeight / rows.length;
const camera = new THREE.PerspectiveCamera(30, cw / chh, 0.1, 100);
renderer.setScissorTest(true); renderer.autoClear = false; renderer.setClearColor(0x9cb8c4);
rows.forEach(([name, steps], r) => {
  const id = r;
  figures.reset(id);
  const every = Math.max(1, Math.floor(steps.length / FR));
  let shot = 0;
  for (let i = 0; i < steps.length && shot < FR; i++) {
    const s = steps[i] as Step & { alt?: number; sw?: number };
    figures.begin(DT);
    Object.assign(figures.o, { run: 0, speed: s.speed, strafe: 0, alt: s.alt ?? 0, flash: 0, tell: 0, tellKind: 0, combat: s.combat, outline: true, atk: -1, swing: s.sw ?? -1, sim: false });
    figures.draw(L, id, 0, 0, 0, yaw, s.act, s.p);
    figures.end();
    if (i % every !== every - 1) continue;
    const x = shot * cw, y = innerHeight - (r + 1) * chh;
    camera.aspect = cw / chh; camera.position.set(Math.sin(yaw + 1.5708) * 4.4, 1.3, Math.cos(yaw + 1.5708) * 4.4); camera.lookAt(0, 0.9, 0); camera.updateProjectionMatrix();
    renderer.setViewport(x, y, cw, chh); renderer.setScissor(x, y, cw, chh); renderer.clear();
    renderer.render(scene, camera);
    if (shot === 0) { const el = document.createElement('div'); el.className = 'l'; el.textContent = name; el.style.left = (x + 40) + 'px'; el.style.top = (r * chh + 4) + 'px'; document.body.appendChild(el); }
    shot++;
  }
});
(window as unknown as { done: boolean }).done = true;
