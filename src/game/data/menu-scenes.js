// Moved from js/data/menu-scenes.js by tools/migrate/to-modules.mjs.
import { late } from '../late.js';
// The menus' scenes (PLAN S2b): what stands behind the title, Boss Rush's menu and the Story menu, drawn live by
// js/lobby-scene.js. Everything here is named by id, never built here: each piece is a prop drawn by its look in
// PROP_LOOKS (js/town.js, js/props-world.js), and the party is the player's own body (PLAYER_DEF.look.model). A new model
// for any of them shows in the menus with no work on the menus.
//   atmosphere  the light and sky, as a level's (js/scene.js applyAtmosphere, js/visuals.js).
//   pieces      [{ prop, x, y, z, yaw, scale, ...its own options (`color`, `size`, `w`, `d`) }], y and yaw default 0.
//   party       where the party stands: `at` (x, z), `floor` (y), `facing` (rad, 0 = +z: away from the camera), each
//               body's `slots` [to the camera's right, away from it] in m, you first, each turned `turn` rad off facing
//               the camera, alternately.
//   camera      `distance` m from the party towards the camera, `height` m above the floor, looking at `lookHeight`,
//               stepping `shift` m left on a landscape screen (the figures stand clear of the menu on the left), and
//               swinging round by up to `drift.angle` rad over `drift.period` s (still with reduced motion).
// The scenes are one stage, each shown alone (js/lobby-scene.js): the stage's sky and look are the first scene's, and a
// switch changes only the light (sun, fog, ambient), so keep every scene's atmosphere MENU_DAYLIGHT.
// Pass 228: in the game's look, Bright and Bold (VISION; docs/style/board-1-boardc.jpg): its noon sun, sky and grade
// (tools/style-boards/directions.cjs `boardc`), the sun behind the camera so the party is lit, and the board's sea,
// ship, pier, islands and clouds (js/props-world.js).
const MENU_DAYLIGHT = sun => ({
  // (pass 267) the levels' noon since pass 263 (js/levels/corvel.js): the game's exposure (CONFIG.VISUALS.exposure, not
  // 1.1), the fog the sky's blue (not a milky pale), less hemisphere fill so the shadows keep their bands.
  background: 0x8ec4f0, fog: 0x8ec4f0, fogDensity: 0.0012,   // the board's fog thinned: at 0.0035 a milky haze lay over the deck shots (pass 228's judges)
  moon: { color: 0xfff0d8, intensity: 3.4, position: sun }, ambient: { color: 0xa8b4d0, intensity: 1.35 },
  hemi: { sky: 0x9ccaf8, ground: 0x6a4c30, intensity: 0.7 }, ash: 0, dust: 0, rim: 0xfff0c0,
  grade: { shadowTint: [0.84, 0.9, 1.16], highlightTint: [1.05, 1.0, 0.92], saturation: 1.2 }, surface: { moss: 0.1, grime: 0.45 },
  sky: { zenith: 0x2a74d8, sun: 0xfff2c8, sunDir: sun.map(v => v / Math.hypot(...sun)) },
});
// The ship's deck top (js/props-world.js ship: its planks are 0.05 m thick on y 0): the party and the deck's loose
// pieces stand on it, not in it (tests/lobby-deck.cjs checks it).
const DECK = 0.05;
const MENU_SCENES = {
  // Boss Rush and the title: the party on your ship's deck, out at sea among islands.
  deck: {
    atmosphere: MENU_DAYLIGHT([-22, 40, 30]),
    pieces: [
      { prop: 'sea', y: -1.4, hulls: [[0, 0.5, 3.35, 9.9]], boxes: [[-46, -110, 14, 12], [70, -150, 22, 18], [-120, -20, 12, 10]] }, { prop: 'ship' },
      { prop: 'barrel', x: 2.3, z: 0.6, y: DECK }, { prop: 'barrel', x: 2.35, z: -0.3, y: DECK }, { prop: 'barrel', x: 2.3, z: 0.15, y: DECK + 0.8 },
      { prop: 'crate', x: -2.2, z: -0.8, y: DECK, yaw: 0.2 }, { prop: 'crate', x: -2.25, z: -1.8, y: DECK }, { prop: 'crate', x: -2.2, z: -1.3, y: DECK + 0.9, yaw: -0.3 },
      { prop: 'barrel', x: -2.3, z: -2.9, y: DECK },
      { prop: 'island', x: -46, y: -1.4, z: -110, size: 44 }, { prop: 'palm', x: -38, y: -0.8, z: -96, yaw: 0.6 },
      { prop: 'island', x: 70, y: -1.4, z: -150, size: 70 }, { prop: 'palm', x: 58, y: -0.8, z: -125 }, { prop: 'palm', x: 64, y: -0.8, z: -124, yaw: 2 },
      { prop: 'island', x: -120, y: -1.4, z: -20, size: 36 },
      { prop: 'clouds', at: [[-70, 52, -150, 110, 1], [45, 64, -165, 150, 2], [140, 46, -95, 100, 3], [-150, 40, -45, 100, 4]] },
    ],
    party: { at: [0, 2.6], floor: DECK, facing: Math.PI, turn: 0.25,
             slots: [[0, 0], [-1.3, 0.9], [1.3, 0.9], [-2.1, 1.9], [2.1, 1.9], [0.9, 2.7]] },
    camera: { distance: 6.2, height: 1.6, lookHeight: 1.1, shift: 2.5, drift: { angle: 0.1, period: 40 } },
  },
  // The Story menu: you on the dock, your ship moored beside it, the harbour town along the quay across the water.
  harbour: {
    atmosphere: MENU_DAYLIGHT([-24, 45, 34]),
    pieces: [
      { prop: 'sea', y: -1.4, hulls: [[6.6, 0.5, 3.35, 9.9]], boxes: [[0, -6, 2.1, 14.1], [0, -22, 34, 6], [-60, -80, 15, 13]] },
      { prop: 'dock', z: -6, length: 28 }, { prop: 'ship', x: 6.6, y: 0.3, z: 0 },
      { prop: 'quay', z: -22, w: 68, d: 12 },
      { prop: 'house', x: -21, z: -24, w: 6, d: 8, eaves: 7, seed: 1 }, { prop: 'house', x: -15, z: -24.5, w: 6, d: 7, eaves: 8.5, ridge: 'z', seed: 2 },
      { prop: 'house', x: -9, z: -24, w: 6, d: 8, eaves: 7.5, seed: 3 }, { prop: 'house', x: -3, z: -24.5, w: 6, d: 7, eaves: 9, ridge: 'z', seed: 4 },
      { prop: 'house', x: 3, z: -24, w: 6, d: 8, eaves: 7, seed: 5 }, { prop: 'house', x: 9, z: -24.5, w: 6, d: 7, eaves: 8, ridge: 'z', seed: 6 },
      { prop: 'house', x: 15, z: -24, w: 6, d: 8, eaves: 7.5, seed: 7 }, { prop: 'house', x: 21, z: -24.5, w: 6, d: 7, eaves: 8.5, ridge: 'z', seed: 8 },
      { prop: 'house', x: 27, z: -24, w: 6, d: 8, eaves: 7, seed: 9 }, { prop: 'house', x: -27, z: -24.5, w: 6, d: 7, eaves: 8, ridge: 'z', seed: 10 },
      { prop: 'barrel', x: -1.4, z: -6.5 }, { prop: 'barrel', x: -1.5, z: -7.3 }, { prop: 'crate', x: -1.2, z: -3, yaw: 0.3 },
      { prop: 'crate', x: -1.3, z: -4, yaw: -0.1 }, { prop: 'barrel', x: -12, z: -18 }, { prop: 'crate', x: 8, z: -18.5 }, { prop: 'barrel', x: 8.9, z: -18.2 },
      { prop: 'island', x: -70, y: -1.4, z: -80, size: 50 }, { prop: 'palm', x: -60, y: -0.8, z: -65 },
      { prop: 'island', x: 90, y: -1.4, z: -110, size: 60 },
      { prop: 'clouds', at: [[-110, 50, -130, 120, 1], [-20, 64, -160, 150, 2], [80, 56, -150, 120, 3], [150, 44, -60, 110, 4]] },
    ],
    party: { at: [0.3, 1.6], floor: 0, facing: Math.PI - 0.3, turn: 0.25,
             slots: [[0, 0], [-1.2, 0.6], [1.2, 0.6], [-2.2, 1.0], [2.2, 1.0], [0, 1.6]] },
    camera: { distance: 5.4, height: 1.6, lookHeight: 1.2, shift: 3.2, drift: { angle: 0.08, period: 40 } },
  },
};

late.register({ get MENU_DAYLIGHT() { return MENU_DAYLIGHT; }, get DECK() { return DECK; }, get MENU_SCENES() { return MENU_SCENES; } });
export { MENU_DAYLIGHT, DECK, MENU_SCENES };
