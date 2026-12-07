// Moved from js/town.js by tools/migrate/to-modules.mjs.
import * as THREE from 'three';
import { boxHas } from './helpers.js';
import { MAT, addFlame, lightSink } from './scene.js';
import { bakedGeometry } from './baked.js';
import { BAKED } from './baked/store.js';
import { CONFIG } from './config.js';
import { EDGES, flatDome, houseBase, houseFaces, houseRoof, rectMinus } from './terrain.js';
import { VIS, between, glowSprite, seeded, strSeed, weather } from './visuals.js';
import { late } from './late.js';
// ============================================================================
// 9c. Town pieces: houses, props, barricade gates, street clutter (rendering only)
// ============================================================================
// Builds what a room level's town data looks like. Collision comes from the data (js/terrain.js and
// js/data/props.js), never from these meshes; static meshes are merged per material with the rest of the level.
const TOWN_MAT = (() => {
  const std = (color, kind, extra = {}) => weather(new THREE.MeshStandardMaterial({ color, roughness: 0.92, ...extra }), kind);
  const plain = (color, extra = {}) => {   // not weathered (cloth, water, glass)
    const m = new THREE.MeshStandardMaterial({ color, roughness: 0.9, ...extra }); m.userData.weathered = 'none'; return m;
  };
  return {
    plaster: std(0xb3a588, 'plaster'), timber: std(0x3a291c, 'wood'), wood: std(0x5c4430, 'wood'), stone: std(0x8a8072, 'stone'),
    roof: std(0x6a382a, 'roof'), char: std(0x1c1714, 'wood'), soot: std(0x2a2420, 'plaster'),
    cloth: plain(0x7e3424), clothB: plain(0x8e7438), sack: plain(0x8a7a5a), water: plain(0x1a262c, { roughness: 0.12, metalness: 0.35 }),
    windowDark: std(0x0e0b0a, 'wood'),
    gilt: (() => { const m = new THREE.MeshStandardMaterial({ color: 0xd8a640, roughness: 0.35, metalness: 0.6 }); m.userData.weathered = 'none'; return m; })(),
    bronze: std(0x5a4a30, 'stone', { metalness: 0.3 }),
    windowLit: new THREE.MeshBasicMaterial({ color: new THREE.Color(0xffb468).multiplyScalar(1.5) }),   // lamplight behind the glass
    fire: new THREE.MeshBasicMaterial({ color: new THREE.Color(0xff6a20).multiplyScalar(2.6) }),        // bright enough for bloom
  };
})();

// A box in group g (centre x, y, z), turned by ry about y (and rx, rz if given).
function townBox(g, w, h, d, mat, x, y, z, ry = 0, rx = 0, rz = 0) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z); m.rotation.set(rx, ry, rz); g.add(m); return m;
}
function townCyl(g, rTop, rBottom, h, segs, mat, x, y, z, rx = 0, rz = 0) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(rTop, rBottom, h, segs), mat);
  m.position.set(x, y, z); m.rotation.set(rx, 0, rz); g.add(m); return m;
}
function barrel(g, x, y, z, tipped = false) {
  const b = townCyl(g, 0.3, 0.3, 0.8, 10, TOWN_MAT.wood, x, y + (tipped ? 0.3 : 0.4), z, tipped ? Math.PI / 2 : 0);
  for (const k of [-0.25, 0.25]) townCyl(b, 0.315, 0.315, 0.05, 10, MAT.iron, 0, k, 0);
}

// Each look builds a prop in its own space (x across, z forward, y up from its floor), matching its boxes in PROP_KINDS.
// (pass 167) The fountain is a Blender model (tools/blender/fountain.py, js/baked/fountain.js): its trim gilt in Aurel
// (`gildedFountain`), bronze elsewhere. Without the baked file (a test page) it falls back to the old cylinders.
function bakedFountain(g, trim) {
  const M = TOWN_MAT;
  for (const [part, mat] of [['basin', M.stone], ['column', M.stone], ['trim', trim], ['water', M.water]])
    g.add(new THREE.Mesh(bakedGeometry(`fountain:${part}__${part === 'trim' ? 'gilt' : part === 'water' ? 'water' : 'stone'}`), mat));
}
const PROP_LOOKS = {
  gildedFountain(g) { if (typeof BAKED !== 'undefined' && BAKED['fountain:basin__stone']) bakedFountain(g, TOWN_MAT.gilt); else PROP_LOOKS.fountain(g); },
  fountain(g) {
    const M = TOWN_MAT;
    if (typeof BAKED !== 'undefined' && BAKED['fountain:basin__stone']) { bakedFountain(g, M.bronze); return; }
    townCyl(g, 2.15, 2.25, 0.85, 8, M.stone, 0, 0.425, 0);
    townCyl(g, 2.25, 2.25, 0.12, 8, M.stone, 0, 0.88, 0);
    townCyl(g, 1.95, 1.95, 0.04, 8, M.water, 0, 0.72, 0);
    townCyl(g, 0.32, 0.42, 2.2, 8, M.stone, 0, 1.1, 0);
    townCyl(g, 0.85, 0.3, 0.35, 8, M.stone, 0, 2.1, 0);
    townCyl(g, 0.12, 0.2, 0.5, 6, M.stone, 0, 2.5, 0);
  },
  well(g) {
    const M = TOWN_MAT;
    townCyl(g, 0.95, 0.95, 0.95, 10, M.stone, 0, 0.475, 0);
    townCyl(g, 0.72, 0.72, 0.02, 10, MAT.dark, 0, 0.96, 0);
    for (const s of [-1, 1]) townBox(g, 0.14, 2.3, 0.14, M.timber, s * 0.82, 1.15, 0);
    townBox(g, 1.9, 0.12, 0.12, M.timber, 0, 2.05, 0);
    for (const s of [-1, 1]) townBox(g, 2.1, 0.06, 0.8, M.roof, 0, 2.38, s * 0.32, 0, s * 0.55);
    townCyl(g, 0.16, 0.13, 0.25, 8, M.wood, 0.3, 1.6, 0);
  },
  cart(g) {
    const M = TOWN_MAT;
    townBox(g, 2.6, 0.12, 1.3, M.wood, 0, 0.82, 0);
    for (const s of [-1, 1]) { townBox(g, 2.6, 0.38, 0.06, M.wood, 0, 1.05, s * 0.62); townBox(g, 0.06, 0.38, 1.3, M.wood, s * 1.27, 1.05, 0); }
    for (const sx of [-0.75, 0.75]) for (const sz of [-0.72, 0.72]) {
      const w = townCyl(g, 0.52, 0.52, 0.1, 12, M.timber, sx, 0.52, sz, Math.PI / 2);
      townCyl(w, 0.14, 0.14, 0.14, 8, MAT.iron, 0, 0, 0);
    }
    for (const s of [-0.35, 0.35]) townBox(g, 1.6, 0.08, 0.08, M.timber, 2.0, 0.75, s, 0, 0, -0.18);
    townBox(g, 0.7, 0.45, 0.5, M.sack, -0.6, 1.12, 0.2, 0.3); townBox(g, 0.6, 0.4, 0.45, M.sack, 0.3, 1.1, -0.25, -0.2);
  },
  stall(g) {
    const M = TOWN_MAT;
    townBox(g, 3.0, 1.05, 0.8, M.wood, 0, 0.525, 0.35);
    townBox(g, 3.0, 2.5, 0.26, M.wood, 0, 1.25, -0.62);
    for (const s of [-1, 1]) townBox(g, 0.12, 2.15, 0.12, M.timber, s * 1.42, 1.075, 0.7);
    townBox(g, 3.2, 0.05, 1.8, M.cloth, 0, 2.32, 0.08, 0, -0.17);
    for (let i = 0; i < 5; i++) townBox(g, 0.42, 0.06, 1.82, M.clothB, -1.2 + i * 0.6, 2.335, 0.08, 0, -0.17);
    for (let i = 0; i < 4; i++) townBox(g, 0.4, 0.22, 0.3, i % 2 ? M.sack : M.clothB, -1.05 + i * 0.7, 1.16, 0.38, i * 0.4);
  },
  brokenStall(g) {
    const M = TOWN_MAT;
    townBox(g, 3.0, 0.5, 0.8, M.wood, 0, 0.25, 0.3, 0.1, 0, 0.12);
    townBox(g, 2.6, 0.18, 1.2, M.wood, 0.1, 0.55, -0.3, -0.15, 0.5);
    townBox(g, 2.4, 0.05, 1.5, M.cloth, -0.2, 0.08, 0.1, 0.4);
    for (const [x, r] of [[-1.2, 0.9], [1.1, -0.7]]) townBox(g, 0.12, 1.8, 0.12, M.timber, x, 0.3, -0.5, r, 1.4);
    barrel(g, 1.0, 0, 0.5, true);
  },
  crates(g) {
    const M = TOWN_MAT;
    townBox(g, 0.85, 0.85, 0.85, M.wood, -0.42, 0.425, -0.42, 0.1); townBox(g, 0.85, 0.85, 0.85, M.wood, 0.42, 0.425, -0.4, -0.05);
    townBox(g, 0.8, 0.8, 0.8, M.wood, 0.4, 0.4, 0.42, 0.2); townBox(g, 0.82, 0.82, 0.82, M.wood, -0.38, 0.41, 0.4);
    townBox(g, 0.8, 0.8, 0.8, M.wood, -0.2, 1.25, -0.2, 0.3); townBox(g, 0.7, 0.65, 0.7, M.wood, 0.35, 1.18, 0.35, -0.2);
  },
  heap(g) {
    const M = TOWN_MAT;
    townBox(g, 2.4, 1.1, 0.12, M.wood, -0.3, 0.6, 0.1, 0.05, 0, 0.12);   // a cart bed on its side
    for (const s of [-1, 1]) townCyl(g, 0.5, 0.5, 0.1, 12, M.timber, -0.6 + s * 0.8, 0.9, -0.15, 0, 0);
    townBox(g, 3.4, 0.18, 0.18, M.timber, 0.1, 0.55, -0.35, 0.25, 0, 0.3);
    townBox(g, 3.0, 0.16, 0.16, M.timber, 0.2, 0.35, 0.45, -0.3, 0, -0.2);
    barrel(g, 1.25, 0, 0.2); barrel(g, 1.45, 0, -0.35, true);
    for (const s of [-0.5, 0.3]) townBox(g, 0.1, 1.4, 0.1, M.char, s, 0.7, 0.55, 0, 0.5, 0.2);
  },
  // (pass 172) The castles' set pieces, Blender models (tools/blender/castle_bits.py, js/baked/castle-bits.js): the
  // Gaoler King's gibbets on the field before his gate, the garrison's weapon racks in Saltgrave's yards. Without the
  // baked file (a test page) a plain post stands in.
  gibbet(g) {
    if (!bakedCastleBits()) { townBox(g, 0.3, 4.2, 0.3, TOWN_MAT.timber, 0, 2.1, 0); return; }
    for (const [slot, mat] of [['stone', TOWN_MAT.stone], ['wood', TOWN_MAT.timber], ['iron', MAT.iron]])
      g.add(new THREE.Mesh(bakedGeometry(`castle-bits:gibbet__${slot}`), mat));
  },
  rack(g) {
    if (!bakedCastleBits()) { townBox(g, 2.9, 0.14, 0.14, TOWN_MAT.wood, 0, 1.55, 0); return; }
    for (const [slot, mat] of [['wood', TOWN_MAT.wood], ['iron', MAT.iron]])
      g.add(new THREE.Mesh(bakedGeometry(`castle-bits:rack__${slot}`), mat));
  },
  // (pass 270) Corvel's working harbour (js/data/props.js): stalls, nets, loot, barrels, a crane, rock. Bright and Bold
  // colours (VISION), each prop's own by its `color`.
  awningStall(g, P = {}) {
    const M = TOWN_MAT, C = [0xd0402a, 0x2a5aa8, 0xe8b030, 0x2a9090, 0x3a8a3a], cloth = townCloth(C[(P.color || 0) % C.length]), white = townCloth(AWNING_WHITE);
    townBox(g, 3.0, 0.9, 1.0, M.wood, 0, 0.45, 0.25);
    townBox(g, 3.1, 0.1, 1.1, townLookMat('timber', 0x4a2a18), 0, 0.95, 0.25);
    for (const sx of [-1.45, 1.45]) for (const sz of [-0.3, 0.75]) townBox(g, 0.12, sz > 0 ? 2.3 : 2.7, 0.12, M.timber, sx, sz > 0 ? 1.15 : 1.35, sz);
    for (let k = 0; k < 6; k++) townBox(g, 0.54, 0.06, 1.6, k % 2 ? white : cloth, -1.35 + k * 0.54, 2.55, 0.25, 0, 0.32);
    for (let k = 0; k < 6; k++) townBox(g, 0.54, 0.3, 0.04, k % 2 ? white : cloth, -1.35 + k * 0.54, 2.2, 1.02);   // the valance
    const goods = [townCloth(0x8ab0c8), townCloth(0xe07a2a), townCloth(0xc8302a), townCloth(0xe8c040)];
    for (let i = 0; i < 5; i++) {   // baskets of fish and fruit along the counter
      const x = -1.15 + i * 0.58;
      townCyl(g, 0.26, 0.2, 0.22, 8, townLookMat('timber', 0x8a6a3a), x, 1.11, 0.3);
      for (let k = 0; k < 3; k++) townBox(g, 0.16, 0.12, 0.16, goods[(i + (P.color || 0)) % goods.length], x + (k - 1) * 0.12, 1.25, 0.3 + (k % 2) * 0.08, k);
    }
    townBox(g, 0.7, 0.45, 0.5, M.sack, -1.0, 0.22, -0.55, 0.3); barrel(g, 1.0, 0, -0.55);
  },
  nets(g) {
    const M = TOWN_MAT, net = townCloth(0x2a3a30), cork = townCloth(0xe8b030);
    for (const s of [-1.55, 1.55]) townBox(g, 0.16, 2.6, 0.16, M.timber, s, 1.3, 0);
    townBox(g, 3.4, 0.12, 0.12, M.timber, 0, 2.5, 0);
    // the net itself as strands, sagging in the middle (a solid sheet read as a board)
    for (let k = 0; k < 9; k++) { const x = -1.4 + k * 0.35, sag = 0.25 * Math.sin(Math.PI * (k / 8)); townBox(g, 0.035, 1.9 - sag, 0.035, net, x, 1.5 + sag / 2 - sag, 0.05); }
    for (let k = 0; k < 6; k++) for (let j = 0; j < 8; j++) { const x = -1.225 + j * 0.35, sag = 0.25 * Math.sin(Math.PI * ((j + 0.5) / 8)); townBox(g, 0.36, 0.035, 0.035, net, x, 2.42 - k * 0.36 - sag, 0.05); }
    for (let k = 0; k < 7; k++) townBox(g, 0.14, 0.14, 0.14, cork, -1.35 + k * 0.45, 2.38, 0.1);
    townBox(g, 1.6, 0.35, 0.9, net, 0.6, 0.18, 0.25, 0.3); townBox(g, 1.1, 0.25, 0.7, net, -0.8, 0.13, 0.15, -0.2);
    for (let k = 0; k < 3; k++) townBox(g, 0.16, 0.16, 0.16, cork, 0.2 + k * 0.4, 0.4, 0.3);
  },
  loot(g) {
    const M = TOWN_MAT, chest = townLookMat('timber', 0x7a3a1e), band = MAT.iron, silver = (() => {
      const key = 'silver'; if (!TOWN_LOOK_MATS.has(key)) { const m = new THREE.MeshStandardMaterial({ color: 0xd8dce4, roughness: 0.3, metalness: 0.7 }); m.userData.weathered = 'none'; TOWN_LOOK_MATS.set(key, m); }
      return TOWN_LOOK_MATS.get(key); })();
    for (const [x, z, r] of [[-0.6, -0.2, 0.15], [0.7, 0.25, -0.3]]) {   // two open chests heaped with coin
      townBox(g, 1.0, 0.55, 0.65, chest, x, 0.28, z, r);
      townBox(g, 1.04, 0.08, 0.69, band, x, 0.4, z, r);
      townBox(g, 0.9, 0.18, 0.55, M.gilt, x, 0.6, z, r);
      const lid = townBox(g, 1.0, 0.5, 0.08, chest, x - Math.sin(r) * 0.36, 0.8, z - Math.cos(r) * 0.36, r); lid.rotateX(-0.35);
    }
    townBox(g, 0.6, 0.5, 0.45, M.sack, -0.9, 0.25, 0.55, 0.4); townBox(g, 0.55, 0.42, 0.42, M.sack, 1.05, 0.21, -0.55, -0.3);
    for (const [x, z] of [[0.05, 0.6], [-0.15, -0.65]]) { townCyl(g, 0.12, 0.18, 0.08, 8, silver, x, 0.04, z); townCyl(g, 0.04, 0.04, 0.6, 6, silver, x, 0.38, z); townCyl(g, 0.1, 0.06, 0.08, 8, silver, x, 0.7, z); }
    townCyl(g, 0.32, 0.32, 0.04, 12, silver, 0.15, 0.05, -0.05, 0.25, 0.4);   // a plate dropped on the stones
  },
  barrels(g) {
    for (const [x, z] of [[-0.5, -0.35], [0.15, -0.4], [0.75, -0.3], [-0.2, 0.3], [0.45, 0.32]]) barrel(g, x, 0, z);
    barrel(g, -0.15, 0.8, -0.35); barrel(g, 0.45, 0.8, -0.35);
    barrel(g, -0.75, 0, 0.45, true);
  },
  crane(g) {
    const M = TOWN_MAT, beam = townLookMat('timber', 0x5a3420), rope = townCloth(0xc8a870);
    townBox(g, 1.8, 1.0, 1.8, M.stone, 0, 0.5, 0);
    townBox(g, 0.7, 6.4, 0.7, beam, 0, 3.2, 0);
    for (const [x, z] of [[0.75, 0], [-0.75, 0], [0, -0.75]]) townBox(g, 0.18, 2.4, 0.18, beam, x * 0.6, 2.1, z * 0.6, 0, z ? -0.35 * Math.sign(z) : 0, x ? 0.35 * Math.sign(x) : 0);
    const jib = townBox(g, 0.4, 0.4, 6.4, beam, 0, 6.6, 2.6); jib.rotateX(-0.32);   // up and out over the water
    townBox(g, 0.4, 0.4, 2.0, beam, 0, 6.2, -0.8);
    townBox(g, 0.9, 0.9, 0.9, M.stone, 0, 6.2, -1.6);   // its counterweight
    townBox(g, 0.05, 3.2, 0.05, rope, 0, 6.3, 5.6);
    townCyl(g, 0.35, 0.35, 0.5, 10, M.timber, 0.45, 1.6, 0, 0, Math.PI / 2);   // the winch drum
    const load = townCloth(0x6a5a3a);
    townBox(g, 1.2, 1.0, 1.2, load, 0, 4.3, 5.6, 0.3); townBox(g, 0.8, 0.7, 0.8, M.wood, 0.1, 4.25, 5.6, -0.2);   // a net of cargo, hoisted
  },
  // (pass 310b) A fort's gun on its timber carriage, muzzle out along +z, a few shot stacked beside it.
  cannon(g) {
    const M = TOWN_MAT;
    townBox(g, 1.0, 0.45, 2.0, M.wood, 0, 0.55, -0.1); townBox(g, 1.1, 0.12, 0.3, M.timber, 0, 0.82, -0.9);
    for (const sx of [-0.6, 0.6]) for (const sz of [-0.65, 0.5]) {
      const w = townCyl(g, 0.36, 0.36, 0.14, 10, M.timber, sx, 0.36, sz, 0, Math.PI / 2);
      townCyl(w, 0.1, 0.1, 0.16, 6, MAT.iron, 0, 0, 0);
    }
    townCyl(g, 0.2, 0.27, 2.3, 12, MAT.iron, 0, 1.0, 0.35, Math.PI / 2 - 0.08);
    townCyl(g, 0.25, 0.25, 0.16, 12, MAT.iron, 0, 1.09, 1.45, Math.PI / 2 - 0.08);
    for (const [x, z] of [[0.85, -0.6], [1.05, -0.35], [0.95, -0.85]]) { const b = new THREE.Mesh(new THREE.SphereGeometry(0.13, 8, 6), MAT.iron); b.position.set(x, 0.13, z); g.add(b); }
  },
  // (pass 347) Corvel's beach set pieces, Blender models (tools/blender/beach_wreck.py, js/baked/beach-wreck.js): the wreck on
  // the shore and the raiders' longboats, their hull planks dark, ribs and oars weathered pale, a painted top strake.
  // Without the baked file (a test page) a heap stands in.
  wreck(g) { beachPiece(g, 'wreck', { hull: 0x4c3426, rib: 0xa88a62, paint: 0x2a8a96, cloth: 0xe0d2aa }); },
  beachedBoat(g) { beachPiece(g, 'boat', { hull: 0x5a3c28, rib: 0xb0926a, paint: 0xc0402a }); },
  boulders(g) {
    const rock = [0xc29a6a, 0xb08458, 0xd4ae7a].map(townCloth);
    for (const [x, z, r, h, k] of [[-0.6, 0, 0.75, 1.0, 0], [0.55, -0.35, 0.6, 0.8, 1], [0.35, 0.55, 0.45, 0.55, 2], [-0.1, -0.7, 0.4, 0.45, 1]]) {
      const m = new THREE.Mesh(new THREE.DodecahedronGeometry(r, 0), rock[k]);
      m.position.set(x, h * 0.45, z); m.scale.set(1.1, h / r * 0.55, 0.9); m.rotation.set(0.3 * k, 0.9 * k + 0.4, 0.2); g.add(m);
    }
  },
};
function beachPiece(g, piece, colors) {
  if (typeof BAKED === 'undefined' || !BAKED[`beach-wreck:${piece}__hull`]) { PROP_LOOKS.heap(g); return; }
  for (const [slot, c] of Object.entries(colors))
    g.add(new THREE.Mesh(bakedGeometry(`beach-wreck:${piece}__${slot}`), slot === 'cloth' ? townCloth(c) : townLookMat('timber', c)));
}
const bakedCastleBits = () => typeof BAKED !== 'undefined' && !!BAKED['castle-bits:gibbet__wood'];

// A barricade gate: a heap of an overturned cart, stacked beams, barrels and stakes pointing both ways, `width` m across
// (the gate's own z), `height` tall and `depth` deep (its x), standing on its base line so it can tip over (placeGate).
function buildBarricade(G, width, height, depth, seed) {
  const g = new THREE.Group(), rnd = seeded(seed), M = TOWN_MAT, w = width / 2;
  const cz = (rnd() - 0.5) * width * 0.3;
  townBox(g, depth * 0.7, height * 0.78, width * 0.42, M.wood, 0, height * 0.39, cz, 0, 0.06);   // the cart bed, on its side
  for (const s of [-1, 1]) townCyl(g, 0.55, 0.55, 0.12, 12, M.timber, depth * 0.38, height * 0.55, cz + s * width * 0.13, 0, Math.PI / 2);
  for (let y = 0.35; y < height - 0.2; y += 0.7 + rnd() * 0.2)   // beams across, none quite level
    townBox(g, 0.24, 0.24, width * (0.9 + rnd() * 0.12), M.timber, (rnd() - 0.5) * depth * 0.5, y, (rnd() - 0.5) * 0.4, 0, (rnd() - 0.5) * 0.08, (rnd() - 0.5) * 0.1);
  for (let z = -w + 0.5; z < w - 0.3; z += 0.8 + rnd() * 0.4) {   // stakes, sharpened toward both sides
    const side = rnd() < 0.5 ? 1 : -1;
    townBox(g, 2.2, 0.13, 0.13, M.wood, side * 0.45, 0.9 + rnd() * height * 0.4, z, (rnd() - 0.5) * 0.3, 0, side * (0.45 + rnd() * 0.25));
  }
  for (const s of [-1, 1]) {
    townCyl(g, 0.3, 0.3, 0.8, 10, M.wood, (rnd() - 0.5) * depth * 0.4, 0.4, s * (w - 0.45));
    townCyl(g, 0.3, 0.3, 0.8, 10, M.wood, (rnd() - 0.5) * depth * 0.3, 1.2, s * (w - 0.5));
  }
  townBox(g, 0.1, height * 0.9, 1.1, M.wood, -depth * 0.3, height * 0.45, -cz * 0.5, 0, 0.25, 0.15);   // a door torn off its hinges
  G.add(g);
  return g;
}

// ---- houses -------------------------------------------------------------------------------------------------
// A gable end: a triangular prism, base `w` along x, apex `h` above its base, `d` deep along z, centred on x and z and
// standing on y = 0. Indexed and with uvs, so it merges with the rest of the level.
function gableGeometry(w, h, d) {
  const hw = w / 2, hd = d / 2, pos = [], nrm = [], uv = [], idx = [];
  const face = (pts, n) => {
    const i0 = pos.length / 3;
    for (const p of pts) { pos.push(...p); nrm.push(...n); uv.push(p[0] + p[2], p[1]); }
    for (let k = 1; k + 1 < pts.length; k++) idx.push(i0, i0 + k, i0 + k + 1);
  };
  const s = Math.hypot(hw, h), nx = h / s, ny = hw / s;
  face([[-hw, 0, hd], [hw, 0, hd], [0, h, hd]], [0, 0, 1]);
  face([[hw, 0, -hd], [-hw, 0, -hd], [0, h, -hd]], [0, 0, -1]);
  face([[hw, 0, hd], [hw, 0, -hd], [0, h, -hd], [0, h, hd]], [nx, ny, 0]);
  face([[-hw, 0, -hd], [-hw, 0, hd], [0, h, hd], [0, h, -hd]], [-nx, ny, 0]);
  face([[-hw, 0, -hd], [hw, 0, -hd], [hw, 0, hd], [-hw, 0, hd]], [0, -1, 0]);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
  return g;
}
const SIDES = ['n', 's', 'e', 'w'];
// The sides of a house that look onto walkable space (a region it faces lies across that side for at least 1 m), each
// with the highest floor it looks onto there (where its doors and windows start).
function houseFronts(H, regions) {
  const f = CONFIG.houses.face, r = H.rect, out = new Map(), add = (k, R) => out.set(k, Math.max(out.get(k) ?? -Infinity, R.lo));
  for (const R of houseFaces(H, regions)) {
    const q = R.rect;
    if (q[2] < r[3] + f && q[3] > r[3] - 0.01 && Math.min(q[1], r[1]) - Math.max(q[0], r[0]) >= 1) add('n', R);
    if (q[3] > r[2] - f && q[2] < r[2] + 0.01 && Math.min(q[1], r[1]) - Math.max(q[0], r[0]) >= 1) add('s', R);
    if (q[0] < r[1] + f && q[1] > r[1] - 0.01 && Math.min(q[3], r[3]) - Math.max(q[2], r[2]) >= 1) add('e', R);
    if (q[1] > r[0] - f && q[0] < r[0] + 0.01 && Math.min(q[3], r[3]) - Math.max(q[2], r[2]) >= 1) add('w', R);
    if (q[0] <= r[0] && q[1] >= r[1] && q[2] <= r[2] && q[3] >= r[3]) SIDES.forEach(k => add(k, R));   // standing free in it
  }
  return out;
}
// Edge `k` of rect r as a frame to draw on, facing out of the rect (`dir` 1) or into it (-1): points along it (a), at
// height y, `off` m from the edge that way; `ry` turns a box so its local z points that way.
function edgeFrame(r, k, dir = 1) {
  const E = EDGES[k], at = r[E.at], a0 = r[E.lo], a1 = r[E.hi], alongX = E.along === 'x', out = E.out * dir;
  const pt = (a, y, off) => alongX ? [a, y, at + out * off] : [at + out * off, y, a];
  const ry = alongX ? (out > 0 ? 0 : Math.PI) : (out > 0 ? Math.PI / 2 : -Math.PI / 2);
  return { k, a0, a1, len: a1 - a0, pt, ry, alongX, out };
}
const houseSide = (r, k) => edgeFrame(r, k, 1);
// The same frame along a shaped room's side (a solid's `line`: its ends and the normal into the room), facing the room.
function lineFrame(L) {
  const len = Math.hypot(L.x1 - L.x0, L.z1 - L.z0) || 1, ux = (L.x1 - L.x0) / len, uz = (L.z1 - L.z0) / len;
  const pt = (a, y, off) => [L.x0 + ux * a + L.nx * off, y, L.z0 + uz * a + L.nz * off];
  return { a0: 0, a1: len, len, pt, ry: Math.atan2(L.nx, L.nz), alongX: false, out: 1 };
}   // a house's side, facing out of it
// A box on a house side: `w` along it, `h` tall, `d` deep (out from the wall), its centre at a, y and `off` m out.
function sideBox(g, S, w, h, d, mat, a, y, off, tilt = 0) {
  const [x, , z] = S.pt(a, y, off), m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z); m.rotation.set(0, S.ry, 0); if (tilt) m.rotateZ(tilt); g.add(m); return m;
}

// Every house of a room level (js/terrain.js gives their mass): stone below, timber-framed plaster above jutting out
// over the street, windows lit or dark, doors, a tiled gable roof with a chimney; a tower in stone under a spire.
// `burning` houses have fire in their upper windows, a flame and a real light (a culled light source), and smoke
// (`out.smoke`, emitters drawn by the visuals); `ruined` ones are blackened, roof half gone.
// (pass 169, the Story levels redone) A level's `townLook` gives its houses variety, so a street is no longer one house
// repeated (docs/story/audit.md): each house draws its plaster, roof and timber from the look's palettes and its framing
// from `patterns`; `oriels` and `dormers` are the shares of houses with a bay window on an upper storey and a dormer on
// the roof (Blender pieces, tools/blender/town_bits.py). A level without it keeps the one look and its old random draws.
const TOWN_LOOK_MATS = new Map();
function townLookMat(kind, color) {
  const key = `${kind}:${color}`;
  if (!TOWN_LOOK_MATS.has(key)) TOWN_LOOK_MATS.set(key, weather(new THREE.MeshStandardMaterial({ color, roughness: 0.92 }), kind === 'roof' ? 'roof' : kind === 'timber' ? 'wood' : 'plaster'));
  return TOWN_LOOK_MATS.get(key);
}
function houseLook(look, rnd) {
  if (!look) return null;
  const pick = list => list[Math.floor(rnd() * list.length) % list.length];
  const out = { M: { ...TOWN_MAT, plaster: townLookMat('plaster', pick(look.plaster)), roof: townLookMat('roof', pick(look.roof)),
                timber: townLookMat('timber', pick(look.timber)) },
           pattern: pick(look.patterns || ['ends']), oriel: rnd() < (look.oriels || 0), dormer: rnd() < (look.dormers || 0) };
  // (pass 270, Corvel) `shops`: each house's ground storey a shop front, painted, its doors and shutters in a second
  // colour, an awning on a share of them: { ground: [colours], paint: [colours], awnings: [colours], awning: share }.
  // Drawn only when a level opts in, so its draws never move the other levels' houses.
  const S = look.shops;
  if (S) out.shop = { ground: townLookMat('plaster', pick(S.ground)), paint: townLookMat('timber', pick(S.paint)),
    awning: rnd() < (S.awning ?? 0.5) ? townCloth(pick(S.awnings)) : null };
  // (pass 460, Confetti Key) `carnival`: fronts painted, not framed (carnivalFront): { trim: colour of the bands, sills and
  // window surrounds, shutters: [colours], bunting: [pennant colours], balconies: share with a balcony }.
  const C = look.carnival;
  if (C) out.carnival = { trim: townLookMat('plaster', C.trim), shutter: townLookMat('timber', pick(C.shutters)),
    bunting: C.bunting.map(townCloth), balcony: rnd() < (C.balconies ?? 0.4), shift: Math.floor(rnd() * C.bunting.length) };
  return out;
}
// A plain, unweathered cloth (an awning's colour and its white stripes), one material per colour.
// (pass 284) An awning's light stripe a cream, not a white: lit at the cel bands it was the brightest thing in a street.
const AWNING_WHITE = 0xdcd0b4;
function townCloth(color) {
  const key = `cloth:${color}`;
  if (!TOWN_LOOK_MATS.has(key)) { const m = new THREE.MeshStandardMaterial({ color, roughness: 0.9 }); m.userData.weathered = 'none'; TOWN_LOOK_MATS.set(key, m); }
  return TOWN_LOOK_MATS.get(key);
}
const bakedTownBits = () => typeof BAKED !== 'undefined' && !!BAKED['town-bits:oriel__plaster'];
// A Blender piece (oriel or dormer) in g at x, y, z turned by ry, its slots in the house's materials.
function townBit(g, piece, mats, x, y, z, ry) {
  const p = new THREE.Group(); p.position.set(x, y, z); p.rotation.y = ry;
  for (const slot of ['plaster', 'timber', 'roof', 'glass']) p.add(new THREE.Mesh(bakedGeometry(`town-bits:${piece}__${slot}`), mats[slot]));
  g.add(p);
}
function buildHouses(G, L, TR, out) {
  for (const H of L.houses) {
    const rnd = seeded(strSeed(`${L.id}:${H.rect.join(',')}`));
    if (!H.turn) { buildHouse(G, H, TR, rnd, out, L.bonfires, L.townLook); continue; }
    // (pass 241) A turned house: built square about its centre in a group of its own, the group turned; its fronts are
    // the sides with walkable ground a step past them; its culled lights and smoke moved to where it stands.
    const r = H.rect, cx = (r[0] + r[1]) / 2, cz = (r[2] + r[3]) / 2, g = new THREE.Group(), c = Math.cos(H.turn), s = Math.sin(H.turn);
    g.position.set(cx, 0, cz); g.rotation.y = -H.turn; G.add(g);
    const at = (lx, lz) => [cx + lx * c - lz * s, cz + lx * s + lz * c], hw = (r[1] - r[0]) / 2, hd = (r[3] - r[2]) / 2, f = 1.2, fronts = new Map();
    const y = houseBase(H, TR.regions);
    for (const [k, lx, lz, n] of [['n', 0, hd + f, hw], ['s', 0, -hd - f, hw], ['e', hw + f, 0, hd], ['w', -hw - f, 0, hd]]) {
      let best = -Infinity;
      for (const t of [-0.6, 0, 0.6]) {
        const [x, z] = at(lx + (k === 'n' || k === 's' ? t * n : 0), lz + (k === 'e' || k === 'w' ? t * n : 0)), fl = TR.floorY(x, z, y + 6);
        if (Number.isFinite(fl) && fl >= y - 0.5) best = Math.max(best, fl);
      }
      if (best > -Infinity) fronts.set(k, best);
    }
    // (pass 460) a carnival town's sides that face no floor but open air (the sea, a drop, a stair's far side) are
    // painted fronts too, without shops: no side of a house the player can see stands blank.
    const open = new Set();
    if (L.townLook && L.townLook.carnival) for (const [k, lx, lz] of [['n', 0, hd + 1.5], ['s', 0, -hd - 1.5], ['e', hw + 1.5, 0], ['w', -hw - 1.5, 0]]) {
      const [x, z] = at(lx, lz);
      if (!fronts.has(k) && !TR.solids.some(q => q.kind === 'house' && q.house !== H && boxHas(q, x, z))) open.add(k);
    }
    const sunk = lightSink ? lightSink.length : 0, smoke = out.smoke.length;
    buildHouse(g, { ...H, turn: 0, y, rect: [-hw, hw, -hd, hd] }, TR, rnd, out, L.bonfires, L.townLook, fronts, open);
    if (lightSink) for (let i = sunk; i < lightSink.length; i++) { const p = lightSink[i].position, [x, z] = at(p.x - 0, p.z - 0); p.set(x, p.y, z); }
    for (let i = smoke; i < out.smoke.length; i++) { const q = out.smoke[i], [x, z] = at(q.x, q.z); q.x = x; q.z = z; }
  }
}
function buildHouse(G, H, TR, rnd, out, bonfires, townLook, frontsGiven = null, openSides = null) {
  const look = houseLook(townLook, rnd);
  const V = VIS.town, M = look ? look.M : TOWN_MAT, r = H.rect, y = houseBase(H, TR.regions), eaves = y + H.eaves, gr = 0.03;
  const shop = look && look.shop && !H.stone && H.kind !== 'tower' && !H.burning && !H.ruined ? look.shop : null;
  const fronts = frontsGiven || houseFronts(H, TR.regions), stone = !!H.stone || H.kind === 'tower', inner = TR.regions.filter(R => (H.rooms || []).includes(R.id));
  const burnt = !!(H.burning || H.ruined), upperMat = burnt ? M.soot : M.plaster, wallMat = stone ? (burnt ? M.soot : M.stone) : upperMat;
  const desert = !!(townLook && townLook.desert);   // (pass 433, Aurel) plain plaster fronts, no timber, no jetty
  const carnival = look && look.carnival;   // (pass 460, Confetti Key) painted fronts, no timber, no jetty
  const groundTop = stone ? eaves : Math.min(eaves - 2, y + V.groundFloor), jet = k => !stone && !desert && !carnival && fronts.has(k) ? V.jetty : 0;
  const cx = (r[0] + r[1]) / 2, cz = (r[2] + r[3]) / 2, T = CONFIG.rooms.wallThickness;
  // The mass, in height bands: the stone ground storey, then the upper storeys, out over the street on its fronts (a
  // piece grows only where it reaches the house's sides). An enterable house leaves room for each of its rooms over
  // that room's height, along with the room's own walls (which show inside and out); round a stair inside, the house's
  // walls stay, hiding the stair's stepped side walls.
  const body = (p, y0, y1, mat, jets) => {
    if (y1 - y0 < 0.05) return;
    const grow = (i, k) => Math.abs(p[i] - r[i]) < 1e-6 ? gr + (jets ? jet(k) : 0) : 0;
    const q = [p[0] - grow(0, 'w'), p[1] + grow(1, 'e'), p[2] - grow(2, 's'), p[3] + grow(3, 'n')];
    townBox(G, q[1] - q[0], y1 - y0, q[3] - q[2], mat, (q[0] + q[1]) / 2, (y0 + y1) / 2, (q[2] + q[3]) / 2);
  };
  const grown = (q, m) => [q[0] - m, q[1] + m, q[2] - m, q[3] + m];
  const holes = inner.map(R => R.kind === 'ramp' ? { r: grown(R.rect, 0.03), y0: R.lo - CONFIG.height.slab, y1: R.hi + R.height }
                                                 : { r: grown(R.rect, T - 0.03), y0: R.lo - CONFIG.height.slab, y1: R.top });
  const cuts = [...new Set([y - 0.6, groundTop, eaves, ...holes.flatMap(h => [h.y0, h.y1])])].filter(v => v >= y - 0.6 && v <= eaves).sort((a, b) => a - b);
  for (let i = 0; i + 1 < cuts.length; i++) {
    const b0 = cuts[i], b1 = cuts[i + 1], mid = (b0 + b1) / 2, upper = b0 >= groundTop - 1e-6;
    for (const p of rectMinus(r, holes.filter(h => h.y0 < mid && h.y1 > mid).map(h => h.r))) body(p, b0, b1, upper || stone ? wallMat : M.stone, upper);
  }
  // Fronts: framing, windows, doors.
  const doors = [];   // spans of an enterable house's openings on each side: no wall drawn there
  for (const R of inner) for (const k of SIDES) {
    const E = EDGES[k];
    if (Math.abs(R.rect[E.at] - r[E.at]) < 0.05) doors.push({ k, a0: R.rect[E.lo], a1: R.rect[E.hi], lo: R.lo, top: R.kind === 'ramp' ? R.hi + R.height : R.top });
  }
  const windowMat = upper => H.burning && upper ? (rnd() < V.fireWindows ? M.fire : M.windowDark) : burnt ? M.windowDark
    : rnd() < (H.lit ?? V.lit) ? M.windowLit : M.windowDark;
  const fires = [];
  for (const [k, sideFloor] of fronts) {
    const S = houseSide(r, k), j = jet(k) + gr, n = Math.max(1, Math.round(S.len / V.post)), bay = S.len / n, sf = Math.max(y, sideFloor);
    const [j0, j1] = S.alongX ? [jet('w'), jet('e')] : [jet('s'), jet('n')];   // the corners jut out too
    if (stone) {   // a stone front: a string course, tall windows in rows, a great door
      for (let yy = sf + V.stoneStorey; yy < eaves - 0.5; yy += V.stoneStorey) sideBox(G, S, S.len + 0.1, 0.22, 0.16, M.stone, (S.a0 + S.a1) / 2, yy, gr + 0.08);
      const nw = Math.max(1, Math.floor(S.len / 3.2));
      for (let yy = sf + V.stoneStorey + (H.kind === 'tower' ? 1 : 0.3); yy + 1.9 < eaves - (H.kind === 'tower' ? 3.4 : 0.4); yy += V.stoneStorey)
        for (let i = 0; i < nw; i++) sideBox(G, S, 0.85, 1.7, 0.1, windowMat(true), S.a0 + (i + 0.5) * S.len / nw, yy + 0.85, gr + 0.05);
    } else if (desert) desertFront(G, S, Math.max(groundTop, sf + V.groundFloor), eaves, M, windowMat, rnd, gr);
    else if (carnival) carnivalFront(G, S, Math.max(groundTop, sf + V.groundFloor), eaves, M, carnival, windowMat, rnd, gr, k);
    else {   // timber framing over the upper storeys: rails at each floor, posts, braces at the ends
      const bands = [];
      for (let yy = Math.max(groundTop, sf + V.groundFloor); yy < eaves - 0.6; yy += V.storey) bands.push([yy, Math.min(eaves, yy + V.storey)]);
      if (bands.length) bands[bands.length - 1][1] = eaves;
      for (const [b0, b1] of bands) {
        sideBox(G, S, S.len + j0 + j1 + 0.1, 0.2, 0.14, M.timber, (S.a0 + S.a1 + j1 - j0) / 2, b0 + 0.1, j + 0.06);
        for (let i = 0; i <= n; i++) sideBox(G, S, 0.17, b1 - b0, 0.13, M.timber, S.a0 + i * bay + (i === 0 ? 0.08 : i === n ? -0.08 : 0), (b0 + b1) / 2, j + 0.06);
        for (const i of [0, n - 1]) if (bay > 0.8) sideBox(G, S, Math.hypot(bay, b1 - b0 - 0.2) - 0.1, 0.14, 0.11, M.timber,
          S.a0 + (i + 0.5) * bay, (b0 + b1) / 2 + 0.05, j + 0.05, (i === 0 ? 1 : -1) * Math.atan2(b1 - b0 - 0.2, bay));
        const glazed = new Set();
        if (b1 - b0 > 2) for (let i = 1; i < n - 1; i++) if (rnd() < V.windows) {
          const m = windowMat(true), wy = b0 + Math.min(1.35, (b1 - b0) * 0.55);
          sideBox(G, S, Math.min(0.8, bay * 0.6), 1.0, 0.1, m, S.a0 + (i + 0.5) * bay, wy, j + 0.05);
          sideBox(G, S, Math.min(1.0, bay * 0.75), 0.1, 0.22, M.timber, S.a0 + (i + 0.5) * bay, wy - 0.56, j + 0.1);
          if (shop && bay >= 1.4) for (const t of [-1, 1]) sideBox(G, S, 0.34, 1.0, 0.06, shop.paint, S.a0 + (i + 0.5) * bay + t * (Math.min(0.8, bay * 0.6) / 2 + 0.2), wy, j + 0.08);
          if (m === M.fire) fires.push({ S, a: S.a0 + (i + 0.5) * bay, y: wy, off: j + 0.25 });
          glazed.add(i);
        }
        // A `townLook` house's framing: crossed braces in each bay without a window, or a mid rail with short posts.
        if (look && look.pattern === 'cross' && bay > 0.8) for (let i = 1; i < n - 1; i++) if (!glazed.has(i)) for (const t of [1, -1])
          sideBox(G, S, Math.hypot(bay, b1 - b0 - 0.2) - 0.1, 0.12, 0.1, M.timber, S.a0 + (i + 0.5) * bay, (b0 + b1) / 2 + 0.05, j + 0.05, t * Math.atan2(b1 - b0 - 0.2, bay));
        // The rail runs at the windows' sill line, under the glass.
        if (look && look.pattern === 'rail') sideBox(G, S, S.len + j0 + j1 + 0.1, 0.14, 0.12, M.timber, (S.a0 + S.a1 + j1 - j0) / 2, b0 + Math.min(1.35, (b1 - b0) * 0.55) - 0.56, j + 0.05);
      }
      // A bay window jutting from the first upper storey, over a bay in the front's middle third.
      if (look && look.oriel && bakedTownBits() && !burnt && bands.length && S.len >= 6 && bands[0][0] + 3.3 <= eaves + 0.2) {
        const a = S.a0 + (Math.floor(n / 2) + 0.5) * bay, [ox, , oz] = S.pt(a, 0, j + 0.02);
        townBit(G, 'oriel', { ...M, glass: windowMat(true) }, ox, bands[0][0] + 0.3, oz, S.ry);
        look.oriel = false;   // one to a house
      }
      sideBox(G, S, S.len + j0 + j1 + 0.1, 0.24, 0.18, M.timber, (S.a0 + S.a1 + j1 - j0) / 2, eaves - 0.12, j + 0.08);
    }
    // The ground storey: a door or two and a small window, or the frame round an enterable house's real opening.
    const open = doors.filter(d => d.k === k);
    for (const d of open) {
      for (const a of [d.a0 - 0.12, d.a1 + 0.12]) sideBox(G, S, 0.24, d.top - d.lo, 0.2, M.timber, a, (d.lo + d.top) / 2, gr + 0.1);
      sideBox(G, S, d.a1 - d.a0 + 0.6, 0.28, 0.22, M.timber, (d.a0 + d.a1) / 2, d.top + 0.1, gr + 0.1);
    }
    if (shop && !open.length && !inner.length && S.len >= 3 && sf + 2.6 < eaves) shopFront(G, S, sf, Math.min(eaves - 0.3, sf + V.groundFloor), shop, M, windowMat, rnd);
    else if (!open.length && !inner.length && S.len >= 3 && sf < groundTop - 1.5) {
      const nd = S.len >= 9 ? 2 : 1;
      for (let i = 0; i < nd; i++) {
        const a = S.a0 + S.len * (i + 0.5) / nd + (rnd() - 0.5) * Math.min(2, S.len * 0.2);
        const dh = stone ? 3.0 : 2.3, dw = stone ? 1.7 : 1.15;
        sideBox(G, S, dw, dh, 0.12, M.timber, a, sf + dh / 2, gr + 0.05);
        sideBox(G, S, dw + 0.4, 0.3, 0.2, stone ? M.stone : M.timber, a, sf + dh + 0.12, gr + 0.08);
        if (!stone && S.len >= 5) sideBox(G, S, 0.7, 0.6, 0.1, windowMat(false), a + (a > (S.a0 + S.a1) / 2 ? -2 : 2), sf + 1.7, gr + 0.05);
      }
    }
  }
  if (carnival && !burnt) for (const k of openSides || []) carnivalFront(G, houseSide(r, k), y + V.groundFloor + 1.2, eaves, M, { ...carnival, balcony: false }, windowMat, rnd, gr);
  // Roof.
  if (H.flat) flatRoof(G, H, M, r, eaves, rnd);
  else if (H.kind === 'tower') {
    const w = r[1] - r[0], d = r[3] - r[2], rad = Math.hypot(w, d) / 2 + V.overhang * 0.8, h = houseRoof(H);
    const cone = new THREE.Mesh(new THREE.ConeGeometry(rad, h, 4), M.roof);
    cone.position.set(cx, eaves + h / 2, cz); cone.rotation.y = Math.PI / 4; cone.scale.set(w / Math.max(w, d), 1, d / Math.max(w, d)); G.add(cone);
    townBox(G, w + 0.5, 0.4, d + 0.5, M.stone, cx, eaves + 0.1, cz);
    townBox(G, 0.12, 1.6, 0.12, MAT.iron, cx, eaves + h + 0.7, cz);
    for (const k of SIDES) {   // the belfry: dark openings under the spire
      const S = houseSide(r, k), nb = Math.max(1, Math.floor(S.len / 2.2));
      for (let i = 0; i < nb; i++) sideBox(G, S, 0.95, 2.4, 0.08, M.windowDark, S.a0 + (i + 0.5) * S.len / nb, eaves - 1.9, gr + 0.04);
    }
  } else {
    const alongX = H.ridge === 'x', len = alongX ? r[1] - r[0] : r[3] - r[2], dep = alongX ? r[3] - r[2] : r[1] - r[0];
    const ov = V.overhang, rise = houseRoof(H), pitch = CONFIG.houses.pitch, g = new THREE.Group();
    g.position.set(cx, eaves, cz); g.rotation.y = alongX ? 0 : Math.PI / 2;
    const half = dep / 2 + ov, a = Math.atan2(rise + ov * pitch, half), slope = Math.hypot(half, rise + ov * pitch);
    const missing = H.ruined ? (rnd() < 0.5 ? -1 : 1) : 0;
    for (const s of [-1, 1]) {
      if (s === missing) {   // a ruin: the rafters stand bare on one side
        for (let x = -len / 2 + 0.3; x < len / 2 - 0.2; x += 0.9) if (rnd() < 0.75)
          townBox(g, 0.14, 0.18, slope * (0.6 + rnd() * 0.4), M.char, x, (rise - ov * pitch) / 2, s * half / 2, 0, s > 0 ? a : -a);
        continue;
      }
      townBox(g, len + 2 * ov, 0.24, slope, M.roof, 0, (rise - ov * pitch) / 2 + 0.12, s * half / 2, 0, s > 0 ? a : -a);
    }
    for (const s of [-1, 1]) {
      if (H.ruined && s === missing) continue;
      const gab = new THREE.Mesh(gableGeometry(dep, rise, 0.3), stone ? wallMat : upperMat);
      gab.position.set(s * (len / 2 - 0.15 + gr + jet(alongX ? (s > 0 ? 'e' : 'w') : (s > 0 ? 'n' : 's'))), 0, 0); gab.rotation.y = Math.PI / 2; g.add(gab);
      // (pass 460) a carnival gable on a front: a diamond window (the harlequin's) and bargeboards in its trim along the roof's ends
      if (carnival && !burnt && fronts.has(alongX ? (s > 0 ? 'e' : 'w') : (s > 0 ? 'n' : 's'))) {
        if (rise > 1.6) townBox(g, 0.12, 0.62, 0.62, windowMat(true), s * (len / 2 + gr + 0.04), rise * 0.4, 0, 0, Math.PI / 4);
        for (const t of [-1, 1]) townBox(g, 0.16, 0.3, slope, carnival.trim, s * (len / 2 + ov + 0.08), (rise - ov * pitch) / 2 + 0.1, t * half / 2, 0, t > 0 ? a : -a);
      }
    }
    if (!missing) townBox(g, len + 2 * ov, 0.2, 0.28, M.timber, 0, rise + 0.16, 0);
    // A `townLook` house's dormers: on a slope that looks onto the street, up to 40% of the way up from the eaves, low
    // enough that the piece's body (2.6 m deep, tools/blender/town_bits.py) stays on its own slope, under the ridge.
    const dormT = Math.min(0.4, 1 - 2.7 / half);
    if (look && look.dormer && !H.ruined && bakedTownBits() && len >= 5 && dormT >= 0.15) {
      const s = fronts.has(alongX ? 'n' : 'e') ? 1 : -1, t = dormT, nd = len >= 10 ? 2 : 1, dz = s * half * (1 - t), dy = -ov * pitch + (rise + ov * pitch) * t + 0.12;
      for (let i = 0; i < nd; i++) townBit(g, 'dormer', { ...M, glass: windowMat(true) }, nd === 1 ? 0 : (i - 0.5) * len * 0.45, dy, dz, s > 0 ? 0 : Math.PI);
    }
    const chx = (rnd() - 0.5) * len * 0.5, chs = rnd() < 0.5 ? -1 : 1;
    if (!H.ruined) townBox(g, 0.75, rise * 0.55 + 1.3, 0.75, M.stone, chx, rise * 0.45 + (rise * 0.55 + 1.3) / 2, chs * dep * 0.18);
    G.add(g);
  }
  // Inside an enterable house's roofed rooms: beams under the ceiling and, in a room big enough, a table with benches
  // near its middle (unless a bonfire is there). Rendering only, like all dressing.
  for (const R of inner) {
    if (R.kind !== 'room' || R.open) continue;
    const [x0, x1, z0, z1] = R.rect, w = x1 - x0, d = z1 - z0, alongX = w < d, span = alongX ? w : d;
    for (let a = (alongX ? z0 : x0) + 0.8; a < (alongX ? z1 : x1) - 0.5; a += V.beam)
      alongX ? townBox(G, span, 0.22, 0.2, M.timber, (x0 + x1) / 2, R.top - 0.11, a) : townBox(G, 0.2, 0.22, span, M.timber, a, R.top - 0.11, (z0 + z1) / 2);
    const tx = (x0 + x1) / 2 + (rnd() - 0.5) * w * 0.2, tz = (z0 + z1) / 2 + (rnd() - 0.5) * d * 0.2;
    if (w * d < V.table.area || bonfires.some(b => Math.hypot(b.x - tx, b.z - tz) < V.table.clear)) continue;
    const g = new THREE.Group(); g.position.set(tx, R.lo, tz); g.rotation.y = alongX ? Math.PI / 2 : 0;
    townBox(g, 2.4, 0.1, 0.9, M.wood, 0, 0.78, 0);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) townBox(g, 0.1, 0.75, 0.1, M.timber, sx * 1.05, 0.38, sz * 0.35);
    for (const sz of [-1, 1]) townBox(g, 2.2, 0.08, 0.32, M.wood, 0, 0.45, sz * 0.8);
    G.add(g);
  }
  // Fire: flames out of the burning windows, one of them lighting the street; smoke over the roof.
  const top = eaves + houseRoof(H);
  if (H.burning) {
    fires.sort(() => rnd() - 0.5).slice(0, V.fire.flames).forEach((f, i) => {
      const [x, , z] = f.S.pt(f.a, f.y, f.off);
      let light = null;
      if (i === 0) {
        const F = V.fireLight, [lx, , lz] = f.S.pt(f.a, f.y, f.off + 2);
        light = new THREE.PointLight(F.color, F.intensity, F.range, 1); light.position.set(lx, f.y + 0.5, lz);
      }
      addFlame(G, x, f.y + 0.35, z, V.fire.windowFlame, light, 0xff7a30);
    });
    addFlame(G, cx + (rnd() - 0.5) * 2, top - 0.2, cz + (rnd() - 0.5) * 2, V.fire.roofFlame, null, 0xff8a40);
  }
  if (H.burning || H.ruined) out.smoke.push({ x: cx, y: top, z: cz, k: H.burning ? 1 : V.fire.ruinSmoke });   // a ruin still smoulders
}

// (pass 433, Aurel) A desert front over its upper storeys: plain plaster, tall windows under pointed heads, now and
// then a carved wooden screen jutting over the street, a band of tile under the parapet. From b0 to the eaves.
function desertFront(G, S, b0, eaves, M, windowMat, rnd, gr) {
  const V = VIS.town, n = Math.max(1, Math.floor(S.len / 2.6)), bay = S.len / n;
  for (let yy = b0; yy + 2 < eaves - 0.4; yy += V.storey) {
    const screen = S.len >= 6 && rnd() < 0.3 ? Math.floor(n / 2) : -1;
    for (let i = 0; i < n; i++) {
      const a = S.a0 + (i + 0.5) * bay, wy = yy + 1.25;
      if (i === screen) {   // the screen: a box of dark wood on brackets, its face in fine bars
        sideBox(G, S, 1.5, 1.9, 0.7, M.timber, a, wy, gr + 0.35);
        for (let k = -2; k <= 2; k++) sideBox(G, S, 0.06, 1.6, 0.06, M.windowDark, a + k * 0.26, wy, gr + 0.72);
        sideBox(G, S, 1.7, 0.16, 0.85, M.roof, a, wy + 1.0, gr + 0.4);
        continue;
      }
      if (rnd() > 0.75) continue;
      const m = windowMat(true);
      sideBox(G, S, 0.62, 1.25, 0.1, m, a, wy, gr + 0.04);
      sideBox(G, S, 0.44, 0.44, 0.1, m, a, wy + 0.62, gr + 0.04, Math.PI / 4);   // the pointed head
      sideBox(G, S, 0.9, 0.1, 0.2, M.plaster, a, wy - 0.68, gr + 0.1);           // the sill
    }
  }
  sideBox(G, S, S.len - 0.04, 0.2, 0.12, M.roof, (S.a0 + S.a1) / 2, eaves - 0.45 + (rnd() - 0.5) * 0.1, gr + 0.05);   // the tile band (its own height a house)
}
// (pass 460, Confetti Key) A carnival front over its upper storeys, painted in the house's colour: a band in its trim at
// each floor and a deep cornice under the eaves, tall windows in trim surrounds between shutters in a second colour,
// on some houses a balcony on the first storey, and the front dressed for the parade: a string of pennants swagged
// under the cornice. From b0 to the eaves. Every piece's face stands its own distance out from the wall (gr): none
// shares a plane with another where they overlap (the glitch sweep's z-fight).
const PENNANT = (() => { const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([-0.2, 0, 0, 0.2, 0, 0, 0, -0.42, 0], 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute([0, 0, 1, 0, 0, 1, 0, 0, 1], 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 1, 1, 1, 0.5, 0], 2)); g.setIndex([0, 2, 1]); return g; })();
function carnivalFront(G, S, b0, eaves, M, C, windowMat, rnd, gr) {
  const V = VIS.town, n = Math.max(1, Math.floor(S.len / 2.3)), bay = S.len / n, mid = (S.a0 + S.a1) / 2;
  let first = true;
  for (let yy = b0; yy + 2 < eaves - 0.6; yy += V.storey) {
    sideBox(G, S, S.len - 0.02, 0.2, 0.14, C.trim, mid, yy + 0.1, gr + 0.05);   // the floor band
    const balcony = first && C.balcony && S.len >= 4.5;
    for (let i = 0; i < n; i++) {
      const a = S.a0 + (i + 0.5) * bay, wy = yy + 1.3, ww = Math.min(0.72, bay * 0.34);
      if (!balcony && rnd() > 0.85) continue;
      sideBox(G, S, ww + 0.26, 1.72, 0.06, C.trim, a, wy, gr + 0.02);            // the surround (face gr + 0.05)
      sideBox(G, S, ww, 1.46, 0.06, windowMat(true), a, wy, gr + 0.045);          // the glass (gr + 0.075)
      for (const t of [-1, 1]) sideBox(G, S, ww * 0.55, 1.46, 0.05, C.shutter, a + t * (ww / 2 + 0.13 + ww * 0.3), wy, gr + 0.04);   // shutters (gr + 0.065)
      sideBox(G, S, ww + 0.5, 0.1, 0.24, C.trim, a, wy - 0.91, gr + 0.1);         // the sill
      sideBox(G, S, ww + 0.4, 0.14, 0.16, C.trim, a, wy + 0.93, gr + 0.07);       // the head
    }
    if (balcony) {   // a balcony along the first storey's middle bays, its rail hung with pennants
      const bw = Math.min(S.len - 1.2, Math.max(2.4, bay * Math.min(n, 3))), by = yy + 0.25, out = 0.75;
      sideBox(G, S, bw, 0.16, out, C.trim, mid, by, gr + out / 2);
      sideBox(G, S, bw, 0.08, 0.08, M.timber, mid, by + 1.0, gr + out - 0.04);
      for (let x = -bw / 2 + 0.05; x <= bw / 2 + 0.01; x += 0.32) sideBox(G, S, 0.05, 0.92, 0.05, M.timber, mid + x, by + 0.5, gr + out - 0.04);
      for (const t of [-1, 1]) sideBox(G, S, 0.08, 0.92, out - 0.08, M.timber, mid + t * (bw / 2 - 0.04), by + 0.5, gr + out / 2);
      pennants(G, S, mid - bw / 2 + 0.1, mid + bw / 2 - 0.1, by + 0.98, 0.12, gr + out + 0.01, C, rnd);
    }
    first = false;
  }
  sideBox(G, S, S.len - 0.02, 0.34, 0.36, C.trim, mid, eaves - 0.2, gr + 0.16);   // the cornice (within its own front: a neighbour's may stand at its height)
  pennants(G, S, S.a0 + 0.3, S.a1 - 0.3, eaves - 0.45, Math.min(0.6, S.len * 0.08), gr + 0.36, C, rnd);
}
// A string of pennants from a0 to a1 along side S, hung from y and sagging `sag` m at its middle, `off` m out.
function pennants(G, S, a0, a1, y, sag, off, C, rnd) {
  const n = Math.max(2, Math.round((a1 - a0) / 0.5)), at = t => y - sag * (1 - (2 * t - 1) ** 2), str = townCloth(0x3a2a30);
  // which way a box turned by S.ry has its own x along the side (its tilt's sign)
  const p0 = S.pt(0, 0, 0), p1 = S.pt(1, 0, 0), k = Math.sign((p1[0] - p0[0]) * Math.cos(S.ry) - (p1[2] - p0[2]) * Math.sin(S.ry)) || 1;
  for (let i = 0; i < n; i++) {
    const t0 = i / n, t1 = (i + 1) / n, x0 = a0 + (a1 - a0) * t0, x1 = a0 + (a1 - a0) * t1, y0 = at(t0), y1 = at(t1);
    sideBox(G, S, Math.hypot(x1 - x0, y1 - y0) + 0.02, 0.03, 0.03, str, (x0 + x1) / 2, (y0 + y1) / 2, off, k * Math.atan2(y1 - y0, x1 - x0));
    const [px, , pz] = S.pt((x0 + x1) / 2, 0, off + 0.02), m = new THREE.Mesh(PENNANT, C.bunting[(i + C.shift) % C.bunting.length]);
    m.position.set(px, (y0 + y1) / 2, pz); m.rotation.set(0, S.ry, 0); G.add(m);
  }
}
// (pass 433, Aurel) A flat roof behind a parapet (`H.flat`), with a dome on a drum where the house has `dome`; a flat
// tower (`minaret`) gets a balcony, a slim lantern and a dome under a gold finial. Its height is js/terrain.js houseRoof.
const HALF_DOME = new THREE.SphereGeometry(1, 18, 8, 0, Math.PI * 2, 0, Math.PI / 2);
function flatRoof(G, H, M, r, eaves, rnd) {
  const w = r[1] - r[0], d = r[3] - r[2], cx = (r[0] + r[1]) / 2, cz = (r[2] + r[3]) / 2, R = flatDome(H);
  const dome = (x, y, z, rad) => { const m = new THREE.Mesh(HALF_DOME, M.roof); m.position.set(x, y, z); m.scale.set(rad, rad * 1.15, rad); G.add(m);
    townCyl(G, 0.06, 0.1, 0.9, 6, TOWN_MAT.gilt, x, y + rad * 1.15 + 0.4, z); townCyl(G, 0.16, 0.16, 0.2, 8, TOWN_MAT.gilt, x, y + rad * 1.15 + 0.9, z); };
  if (H.kind === 'tower') {
    townCyl(G, Math.max(w, d) / 2 + 0.7, Math.max(w, d) / 2 + 0.3, 0.35, 12, M.plaster, cx, eaves + 0.17, cz);
    townCyl(G, Math.max(w, d) / 2 + 0.7, Math.max(w, d) / 2 + 0.7, 0.8, 12, M.roof, cx, eaves + 0.75, cz);
    const sr = Math.min(w, d) * 0.32;
    townCyl(G, sr, sr, 3, 8, M.plaster, cx, eaves + 1.5 + 0.35, cz);
    for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2; townBox(G, 0.5, 1.4, 0.1, M.windowDark, cx + Math.sin(a) * sr, eaves + 2.2, cz + Math.cos(a) * sr, a); }
    townCyl(G, sr + 0.25, sr + 0.25, 0.25, 8, M.plaster, cx, eaves + 3.4, cz);
    dome(cx, eaves + 3.5, cz, sr + 0.15);
    return;
  }
  const P = 0.8, t = 0.28;   // the parapet
  // (inside the house's own rect: a neighbour's parapet of the same height never shares a face with it)
  for (const [pw, pd, x, z] of [[w - 0.02, t, cx, r[2] + t / 2], [w - 0.02, t, cx, r[3] - t / 2], [t, d - 0.02, r[0] + t / 2, cz], [t, d - 0.02, r[1] - t / 2, cz]])
    townBox(G, pw, P, pd, M.plaster, x, eaves + P / 2, z);
  if (R) { const dr = R - 0.25; townCyl(G, dr, dr, 0.7, 18, M.plaster, cx, eaves + 0.35, cz); dome(cx, eaves + 0.7, cz, dr); }
  else if (w * d > 40 && rnd() < 0.4) townBox(G, 2.2, 2.1, 2.2, M.plaster, cx + (rnd() - 0.5) * (w - 3), eaves + 1.05, cz + (rnd() - 0.5) * (d - 3));   // the stair's hut
}

// (pass 270, Corvel: "bare plaster walls") A house front's ground storey as a shop, from its street's floor sf up to
// top: the storey painted, a stone plinth, timber corner posts; in bays of about 3 m a painted door in its frame or a
// shop window with open shutters, under a striped awning on the houses that have one. At least one door to a front.
// Each front stands its own few cm proud (gr, from g0): two houses in a row on one street line would flicker where they
// overlap; a wall's front (wallFront, g0 past every house's) never shares a plane with the house front before it.
function shopFront(G, S, sf, top, shop, M, windowMat, rnd, g0 = 0.03) {
  const gr = g0 + Math.floor(rnd() * 5) * 0.012, h = top - sf, n = Math.max(1, Math.floor(S.len / 3.1)), bay = S.len / n, door = Math.floor(rnd() * n);
  sideBox(G, S, S.len, h, 0.05, shop.ground, (S.a0 + S.a1) / 2, sf + h / 2, gr + 0.02);
  sideBox(G, S, S.len + 0.08, 0.4, 0.14, M.stone, (S.a0 + S.a1) / 2, sf + 0.2, gr + 0.075);   // (its back at gr + 0.005: the posts' backs stand at gr)
  for (const a of [S.a0 + 0.1, S.a1 - 0.1]) sideBox(G, S, 0.2, h, 0.10, M.timber, a, sf + h / 2, gr + 0.08);
  for (let i = 0; i < n; i++) {
    const a = S.a0 + (i + 0.5) * bay;
    if (i === door || (bay > 2.6 && rnd() < 0.3)) {   // a door, painted, in a timber frame
      const dh = Math.min(2.3, h - 0.35);
      sideBox(G, S, 1.1, dh, 0.08, shop.paint, a, sf + dh / 2, gr + 0.06);
      for (const t of [-1, 1]) sideBox(G, S, 0.16, dh + 0.1, 0.14, M.timber, a + t * 0.63, sf + dh / 2, gr + 0.08);
      sideBox(G, S, 1.5, 0.18, 0.18, M.timber, a, sf + dh + 0.08, gr + 0.1);
    } else if (bay >= 2.2) {   // a shop window, its shutters thrown open
      const wy = sf + Math.min(1.45, h * 0.5), ww = Math.min(1.5, bay - 1.2);
      sideBox(G, S, ww, 1.1, 0.06, windowMat(false), a, wy, gr + 0.05);
      sideBox(G, S, ww + 0.3, 0.12, 0.3, M.timber, a, wy - 0.6, gr + 0.14);
      for (const t of [-1, 1]) sideBox(G, S, ww / 2, 1.1, 0.06, shop.paint, a + t * (ww * 0.75 + 0.06), wy, gr + 0.07);
      if (shop.awning && wy + 1.05 < top) {   // a striped awning over it, sloping down to the street
        const aw = ww + 0.8, ay = Math.min(top - 0.15, wy + 1.0);
        for (let k = 0; k < 4; k++) sideBox(G, S, aw / 4, 0.05, 1.0, k % 2 ? townCloth(AWNING_WHITE) : shop.awning, a - aw / 2 + (k + 0.5) * aw / 4, ay - 0.2, gr + 0.5).rotateX(0.38);
      }
    }
  }
}

// (pass 270, Corvel: "bare plaster walls") A town wall standing bare in front of its houses dressed as a row of low
// houses built against it: shops on the ground storey (shopFront), a timber-framed storey with shuttered windows up to
// its top, a pent roof along it. `look` is a house look (houseLook) with its `shop`.
function wallFront(G, F, a0, a1, y, top, look, rnd) {
  const M = look.M, shop = look.shop, len = a1 - a0, mid = (a0 + a1) / 2, g1 = Math.min(top, y + 3.1);
  shopFront(G, { ...F, a0, a1, len }, y, g1, shop, M, () => rnd() < 0.3 ? M.windowLit : M.windowDark, rnd, 0.09);
  if (top - g1 < 1.2) return;
  if (look.carnival) {   // (pass 460) a carnival town's: painted, banded, shuttered, under its pent roof
    sideBox(G, F, len, top - g1, 0.05, M.plaster, mid, (g1 + top) / 2, 0.05);
    carnivalFront(G, { ...F, a0, a1, len }, g1, top, M, look.carnival, () => rnd() < 0.3 ? M.windowLit : M.windowDark, rnd, 0.08);
    sideBox(G, F, len + 0.4, 0.14, 1.3, M.roof, mid, top + 0.08, 0.35).rotateX(0.42);
    return;
  }
  sideBox(G, F, len, top - g1, 0.05, M.plaster, mid, (g1 + top) / 2, 0.05);
  for (const yy of [g1 + 0.1, top - 0.12]) sideBox(G, F, len + 0.1, 0.22, 0.16, M.timber, mid, yy, 0.1);
  const n = Math.max(1, Math.round(len / 1.6)), bay = len / n;
  for (let i = 0; i <= n; i++) sideBox(G, F, 0.16, top - g1, 0.12, M.timber, a0 + i * bay, (g1 + top) / 2, 0.08);
  if (top - g1 >= 2) for (let i = 1; i < n - 1; i += 2) {
    const wy = g1 + (top - g1) * 0.52, a = a0 + (i + 0.5) * bay;
    sideBox(G, F, Math.min(0.8, bay * 0.55), 0.95, 0.06, rnd() < 0.3 ? M.windowLit : M.windowDark, a, wy, 0.08);
    for (const t of [-1, 1]) sideBox(G, F, 0.32, 0.95, 0.05, shop.paint, a + t * (Math.min(0.8, bay * 0.55) / 2 + 0.19), wy, 0.1);
  }
  sideBox(G, F, len + 0.4, 0.14, 1.3, M.roof, mid, top + 0.08, 0.35).rotateX(0.42);   // its pent roof, eaves out over the street
}

// ---- street clutter -----------------------------------------------------------------------------------------
// Along the walls of a town's open rooms (where the house fronts are): barrels, crates and sacks at their foot, hanging
// signs and lanterns on iron brackets above. Rendering only: none of it collides. Kept clear of wall ends (doorways),
// gates, bonfires and fires (clearOf), props and ramps.
function dressTownStreets(G, L, TR, rnd, clearOf) {
  // A wall standing bare in front of the houses (js/scene.js draws a shaped room's wall whole unless the houses cover it
  // all along): its stretches no house stands behind, each at least 3 m, half a metre at a time.
  const hs = L.houses.map(H => { const r = H.rect, base = houseBase(H, TR.regions);
    return { cx: (r[0] + r[1]) / 2, cz: (r[2] + r[3]) / 2, hw: (r[1] - r[0]) / 2 + 0.05, hd: (r[3] - r[2]) / 2 + 0.05, c: Math.cos(H.turn || 0), s: Math.sin(H.turn || 0), base, top: base + H.eaves + 0.5 }; });
  const housed = (w, F, a) => { const [x, , z] = F.pt(a, 0, -0.2);
    return hs.some(h => w.y0 >= h.base - 0.05 && w.y1 <= h.top && Math.abs((x - h.cx) * h.c + (z - h.cz) * h.s) <= h.hw && Math.abs(-(x - h.cx) * h.s + (z - h.cz) * h.c) <= h.hd); };
  const bare = (w, F, a0, a1) => {
    const out = [], n = Math.max(1, Math.round((a1 - a0) / 0.5)), d = (a1 - a0) / n;
    let r0 = null;
    for (let i = 0; i <= n; i++) {
      const open = i < n && !housed(w, F, a0 + (i + 0.5) * d);
      if (open && r0 === null) r0 = a0 + i * d;
      if (!open && r0 !== null) { if (a0 + i * d - r0 >= 3) out.push([r0, a0 + i * d]); r0 = null; }
    }
    return out;
  };
  const V = VIS.town, M = TOWN_MAT, glowMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(V.lanternColor).multiplyScalar(2) });
  const near = (x, z, m) => TR.solids.some(s => s.kind === 'prop' && x > s.x0 - m && x < s.x1 + m && z > s.z0 - m && z < s.z1 + m)
    || (L.ramps || []).some(r => x > r.rect[0] - m && x < r.rect[1] + m && z > r.rect[2] - m && z < r.rect[3] + m);
  for (const w of TR.solids) {
    if (w.kind !== 'wall' || w.rock || !w.region || w.region.kind !== 'room' || !w.region.open) continue;   // rock (pass 254): no house fronts there
    // The wall stands outside its room's edge `w.edge`; its face toward the room is that edge. A shaped room's wall
    // (pass 241) keeps its stretch of side as `line`, with the normal into the room.
    const F = w.line ? lineFrame(w.line) : edgeFrame(w.region.rect, w.edge, -1), y = w.region.lo;
    const a0 = w.line ? 0 : F.alongX ? w.x0 : w.z0, a1 = w.line ? F.len : F.alongX ? w.x1 : w.z1;
    if (a1 - a0 < 3) continue;
    // (pass 310c) A fort's wall (its room's `battlements`): bare stone, a coping along its top and merlons on it, no
    // house fronts, signs or lanterns; its foot still gets the barrels and crates of a working place.
    const fort = !!w.region.src.battlements;
    if (fort) {
      const stone = townCloth(w.region.src.wall ?? 0x7a766c), top = w.y1, g = new THREE.Group();
      const [cx, , cz] = F.pt((a0 + a1) / 2, top, -0.2); g.position.set(cx, top, cz); g.rotation.y = F.ry;
      townBox(g, a1 - a0, 0.25, 1.1, stone, 0, 0.12, 0);
      for (let a = a0 + 0.9; a < a1 - 0.6; a += 2.2) townBox(g, 1.1, 1.0, 0.8, stone, a - (a0 + a1) / 2, 0.75, 0);
      G.add(g);
    }
    if (!fort && L.townLook && L.townLook.shops) for (const [b0, b1] of bare(w, F, a0, a1)) wallFront(G, F, b0, b1, y, w.y1, houseLook(L.townLook, rnd), rnd);
    const put = (a, off, build) => {
      const [x, , z] = F.pt(a, y, off);
      if (!clearOf(x, z, V.clutterClear.flames) || near(x, z, V.clutterClear.props)) return;
      const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = F.ry; build(g); G.add(g);
    };
    for (let a = a0 + 1 + rnd() * 2; a < a1 - 1; a += between(rnd, V.clutter)) {
      const kind = rnd();
      put(a, 0.45, g => {
        if (kind < 0.35) { barrel(g, 0, 0, 0); if (rnd() < 0.5) barrel(g, 0.65, 0, 0.05); }
        else if (kind < 0.65) { townBox(g, 0.7, 0.7, 0.7, M.wood, 0, 0.35, 0, rnd() * 0.4); if (rnd() < 0.4) townBox(g, 0.55, 0.55, 0.55, M.wood, 0.05, 0.98, 0, rnd()); }
        else if (kind < 0.85) for (let i = 0; i < 3; i++) townBox(g, 0.55, 0.32, 0.4, M.sack, (i - 1) * 0.45, 0.16, (rnd() - 0.5) * 0.2, rnd() - 0.5);
        else { townBox(g, 1.6, 0.1, 0.5, M.wood, 0, 0.45, 0); for (const s of [-0.65, 0.65]) townBox(g, 0.08, 0.45, 0.4, M.wood, s, 0.22, 0); }   // a bench
      });
    }
    if (fort) continue;
    for (let a = a0 + V.sign * (0.3 + rnd() * 0.5); a < a1 - 1; a += V.sign * (0.8 + rnd() * 0.4)) put(a, 0, g => {   // a sign over a door
      townBox(g, 0.06, 0.06, 1.1, MAT.iron, 0, 3.6, 0.6);
      townBox(g, 0.06, 0.06, 0.5, MAT.iron, 0, 3.4, 0.35, 0, 0.7);
      townBox(g, 0.06, 0.7, 0.9, M.wood, 0, 3.15, 0.75);
    });
    for (let a = a0 + V.lantern * (0.4 + rnd() * 0.4); a < a1 - 1; a += V.lantern * (0.8 + rnd() * 0.4)) put(a, 0, g => {   // a lantern
      townBox(g, 0.06, 0.06, 0.55, MAT.iron, 0, 3.0, 0.3);
      townBox(g, 0.22, 0.32, 0.22, MAT.iron, 0, 2.78, 0.55);
      townBox(g, 0.15, 0.22, 0.15, glowMat, 0, 2.78, 0.55);
      const glow = glowSprite(V.lanternColor, 1, 1.4, 0.5, 0.6); glow.position.set(0, 2.78, 0.55); g.add(glow);
    });
  }
}

// Every prop of a room level, on the floor under it.
function buildProps(G, L, TR) {
  for (const P of L.props) {
    const y = TR.floorY(P.x, P.z, P.y);
    if (!Number.isFinite(y)) continue;
    const g = new THREE.Group(); g.position.set(P.x, y, P.z); g.rotation.y = P.yaw || 0;
    PROP_LOOKS[P.kind](g, P);
    G.add(g);
  }
}

late.register({ get TOWN_MAT() { return TOWN_MAT; }, get townBox() { return townBox; }, set townBox(v) { townBox = v; }, get townCyl() { return townCyl; }, set townCyl(v) { townCyl = v; }, get barrel() { return barrel; }, set barrel(v) { barrel = v; }, get bakedFountain() { return bakedFountain; }, set bakedFountain(v) { bakedFountain = v; }, get PROP_LOOKS() { return PROP_LOOKS; }, get beachPiece() { return beachPiece; }, set beachPiece(v) { beachPiece = v; }, get bakedCastleBits() { return bakedCastleBits; }, get buildBarricade() { return buildBarricade; }, set buildBarricade(v) { buildBarricade = v; }, get gableGeometry() { return gableGeometry; }, set gableGeometry(v) { gableGeometry = v; }, get SIDES() { return SIDES; }, get houseFronts() { return houseFronts; }, set houseFronts(v) { houseFronts = v; }, get edgeFrame() { return edgeFrame; }, set edgeFrame(v) { edgeFrame = v; }, get houseSide() { return houseSide; }, get lineFrame() { return lineFrame; }, set lineFrame(v) { lineFrame = v; }, get sideBox() { return sideBox; }, set sideBox(v) { sideBox = v; }, get TOWN_LOOK_MATS() { return TOWN_LOOK_MATS; }, get townLookMat() { return townLookMat; }, set townLookMat(v) { townLookMat = v; }, get houseLook() { return houseLook; }, set houseLook(v) { houseLook = v; }, get AWNING_WHITE() { return AWNING_WHITE; }, get townCloth() { return townCloth; }, set townCloth(v) { townCloth = v; }, get bakedTownBits() { return bakedTownBits; }, get townBit() { return townBit; }, set townBit(v) { townBit = v; }, get buildHouses() { return buildHouses; }, set buildHouses(v) { buildHouses = v; }, get buildHouse() { return buildHouse; }, set buildHouse(v) { buildHouse = v; }, get desertFront() { return desertFront; }, set desertFront(v) { desertFront = v; }, get PENNANT() { return PENNANT; }, get carnivalFront() { return carnivalFront; }, set carnivalFront(v) { carnivalFront = v; }, get pennants() { return pennants; }, set pennants(v) { pennants = v; }, get HALF_DOME() { return HALF_DOME; }, get flatRoof() { return flatRoof; }, set flatRoof(v) { flatRoof = v; }, get shopFront() { return shopFront; }, set shopFront(v) { shopFront = v; }, get wallFront() { return wallFront; }, set wallFront(v) { wallFront = v; }, get dressTownStreets() { return dressTownStreets; }, set dressTownStreets(v) { dressTownStreets = v; }, get buildProps() { return buildProps; }, set buildProps(v) { buildProps = v; } });
export { TOWN_MAT, townBox, townCyl, barrel, bakedFountain, PROP_LOOKS, beachPiece, bakedCastleBits, buildBarricade, gableGeometry, SIDES, houseFronts, edgeFrame, houseSide, lineFrame, sideBox, TOWN_LOOK_MATS, townLookMat, houseLook, AWNING_WHITE, townCloth, bakedTownBits, townBit, buildHouses, buildHouse, desertFront, PENNANT, carnivalFront, pennants, HALF_DOME, flatRoof, shopFront, wallFront, dressTownStreets, buildProps };
