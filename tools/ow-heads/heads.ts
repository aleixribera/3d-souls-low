// The foes' heads in a row (tools/ow-cloth-sheet.cjs --page ow-heads screenshots it): every headwear and hair the
// library holds, on Greenreach raiders, for judging that a crowd reads apart at a glance.
import * as THREE from 'three';
import { FILES } from '../../src/ow/data/files.ts';
import { loadData } from '../../src/ow/sim/data.ts';
import { loadPack } from '../../src/ow/view/pack.ts';
import { Figures, ACT } from '../../src/ow/view/figures.ts';
import { buildFoe } from '../../src/ow/sim/foes.ts';

const d = loadData(FILES);
const geoms = await loadPack(new URL('/', location.href));
const canvas = document.getElementById('c') as HTMLCanvasElement;
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setSize(innerWidth, innerHeight); renderer.toneMapping = THREE.ACESFilmicToneMapping;
const scene = new THREE.Scene(); scene.background = new THREE.Color(0x9cb8c4);
scene.add(new THREE.HemisphereLight(0xcfe6ff, 0x6b5a3a, 1.25));
const sun = new THREE.DirectionalLight(0xffe2b8, 3.0); sun.position.set(-5, 8, 6); scene.add(sun);
const ground = new THREE.Mesh(new THREE.PlaneGeometry(400, 400), new THREE.MeshLambertMaterial({ color: 0x6f9a48 })); ground.rotation.x = -Math.PI / 2; scene.add(ground);
const heads = [...d.parts.values()].filter(p => p.slot === 'head').map(p => p.id);
const figures = new Figures(scene, geoms, d, heads.length + 4, false);
const looks = heads.map((h, i) => figures.look(buildFoe(d, 'raider', 'greenreach', 100 + i, undefined, { head: h, armour: 'armour-none' })));
const gap = 1.1, w = (looks.length - 1) * gap;
for (let f = 0; f < 3; f++) {
  figures.begin(1 / 60);
  looks.forEach((L, i) => {
    Object.assign(figures.o, { run: 0, speed: 0, strafe: 0, alt: 0, flash: 0, tell: 0, tellKind: 0, combat: false, outline: true, atk: -1, sim: true });
    figures.draw(L, i, i * gap - w / 2, 0, 0, Math.PI + (i % 2 ? 0.35 : -0.35), ACT.RUN, 0);
  });
  figures.end();
}
const camera = new THREE.PerspectiveCamera(30, innerWidth / innerHeight, 0.1, 200);
camera.position.set(0, 2.2, -w * 0.95 - 2); camera.lookAt(0, 1.3, 0);
renderer.render(scene, camera);
heads.forEach((h, i) => {
  const v = new THREE.Vector3(i * gap - w / 2, 0.05, 0).project(camera);
  const el = document.createElement('div'); el.className = 'l'; el.textContent = h.replace('head-', '');
  el.style.left = ((v.x + 1) / 2 * innerWidth) + 'px'; el.style.top = ((1 - v.y) / 2 * innerHeight) + 'px'; document.body.appendChild(el);
});
(window as unknown as { done: boolean }).done = true;
