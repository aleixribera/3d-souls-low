'use strict';
// A style test scene, not a level players get: a pirate harbour by day for the style boards (tools/style-boards.cjs,
// docs/style/). It is in no GAME_FILES list; the board tool adds it to the page it drives, after js/levels/crew-yard.js,
// so it is validated with the rest. A block-out: the quay and the pier are rooms, the houses come from the town's kit
// (js/town.js), the crates and barrels are the game's props and kickables; the sea, the moored ship, the pier's piles
// and planks, the far islands and the clouds are drawn by the tool (tools/style-boards/harbour-dress.js).
// x runs east, z north. The town's houses line the quay's north side; the pier runs south into the sea from the quay;
// the ship lies along the pier's east side. Each direction on the boards sets its own sky, light, plaster and stone.
const STYLE_HARBOUR = {
  id: 'style-harbour', layout: 'rooms', cull: false, alert: false,
  name: 'Test: Harbour (style boards)',
  description: 'A harbour by day for the style boards: a quay, a pier, a ship, the town.',
  help: 'Test: a set for the style boards.',
  wallHeight: 6, gateHeight: 3.2, gateThickness: 0.5,
  // Look C (docs/story/looks.jpg), the boards' baseline; each direction replaces it.
  atmosphere: { background: 0x8ec4f0, fog: 0xbfdcf4, fogDensity: 0.0035,
    moon: { color: 0xfff0d8, intensity: 3.4, position: [40, 62, -26] }, ambient: { color: 0xa8b4d0, intensity: 1.35 },
    hemi: { sky: 0x9ccaf8, ground: 0x6a4c30, intensity: 1.0 }, exposure: 1.1, rim: 0xfff0c0,
    grade: { shadowTint: [0.84, 0.9, 1.16], highlightTint: [1.05, 1.0, 0.92], saturation: 1.2 },
    sky: { zenith: 0x2a74d8, sun: 0xfff2c8, sunDir: [0.6, 0.55, -0.2] }, embers: 0, dust: 0.05,
    surface: { moss: 0.1, grime: 0.45 }, banners: [0xc83a2a, 0x2a5ab0] },
  townLook: { plaster: [0xf4ecd8, 0xf2c45a, 0xec9478, 0xa6d49c, 0x7ab8e0], roof: [0xd0402a, 0x2a5aa8, 0xe07a2a, 0x2a9090],
              timber: [0x4a2a18, 0x2a2420, 0x5a3420], patterns: ['ends', 'cross', 'rail'], oriels: 0.3, dormers: 0.4 },
  start: { x: 17, z: -18, yaw: 0 },
  rooms: [
    // The quay along the waterfront; its south edge a low sea wall where the pier doesn't meet it.
    { id: 'quay', rect: [-34, 64, 0, 9], open: true, floor: 0x7c7468, wall: 0xd6cab4, edges: { w: 'open', e: 'open', s: 'rail' }, railHeight: 0.7 },
    // The pier, out into the sea: open on three sides.
    { id: 'pier', rect: [12, 22, -24, 0], open: true, floor: 0x9a7048, wall: 0x7a5434, edges: { w: 'open', e: 'open', s: 'open' } },
  ],
  houses: [
    { rect: [-34, -22, 9, 19], eaves: 7, ridge: 'x' },
    { rect: [-22, -12, 9, 18], eaves: 8.5, ridge: 'z', lit: 0.2 },
    { rect: [-12, 0, 9, 19], eaves: 7.5, ridge: 'x' },
    { rect: [0, 8, 9, 18], eaves: 9, ridge: 'z' },
    { rect: [8, 20, 9, 19], eaves: 7, ridge: 'x', lit: 0.3 },
    { rect: [20, 27, 9, 17], eaves: 8, ridge: 'z' },
    { kind: 'tower', rect: [27, 32, 9, 14], eaves: 13 },
    { rect: [32, 44, 9, 19], eaves: 7.5, ridge: 'x' },
    { rect: [44, 52, 9, 18], eaves: 8.5, ridge: 'z', lit: 0.2 },
    { rect: [52, 64, 9, 19], eaves: 7, ridge: 'x' },
  ],
  props: [
    { kind: 'crates', x: 9, z: 6.5 },
    { kind: 'crates', x: 25.5, z: 6 },
    { kind: 'heap', x: 34, z: 6.5 },
    { kind: 'cart', x: -2, z: 6 },
    { kind: 'stall', x: 44, z: 6.2, yaw: Math.PI },
  ],
  kickables: [
    { id: 'pier-1', at: [13.4, -3.4] }, { id: 'pier-2', at: [20.6, -9] }, { id: 'pier-3', at: [13.2, -14] },
    { id: 'quay-1', at: [6.5, 3] }, { id: 'quay-2', at: [28, 3.2] },
  ],
  bonfires: [], gated: [], dispersed: [],
};
TEST_LEVELS.push(STYLE_HARBOUR); ALL_LEVELS.push(STYLE_HARBOUR);
