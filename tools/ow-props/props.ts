// Props from the parts pack side by side (tools/ow-cloth-sheet.cjs --page ow-props screenshots it), for judging their
// shapes: ?names=prop-rock,poi-wreck (glTF is Y up, as the page draws it).
import * as THREE from 'three';
import { loadPack } from '../../src/ow/view/pack.ts';
import * as code from '../../src/ow/view/props.ts';

const q = new URLSearchParams(location.search);
const names = (q.get('names') || 'prop-rock,poi-wreck').split(',');
const geoms = await loadPack(new URL('/', location.href));
const canvas = document.getElementById('c') as HTMLCanvasElement;
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setSize(innerWidth, innerHeight); renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.setScissorTest(true);
const scene = new THREE.Scene(); scene.background = new THREE.Color(0x9cb8c4);
scene.add(new THREE.HemisphereLight(0xcfe6ff, 0x6b5a3a, 1.25));
const sun = new THREE.DirectionalLight(0xffe2b8, 3.0); sun.position.set(-5, 8, 6); scene.add(sun);
const ground = new THREE.Mesh(new THREE.PlaneGeometry(400, 400), new THREE.MeshLambertMaterial({ color: 0xd8c690 })); ground.rotation.x = -Math.PI / 2; scene.add(ground);
const w = innerWidth / names.length;
names.forEach((n, i) => {
  const fn = (code as Record<string, unknown>)[n];
  const g = typeof fn === 'function' ? (fn as () => THREE.BufferGeometry)() : geoms.get(n)!; g.computeBoundingSphere();
  const m = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: typeof fn !== 'function' }));
  m.position.x = i * 100; scene.add(m);
  const r = g.boundingSphere!.radius, c = g.boundingSphere!.center;
  const cam = new THREE.PerspectiveCamera(35, w / innerHeight, 0.1, 500);
  cam.position.set(i * 100 + c.x + r * 1.6, c.y + r * 1.1, c.z + r * 2.2); cam.lookAt(i * 100 + c.x, c.y, c.z);
  renderer.setViewport(i * w, 0, w, innerHeight); renderer.setScissor(i * w, 0, w, innerHeight);
  renderer.render(scene, cam);
});
(window as unknown as { done: boolean }).done = true;
