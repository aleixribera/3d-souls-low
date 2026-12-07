// Moved from js/levels/story-greybox.js by tools/migrate/to-modules.mjs.
import { late } from '../late.js';
// The Story frame's greybox (PLAN S2, js/story-run.js): plain grey rooms that prove the frame before any real level
// is built. A pair of foes, a group of three, the Pillager Captain in his hall, then a room of doors that pick the next
// boss. A zone's lantern (`lantern`, pass 409) is a checkpoint once lit: where a death brings you back, health full. A short opening
// shot and the Captain's entrance play as cutscenes. The second greybox is a small level behind one of the doors.
//   story: { boss, par: { time, damage }, doors: [{ id, x, z, yaw, to, trigger }], cutscenes: [{ id, at | trigger, shots }] }
//   a shot: { time, from, to, look, lookTo?, line? }: the camera moves from `from` to `to` ([x, y, z]) over `time` s,
//   looking at `look` (to `lookTo`); `line`: a caption under it.
const GREY = { floor: 0x5a5c60, wall: 0x6c6e72, light: 0xfff0dc };
const GREYBOX_ATMOSPHERE = { background: 0x2c2e34, fog: 0x383a40, fogDensity: 0.008,
  moon: { color: 0xfff4e6, intensity: 2.4, position: [-14, 22, -10] },
  ambient: { color: 0x8a8c96, intensity: 1.5 }, hemi: { sky: 0xb4b8c8, ground: 0x3a3832, intensity: 0.7 } };
const STORY_GREYBOX = {
  id: 'story-greybox', layout: 'rooms',
  name: 'Greybox: the Story frame',
  description: 'Two rooms of foes, the Pillager Captain, then the doors to the next boss.',
  help: 'Light the lanterns. A death brings you back to the last one lit.',
  wallHeight: 7, gateHeight: 5, gateThickness: 0.5,
  atmosphere: GREYBOX_ATMOSPHERE,
  start: { x: 4, z: 0, yaw: Math.PI / 2 },
  rooms: [
    { id: 'gb-start', rect: [0, 12, -6, 6], height: 6, ...GREY },
    { id: 'gb-hall-1', rect: [12, 20, -2, 2], height: 5, ...GREY },
    { id: 'gb-room-1', rect: [20, 40, -10, 10], height: 7, ...GREY },
    { id: 'gb-hall-2', rect: [40, 48, -2, 2], height: 5, ...GREY },
    { id: 'gb-room-2', rect: [48, 72, -12, 12], height: 7, ...GREY, pillars: [[56, -6], [56, 6]] },
    { id: 'gb-hall-3', rect: [72, 80, -2, 2], height: 5, ...GREY },
    { id: 'gb-arena', rect: [80, 110, -15, 15], height: 10, open: true, ...GREY, floor: 0x625a52 },
    { id: 'gb-hall-4', rect: [110, 114, -2, 2], height: 5, ...GREY },
    { id: 'gb-doors', rect: [114, 132, -8, 8], height: 7, ...GREY, floor: 0x585e66 },
  ],
  bonfires: [],
  gated: [
    { id: 'gb-pair', trigger: [20, 40, -10, 10], gate: { x: 40, z: 0, along: 'z', width: 4 }, lantern: { x: 37, z: 0, yaw: Math.PI / 2 },
      enemies: [{ enemy: 'hollow', spawn: { x: 32, z: -3, yaw: -Math.PI / 2 } }, { enemy: 'hollow', spawn: { x: 32, z: 3, yaw: -Math.PI / 2 } }] },
    { id: 'gb-group', trigger: [48, 72, -12, 12], gate: { x: 72, z: 0, along: 'z', width: 4 }, lantern: { x: 69, z: 0, yaw: Math.PI / 2 },
      enemies: [{ enemy: 'hollow', spawn: { x: 62, z: -6, yaw: -Math.PI / 2 } }, { enemy: 'hollow', spawn: { x: 62, z: 6, yaw: -Math.PI / 2 } },
                { enemy: 'rogue', spawn: { x: 66, z: 0, yaw: -Math.PI / 2 } }] },
    { id: 'gb-boss', trigger: [82, 110, -15, 15], gate: { x: 110, z: 0, along: 'z', width: 4 }, lantern: { x: 118, z: 0, yaw: Math.PI / 2 },
      enemies: [{ enemy: 'pillagerCaptain', spawn: { x: 100, z: 0, yaw: -Math.PI / 2 } }] },
  ],
  dispersed: [],
  story: {
    boss: 'pillagerCaptain',
    par: { time: 240, damage: 120 },
    doors: [
      { id: 'gb-door-b', x: 131.4, z: -4, yaw: -Math.PI / 2, to: 'story-greybox-b', trigger: [129.6, 132, -5.4, -2.6] },
      { id: 'gb-door-a', x: 131.4, z: 4, yaw: -Math.PI / 2, to: 'story-greybox', trigger: [129.6, 132, 2.6, 5.4] },
    ],
    cutscenes: [
      { id: 'gb-opening', at: 'start', shots: [
        { time: 2.4, from: [3, 3.4, -5], to: [9, 3.2, 4.5], look: [30, 1.4, 0], lookTo: [34, 1.4, 0] },
        { time: 3.2, from: [86, 5.5, -12], to: [91, 3.6, -5], look: [100, 2.2, 0], lookTo: [100, 2.6, 0], line: 'The Captain holds the far hall.' },
      ] },
      { id: 'gb-captain', trigger: [80, 86, -15, 15], shots: [
        { time: 2.6, from: [94, 2.2, -5], to: [95.5, 2.6, -2.5], look: [100, 2.4, 0], lookTo: [100, 2.8, 0], line: 'Another one for the cells.' },
      ] },
    ],
  },
};
// Behind the first door: one room and the Bell Warden, then a door back.
const STORY_GREYBOX_B = {
  id: 'story-greybox-b', layout: 'rooms',
  name: 'Greybox: the second level',
  description: 'The Bell Warden alone, then a door back.',
  help: 'The level a door led to.',
  wallHeight: 7, gateHeight: 5, gateThickness: 0.5,
  atmosphere: GREYBOX_ATMOSPHERE,
  start: { x: 4, z: 0, yaw: Math.PI / 2 },
  rooms: [
    { id: 'gbb-start', rect: [0, 12, -6, 6], height: 6, ...GREY },
    { id: 'gbb-hall', rect: [12, 18, -2, 2], height: 5, ...GREY },
    { id: 'gbb-arena', rect: [18, 44, -13, 13], height: 10, open: true, ...GREY, floor: 0x5e5a62 },
    { id: 'gbb-hall-2', rect: [44, 48, -2, 2], height: 5, ...GREY },
    { id: 'gbb-doors', rect: [48, 58, -6, 6], height: 7, ...GREY, floor: 0x585e66 },
  ],
  bonfires: [],
  gated: [
    { id: 'gbb-boss', trigger: [20, 44, -13, 13], gate: { x: 44, z: 0, along: 'z', width: 4 }, lantern: { x: 52, z: 0, yaw: Math.PI / 2 },
      enemies: [{ enemy: 'bellWarden', spawn: { x: 36, z: 0, yaw: -Math.PI / 2 } }] },
  ],
  dispersed: [],
  story: {
    boss: 'bellWarden',
    par: { time: 150, damage: 90 },
    doors: [{ id: 'gbb-door-a', x: 57.4, z: 0, yaw: -Math.PI / 2, to: 'story-greybox', trigger: [55.6, 58, -1.4, 1.4] }],
    cutscenes: [],
  },
};
const STORY_LEVELS = [STORY_GREYBOX, STORY_GREYBOX_B];

late.register({ get GREY() { return GREY; }, get GREYBOX_ATMOSPHERE() { return GREYBOX_ATMOSPHERE; }, get STORY_GREYBOX() { return STORY_GREYBOX; }, get STORY_GREYBOX_B() { return STORY_GREYBOX_B; }, get STORY_LEVELS() { return STORY_LEVELS; } });
export { GREY, GREYBOX_ATMOSPHERE, STORY_GREYBOX, STORY_GREYBOX_B, STORY_LEVELS };
