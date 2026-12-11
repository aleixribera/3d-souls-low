// The hit effects (src/ow/view/sparks.ts) side by side at one moment each, on the island's ground colour, for judging
// them alone (tools/ow-cloth-sheet.cjs --page ow-fx screenshots it): slash, arc, ring, glint, wind-up glows, smoke.
import * as THREE from 'three';
import { Sparks, FX } from '../../src/ow/view/sparks.ts';

const canvas = document.getElementById('c') as HTMLCanvasElement;
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setSize(innerWidth, innerHeight); renderer.toneMapping = THREE.ACESFilmicToneMapping;
const scene = new THREE.Scene(); scene.background = new THREE.Color(0x9cb8c4);
scene.add(new THREE.HemisphereLight(0xcfe6ff, 0x6b5a3a, 1.25));
const ground = new THREE.Mesh(new THREE.PlaneGeometry(400, 400), new THREE.MeshLambertMaterial({ color: 0x8fa848 })); ground.rotation.x = -Math.PI / 2; scene.add(ground);
const cam = new THREE.PerspectiveCamera(40, innerWidth / innerHeight, 0.1, 200);
cam.position.set(0, 3, 11); cam.lookAt(0, 0.9, 0);
const sp = new Sparks(); scene.add(sp.mesh, sp.group);
const xs = [-6, -3.6, -1.2, 1.2, 3.6, 6];
sp.flash(FX.SLASH, xs[0], 1.2, 0, 0xfff0d0, 1.8, 1, 0.5);
sp.flash(FX.ARC, xs[1], 1.2, 0, 0xff6a1c, 2.4, 1, 0.7);
sp.flash(FX.RING, xs[2], 0.06, 0, 0xffb060, 1.4, 1);
sp.flash(FX.GLOW, xs[3], 1.1, 0, 0xff2a10, 2.3, 1);
sp.flash(FX.GLOW, xs[4], 1.1, 0, 0x3a8cff, 1.6, 1);
for (let q = 0; q < 3; q++) sp.flash(FX.SMOKE, xs[5] + (q - 1) * 0.4, 0.4 + q * 0.4, 0, 0x8a8278, 1.6, 1, q * 1.7);
const t = Number(new URLSearchParams(location.search).get('t') || 0.12);
sp.update(t, cam);
renderer.render(scene, cam);
(window as unknown as { done: boolean }).done = true;
