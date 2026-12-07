// Moved from js/levels/kit-shifts.js by tools/migrate/to-modules.mjs.
import { TEST_DEFS } from '../data/test-enemies.js';
import { ENEMY_BY_ID } from '../data/enemies.js';
import { ARENA } from './arena.js';
import { ALL_LEVELS, TEST_LEVELS } from '../data/levels.js';
import { late } from '../late.js';
// Greybox for the arena kit's first mechanic (PLAN S3, js/arena-kit.js `shifts`): the duel arena with plain walls, and
// a Practice duel (Test Grounds, #dev) against the Pillager Captain fought in it. At three quarters of his health the
// floor's two ends catch fire; under half, the walls close in round the middle. Loaded after data/levels.js: it adds
// itself to the test levels and the test duels.
const KIT_SHIFTS = (({ ruins, bonfires, ...arena }) => ({
  ...arena, id: 'kit-shifts', name: 'Kit: Shifting Arena',
  description: 'The arena changes mid-fight: its ends burn, then its walls close in.',
  help: 'Test: watch the floor and the walls.',
  // Plain daylight greybox: the mechanic reads, not the art (the look comes with the level that uses it).
  atmosphere: { background: 0x9fb6c8, fog: 0xa8bccb, fogDensity: 0.006,
                moon: { color: 0xfff2dc, intensity: 2.6, position: [-14, 16, -8] },
                ambient: { color: 0x8890a0, intensity: 1.5 },
                hemi: { sky: 0xcfe2f2, ground: 0x6a6458, intensity: 0.7 },
                exposure: 1.05, ash: 0, dust: 0.1, grade: { saturation: 1.05 },
                surface: { moss: 0, grime: 0.15 } },
  bonfires: [], dispersed: [],
  shifts: [
    { id: 'ends-burn', at: { health: 0.75 }, warn: 3,
      hazards: [{ id: 'west-end', rect: [-18, -9, -13, 13], dps: 14 }, { id: 'east-end', rect: [9, 18, -13, 13], dps: 14 }] },
    { id: 'walls-close', at: { health: 0.45 }, warn: 3, bounds: { halfX: 13, halfZ: 8 }, close: 5 },   // the burning ends stay 4 m deep inside
  ],
}))(ARENA);
TEST_LEVELS.push(KIT_SHIFTS); ALL_LEVELS.push(KIT_SHIFTS);
const KIT_SHIFTS_DUEL = {
  ...ENEMY_BY_ID.pillagerCaptain, id: 'kitShiftsCaptain', name: 'Kit: Captain, Shifting Arena',
  description: 'The Pillager Captain in the greybox where the arena changes mid-fight.',
  arena: KIT_SHIFTS.id, playerStart: { x: -5, z: 0, yaw: Math.PI / 2 }, enemyStart: { x: 5, z: 0, yaw: -Math.PI / 2 },
};
TEST_DEFS.push(KIT_SHIFTS_DUEL); ENEMY_BY_ID[KIT_SHIFTS_DUEL.id] = KIT_SHIFTS_DUEL;

late.register({ get KIT_SHIFTS() { return KIT_SHIFTS; }, get KIT_SHIFTS_DUEL() { return KIT_SHIFTS_DUEL; } });
export { KIT_SHIFTS, KIT_SHIFTS_DUEL };
