// Moved from js/levels/hookrock-foes.js by tools/migrate/to-modules.mjs.
import { late } from '../late.js';
// ============================================================================
// Hook Rock's fights (pass 370, the block-out; docs/islands/hookrock/sheet.md): who fights at each of the island's
// named fight spots. The level (js/levels/hookrock.js) owns where each spot is, its floor and the checkpoints; this file
// owns who stands there. Keyed by spot id, as js/levels/corvel-foes.js.
// Each entry: `why` (one line, what they are doing there), `foes` ({ kind, at: [dx, dz] m from the spot's centre,
// yaw? }), `might` (the zone's might, js/game-level.js).
// `kind` is the sheet's foe, each its own built foe since pass 380 (HOOKROCK_KINDS[kind].enemy).
// The riot (the island's one big idea): every fight of two or three is the prisoners (Chain Gang, Bolter) against
// Bertil's warders (Turnkey, Hound): js/levels/hookrock.js makes each fight of two sides a zone `riot` (js/riot.js),
// each foe on its kind's `side` (HOOKROCK_KINDS below).
// 13 fights, 22 foes (Corvel 9 and 15; Mosshorn's sheet 12 and 19): five of 1, seven of 2, one of 3.
const HOOKROCK_FOES = (() => {
  const C = 'chainGang', T = 'turnkey', B = 'bolter', H = 'hound';
  return {
    cells: { why: 'a Bolter rattling the bars of the cell across from yours', foes: [{ kind: B, at: [0, 6] }] },
    flood: { why: 'riot: a Chain Gang and a Turnkey on the dry half of the flooded hall', foes: [{ kind: C, at: [-4, 2] }, { kind: T, at: [3, 4] }] },
    stair: { why: 'a Hound at the stair head, nose down on your trail', foes: [{ kind: H, at: [0, 0] }] },
    gallery: { why: 'riot: a Hound has a Bolter pinned against the cell bars', foes: [{ kind: H, at: [-2, 0] }, { kind: B, at: [3, 2] }] },
    'gallery-end': { why: 'a Turnkey on his rounds at the gallery\'s far end', foes: [{ kind: T, at: [0, 0] }] },
    laundry: { why: 'the Trusty guards his doll among the wet sheets', foes: [{ kind: 'trusty', at: [0, 0] }] },
    mess: { why: 'riot over food: a Chain Gang against a Turnkey among the tables', foes: [{ kind: C, at: [-3, 0] }, { kind: T, at: [4, 2] }] },
    kitchens: { why: 'riot: a Bolter and a Hound fight over the kitchen scraps', foes: [{ kind: B, at: [-2, 0] }, { kind: H, at: [3, 1] }] },
    gale: { why: 'riot: a Turnkey holds the wall against two Bolters', foes: [{ kind: T, at: [0, 0] }, { kind: B, at: [-5, 4] }, { kind: B, at: [5, 3] }] },
    bend: { why: 'riot: a Chain Gang against a Hound at the bend in the wall', foes: [{ kind: C, at: [-3, 0] }, { kind: H, at: [3, 2] }] },
    'wall-walk': { why: 'a Bolter drops from the lighthouse stair above', foes: [{ kind: B, at: [0, 0] }] },
    'light-foot': { why: 'a Turnkey and his Hound hold the lighthouse stair together', foes: [{ kind: T, at: [-2, 2] }, { kind: H, at: [3, 0] }] },
    landing: { why: 'riot: a Bolter and a Turnkey on the landing below the lamp', foes: [{ kind: B, at: [-3, 0] }, { kind: T, at: [3, 2] }] },
  };
})();
// Each kind's own foe (pass 380, js/data/hookrock-kinds.js), and its side in a riot. `standIn` is the built foe it stood
// in as before (pass 370; the road's Sentinel and Gargoyle, gone, swapped for kept foes in pass 385), kept for a kind whose
// foe is missing.
const HOOKROCK_KINDS = {
  chainGang: { name: 'Chain Gang', enemy: 'hrChainGang', standIn: 'doorBrute', side: 'prisoners' },   // wide and low, two men on one chain
  bolter: { name: 'Bolter', enemy: 'hrBolter', standIn: 'roofRat', side: 'prisoners' },              // crouched, long-armed, runs the bars
  turnkey: { name: 'Turnkey', enemy: 'hrTurnkey', standIn: 'harpooner', side: 'warders' },             // tall and gaunt, stovepipe and key
  hound: { name: 'Hound', enemy: 'hrHound', standIn: 'torchboy', side: 'warders' },                   // four legs, low and long, a muzzle cage
  trusty: { name: 'the Trusty', enemy: 'hrTrusty', standIn: 'firstMate', side: 'prisoners' },        // the miniboss
};

late.register({ get HOOKROCK_FOES() { return HOOKROCK_FOES; }, get HOOKROCK_KINDS() { return HOOKROCK_KINDS; } });
export { HOOKROCK_FOES, HOOKROCK_KINDS };
