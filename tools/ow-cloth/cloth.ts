// The cloth in motion, for judging it (tools/ow-cloth-sheet.cjs screenshots it): three outfits (the player's coat, a
// captain's cape, a robe) run, turn hard, stop, roll and swing, and the sheet shows each at the same moments.
// ?nocloth draws the outfits as baked (the look before the cloth).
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
renderer.shadowMap.enabled = true;
const scene = new THREE.Scene();
scene.add(new THREE.HemisphereLight(0xcfe6ff, 0x6b5a3a, 1.25));
const sun = new THREE.DirectionalLight(0xffe2b8, 3.0); sun.position.set(-5, 8, 4); scene.add(sun);
const ground = new THREE.Mesh(new THREE.PlaneGeometry(400, 400), new THREE.MeshLambertMaterial({ color: 0x6f9a48 })); ground.rotation.x = -Math.PI / 2; scene.add(ground);
const figures = new Figures(scene, geoms, d, 16, !q.has('nocloth'));
const base: FoeBuild = { archetype: 'x', region: '', seed: 0, parts: { body: 'body-lean', outfit: 'outfit-coat', armour: 'armour-none', weapon: 'weapon-cutlass' },
  traits: [], moveset: 'blade', hp: 0, speed: 0, scale: 1, guard: 0, tint: 0x6b4a2e, skin: 0xd8a882, attackRate: 1, redChance: 0, fleeBelow: 0, fleeWhenAlone: -1, fearMul: 0, guardFront: false, ignoresTurns: false, keepAway: 0 };
const rows = [
  { name: 'coat (the player)', L: figures.look(base) },
  { name: 'cape (a captain)', L: figures.look({ ...base, parts: { body: 'body-tall', outfit: 'outfit-cape', armour: 'armour-horned', weapon: 'weapon-greatsword' }, tint: 0x7a2420, scale: 1.1 }) },
  { name: 'sash (a raider)', L: figures.look({ ...base, parts: { body: 'body-lean', outfit: 'outfit-sash', armour: 'armour-none', weapon: 'weapon-club' }, tint: 0xa8432f }) },
  { name: 'robe', L: figures.look({ ...base, parts: { body: 'body-stocky', outfit: 'outfit-robe', armour: 'armour-crown', weapon: 'weapon-glaive' }, tint: 0x2c3e6a }) },
];
const shots = [[1.0, 'run'], [1.75, 'hard turn'], [2.3, 'stop'], [3.1, 'out of a roll'], [3.45, 'swing'], [4.36, 'struck'], [5.0, 'still, in the air']] as const;
const cols = shots.length, cw = innerWidth / cols, chh = innerHeight / rows.length;
const camera = new THREE.PerspectiveCamera(34, cw / chh, 0.1, 200);
renderer.setScissorTest(true); renderer.autoClear = false; renderer.setClearColor(0x9cb8c4);
const st = rows.map((_, i) => ({ x: i * 40, z: 0, yaw: 0, run: 0 }));
const dt = 1 / 60;
let shot = 0;
for (let f = 0; f <= 5.0 / dt + 1 && shot < cols; f++) {
  const t = f * dt;
  figures.begin(dt);
  rows.forEach((row, i) => {
    const s = st[i], o = figures.o;
    let act: number = ACT.RUN, p = 0, speed = 0;
    if (t < 1.5) speed = 6;
    else if (t < 2.0) { speed = 6; s.yaw += dt * Math.PI / 2 / 0.5; }
    else if (t < 2.6) speed = 0;
    else if (t < 3.1) { act = ACT.DODGE; p = (t - 2.6) / 0.5; speed = 6; }
    else if (t < 3.25) { act = ACT.WINDUP; p = (t - 3.1) / 0.15; }
    else if (t < 3.35) { act = ACT.STRIKE; p = (t - 3.25) / 0.1; }
    else if (t < 3.75) { act = ACT.FOLLOW; p = (t - 3.35) / 0.4; }
    s.x += Math.sin(s.yaw) * speed * dt; s.z += Math.cos(s.yaw) * speed * dt; s.run += speed * dt * 1.6;
    Object.assign(o, { run: s.run, speed: act === ACT.RUN ? speed : 0, strafe: 0, alt: 0, flash: 0, tell: 0, tellKind: 0, combat: t > 2.0, outline: true, atk: -1, sim: true });
    if (Math.abs(t - 4.3) < dt / 2) figures.hit(i, Math.sin(s.yaw), Math.cos(s.yaw), s.yaw, 1.2);
    figures.draw(row.L, i, s.x, 0, s.z, s.yaw, act, p);
  });
  figures.end();
  if (t + 1e-6 >= shots[shot][0]) {
    rows.forEach((row, i) => {
      const s = st[i];
      camera.position.set(s.x + 3.0, 1.7, s.z - 3.2); camera.lookAt(s.x, 0.95, s.z); camera.updateMatrixWorld();
      const x = shot * cw, y = innerHeight - (i + 1) * chh;
      renderer.setViewport(x, y, cw, chh); renderer.setScissor(x, y, cw, chh); renderer.clear();
      renderer.render(scene, camera);
      const el = document.createElement('div'); el.className = 'l'; el.textContent = `${row.name}: ${shots[shot][1]}`;
      el.style.left = (x + cw / 2) + 'px'; el.style.top = ((i + 1) * chh - 18) + 'px'; document.body.appendChild(el);
    });
    shot++;
  }
}
(window as unknown as { done: boolean }).done = true;
