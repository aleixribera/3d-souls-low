// Moved from js/levels/arena.js by tools/migrate/to-modules.mjs.
import { late } from '../late.js';
// The duel arena (Enemies menu).
const ARENA = {
  id: 'arena', layout: 'arena', name: 'Arena', fullTracking: true,
  halfX: 18, halfZ: 13, wallHeight: 1.3, wallThickness: 0.9, border: 0.7, grid: 4, outerGround: 160,
  pillarRing: { inset: 3.5, base: 1.9, size: 1.4 }, bonfireLight: 11,
  // (PLAN R5a, pass 495) the interim arena at sea for every Rush and Practice fight until a boss's island lands: a
  // wharf's plank deck inside these same walls (halfX/halfZ, so the collision and rush-curve are unchanged), rails,
  // piers and piles out into a cel sea. `sea: true` (scene.js buildArenaSea) replaces the old `ruins` stones.
  sea: true,
  // A dusk harbour (the picked look, darkened from Corvel's day): a deep sky, a cool moon, no grass or ash.
  atmosphere: { background: 0x3a5068, fog: 0x4a6078, fogDensity: 0.009,
                moon: { color: 0xffd2a0, intensity: 2.0, position: [-18, 9, -12] },
                ambient: { color: 0x56667c, intensity: 0.95 },
                hemi: { sky: 0x7a94b0, ground: 0x1e2a34, intensity: 0.6 },
                exposure: 0.92, dust: 0.04, rim: 0xb8d4ea, grade: { saturation: 1.08 },
                surface: { moss: 0, grime: 0.22 },
                sky: { zenith: 0x1c2e4e, sun: 0xffa870, sunDir: [-0.75, 0.2, -0.55] }, silhouettes: 0, grass: 0 },
  playerStart: { x: -6, z: 0, yaw: Math.PI / 2 }, enemyStart: { x: 6, z: 0, yaw: -Math.PI / 2 },
  groupSpacing: 7, groupWidth: 20,   // m between opponents fought together, and the widest their line may be
  bonfires: [{ id: 'arena-fire', x: 0, z: -10.8 }],
  help: '',
};

late.register({ get ARENA() { return ARENA; } });
export { ARENA };
