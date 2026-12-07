// Moved from js/levels/kit-rooms.js by tools/migrate/to-modules.mjs.
import { TEST_DEFS } from '../data/test-enemies.js';
import { ENEMY_BY_ID } from '../data/enemies.js';
import { ALL_LEVELS, TEST_LEVELS } from '../data/levels.js';
import { KIT_SHIFTS } from './kit-shifts.js';
import { late } from '../late.js';
// Greybox rooms for the arena kit's mechanics 2-6 (PLAN S3, js/arena-kit.js; pass 211): each the duel arena with plain
// walls and daylight (the shifting room's, js/levels/kit-shifts.js), one mechanic in it, and a Practice duel (Test
// Grounds, #dev) against the Pillager Captain fought there. Loaded after kit-shifts.js: they add themselves to the test
// levels and the test duels.
const KIT_ROOMS = (() => {
  const room = (id, name, description, fields) => ({ ...KIT_SHIFTS, shifts: undefined, id, name, description, help: 'Test: use the room against him.', ...fields });
  const rooms = [
    room('kit-props', 'Kit: Barrels', 'Barrels to kick: walk or roll into one and it flies; it strikes him if it meets him.', {
      kickables: [[-9, -5], [-9, 5], [-2, -7], [-2, 7], [2, -3], [2, 3], [9, -6], [9, 6], [-4, 0], [12, 0]].map(([x, z], i) => ({ id: 'barrel-' + i, at: [x, z] })) }),
    room('kit-air', 'Kit: Launch Pads', 'Pads throw you high over the floor: strike from the air as you fall on him.', {
      pads: [{ id: 'west', at: [-9, 0], height: 4, to: [-1, 0] }, { id: 'east', at: [9, 0], height: 4, to: [1, 0] },
             { id: 'north', at: [0, 8], height: 4, to: [0, 1] }, { id: 'south', at: [0, -8], height: 4, to: [0, -1] }] }),
    room('kit-traps', 'Kit: Spike Plates', 'Spike plates spring in turn and hurt whoever stands on them, him too.', {
      spikes: [[-8, -6, 0], [0, -6, 1], [8, -6, 2], [-8, 0, 1], [0, 0, 2], [8, 0, 0], [-8, 6, 2], [0, 6, 0], [8, 6, 1]].map(([x, z, n], i) =>
        ({ id: 'plate-' + i, rect: [x - 2, x + 2, z - 2, z + 2], period: 4.5, up: 1, offset: n * 1.5, damage: 20, foeDamage: 110 })) }),
    room('kit-belts', 'Kit: Moving Floor', 'Two belts run opposite ways down the arena and carry whoever stands on them.', {
      belts: [{ id: 'north', rect: [-15, 15, 2.5, 7.5], flow: [4, 0] }, { id: 'south', rect: [-15, 15, -7.5, -2.5], flow: [-4, 0] }] }),
    room('kit-ropes', 'Kit: Ropes', 'Two ropes cross over the arena: step on an end to ride; strike to drop on him.', {
      ropes: [{ id: 'sw-ne', from: [-12, -7], to: [12, 7], height: 5.5 }, { id: 'se-nw', from: [12, -7], to: [-12, 7], height: 5.5 }] }),
  ];
  for (const r of rooms) delete r.shifts;
  return rooms;
})();
const KIT_ROOM_DUELS = [['kitPropsCaptain', 'kit-props', 'Barrels'], ['kitAirCaptain', 'kit-air', 'Launch Pads'], ['kitTrapsCaptain', 'kit-traps', 'Spike Plates'],
  ['kitBeltsCaptain', 'kit-belts', 'Moving Floor'], ['kitRopesCaptain', 'kit-ropes', 'Ropes']].map(([id, arena, name]) => ({
  ...ENEMY_BY_ID.pillagerCaptain, id, name: 'Kit: Captain, ' + name, description: `The Pillager Captain in the arena kit's ${name.toLowerCase()} greybox.`,
  arena, playerStart: { x: -5, z: 0, yaw: Math.PI / 2 }, enemyStart: { x: 5, z: 0, yaw: -Math.PI / 2 },
}));
for (const L of KIT_ROOMS) { TEST_LEVELS.push(L); ALL_LEVELS.push(L); }
for (const d of KIT_ROOM_DUELS) { TEST_DEFS.push(d); ENEMY_BY_ID[d.id] = d; }

late.register({ get KIT_ROOMS() { return KIT_ROOMS; }, get KIT_ROOM_DUELS() { return KIT_ROOM_DUELS; } });
export { KIT_ROOMS, KIT_ROOM_DUELS };
