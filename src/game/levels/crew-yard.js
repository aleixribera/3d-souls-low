// Moved from js/levels/crew-yard.js by tools/migrate/to-modules.mjs.
import { TEST_DEFS } from '../data/test-enemies.js';
import { ENEMY_BY_ID } from '../data/enemies.js';
import { ARENA } from './arena.js';
import { ALL_LEVELS, TEST_LEVELS } from '../data/levels.js';
import { late } from '../late.js';
// Test Grounds (#dev): a duel against each of the Pillager Captain's crew (PLAN S4, js/data/corvel-crew.js), in the duel
// arena under plain daylight (as js/levels/kit-shifts.js): the foes read, not the art (the look comes with the Captain's
// level). Fought together: Practice, "Fight several at once" (or tools/crew-clip.cjs). Loaded after data/levels.js.
const CREW_YARD = (({ ruins, bonfires, ...arena }) => ({
  ...arena, id: 'crew-yard', name: 'Test: The Captain\'s Crew',
  description: 'The duel arena in daylight, for the Pillager Captain\'s crew.',
  help: 'Test: parry a Torchboy near his friends; back off from the Brute; chase a Rat.',
  atmosphere: { background: 0x9fb6c8, fog: 0xa8bccb, fogDensity: 0.006,
                moon: { color: 0xfff2dc, intensity: 2.6, position: [-14, 16, -8] },
                ambient: { color: 0x8890a0, intensity: 1.5 },
                hemi: { sky: 0xcfe2f2, ground: 0x6a6458, intensity: 0.7 },
                exposure: 1.05, ash: 0, dust: 0.1, grade: { saturation: 1.05 },
                surface: { moss: 0, grime: 0.15 } },
  bonfires: [], dispersed: [],
}))(ARENA);
TEST_LEVELS.push(CREW_YARD); ALL_LEVELS.push(CREW_YARD);
for (const id of ['torchboy', 'pillagerBrute', 'roofRat']) {
  const d = { ...ENEMY_BY_ID[id], id: 'crewYard' + id[0].toUpperCase() + id.slice(1), name: `Crew: ${ENEMY_BY_ID[id].name}`,
    arena: CREW_YARD.id, playerStart: { x: -5, z: 0, yaw: Math.PI / 2 }, enemyStart: { x: 5, z: 0, yaw: -Math.PI / 2 } };
  TEST_DEFS.push(d); ENEMY_BY_ID[d.id] = d;
}

late.register({ get CREW_YARD() { return CREW_YARD; } });
export { CREW_YARD };
