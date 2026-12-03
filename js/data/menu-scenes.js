'use strict';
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
// Stand-ins in plain colours until Aleix picks the game's look (PLAN, "The look is Aleix's pick"); S4's ship and
// harbour replace their ids' looks.
const MENU_DAYLIGHT = {
  background: 0x9fd4ee, fog: 0xb3dff0, fogDensity: 0.005,
  moon: { color: 0xfff0d8, intensity: 2.4, position: [-14, 20, 10] },
  ambient: { color: 0xa8c0d8, intensity: 1.0 }, hemi: { sky: 0xcfeaff, ground: 0x8a7a58, intensity: 0.7 },
  exposure: 1.0, ash: 0, dust: 0, rim: 0xffffff, grade: { saturation: 1.05 }, surface: { moss: 0, grime: 0 },
  sky: { zenith: 0x2f7fd6, sun: 0xfff2c8, sunDir: [-0.5, 0.55, -0.65] },
};
const MENU_SCENES = {
  // Boss Rush and the title: the party on your ship's deck, out at sea among islands.
  deck: {
    atmosphere: MENU_DAYLIGHT,
    pieces: [
      { prop: 'sea', y: -1.4 }, { prop: 'foam', y: -1.4 }, { prop: 'ship' },
      { prop: 'barrel', x: 2.3, z: 0.6 }, { prop: 'barrel', x: 2.35, z: -0.3 }, { prop: 'barrel', x: 2.3, z: 0.15, y: 0.8 },
      { prop: 'crate', x: -2.2, z: -0.8, yaw: 0.2 }, { prop: 'crate', x: -2.25, z: -1.8 }, { prop: 'crate', x: -2.2, z: -1.3, y: 0.9, yaw: -0.3 },
      { prop: 'barrel', x: -2.3, z: -2.9 },
      { prop: 'island', x: -46, y: -1.4, z: -110, size: 44 }, { prop: 'palm', x: -38, y: -0.8, z: -96, yaw: 0.6 },
      { prop: 'island', x: 70, y: -1.4, z: -150, size: 70 }, { prop: 'palm', x: 58, y: -0.8, z: -125 }, { prop: 'palm', x: 64, y: -0.8, z: -124, yaw: 2 },
      { prop: 'island', x: -120, y: -1.4, z: -20, size: 36 },
    ],
    party: { at: [0, 2.6], floor: 0, facing: Math.PI, turn: 0.25,
             slots: [[0, 0], [-1.3, 0.9], [1.3, 0.9], [-2.1, 1.9], [2.1, 1.9], [0.9, 2.7]] },
    camera: { distance: 6.2, height: 1.6, lookHeight: 1.1, shift: 1.7, drift: { angle: 0.1, period: 40 } },
  },
  // The Story menu: you on the dock, your ship moored behind you, the harbour town along the quay.
  harbour: {
    atmosphere: MENU_DAYLIGHT,
    pieces: [
      { prop: 'sea', y: -1.4 }, { prop: 'dock', z: -1 }, { prop: 'ship', x: -6.6, y: 0.3, z: 0 }, { prop: 'foam', x: -6.6, y: -1.4, z: 0 },
      { prop: 'quay', z: -16, w: 60, d: 12 },
      { prop: 'house', x: -14, z: -18, color: 0xf1e6d2 }, { prop: 'house', x: -9.4, z: -18.5, color: 0x8fc4d8, height: 5.2 },
      { prop: 'house', x: -4.8, z: -18, color: 0xf2c46a }, { prop: 'house', x: 0.2, z: -18.6, color: 0xf1e6d2, height: 5.6 },
      { prop: 'house', x: 5, z: -18, color: 0xe58c6a }, { prop: 'house', x: 9.6, z: -18.4, color: 0x9fd08a },
      { prop: 'house', x: 14.2, z: -18, color: 0xf1e6d2, height: 4.8 },
      { prop: 'barrel', x: 1.4, z: -6.5 }, { prop: 'barrel', x: 1.5, z: -7.3 }, { prop: 'crate', x: 1.2, z: -3, yaw: 0.3 },
      { prop: 'crate', x: 1.3, z: -4, yaw: -0.1 }, { prop: 'barrel', x: -12, z: -12 }, { prop: 'crate', x: 6, z: -12.5 },
      { prop: 'island', x: -60, y: -1.4, z: -70, size: 50 }, { prop: 'palm', x: -50, y: -0.8, z: -55 },
    ],
    party: { at: [0.3, 1.6], floor: 0, facing: -2.04, turn: 0.25,
             slots: [[0, 0], [-1.2, 0.6], [1.2, 0.6], [-2.2, 1.0], [2.2, 1.0], [0, 1.6]] },
    camera: { distance: 5.4, height: 1.6, lookHeight: 1.2, shift: 1.5, drift: { angle: 0.08, period: 40 } },
  },
};
