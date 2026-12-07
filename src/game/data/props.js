// Moved from js/data/props.js by tools/migrate/to-modules.mjs.
import { turnedBox } from '../helpers.js';
import { late } from '../late.js';
// Props: solid things standing in a room level's open spaces (a level's `props: [{ kind, x, z, yaw, y }]`, js/terrain.js).
// Each kind is a list of collision boxes in its own space, x across and z forward (toward its front) from its centre,
// y up from the floor it stands on: `x` and `z` place a box's centre (default 0), `w` x `d` x `h` is its size, `y` its
// bottom (default 0). Bodies walk round props, and props stop bolts, sight and the camera wherever they are tall enough
// to meet the line: a well (lower than the eyes) hides nobody, a stall's back panel does. A prop turns by `yaw` in
// quarter turns, its boxes square to the level, or (pass 241, "A more organic world") at any angle, its boxes turned with
// it (js/helpers.js turnedBox). Its look is in js/town.js (PROP_LOOKS), under the same name. `noClimb` (pass 454): a
// run into it never vaults it (Player.climbProbe), for a prop whose drawing stands over what its boxes hold (an awning).
const PROP_KINDS = {
  fountain: { boxes: [{ w: 4.4, d: 4.4, h: 0.85 }, { w: 0.9, d: 0.9, h: 2.8 }] },   // a basin round a column
  gildedFountain: { boxes: [{ w: 4.4, d: 4.4, h: 0.85 }, { w: 0.9, d: 0.9, h: 2.8 }] },   // Aurel's: the same, its trim gilt (pass 167)
  // (pass 268) and its little roof on two posts (js/town.js), high over a body's head: the camera sat inside it at the
  // Story's first frame (tools/glitch-sweep.cjs)
  well: { boxes: [{ w: 1.9, d: 1.9, h: 0.95 }, { y: 1.95, w: 1.9, d: 1.5, h: 0.7 }] },
  cart: { boxes: [{ w: 2.8, d: 1.5, h: 1.3 }] },
  stall: { boxes: [{ z: 0.35, w: 3.0, d: 0.8, h: 1.05 }, { z: -0.62, w: 3.0, d: 0.26, h: 2.5 }] },   // counter in front, panel behind
  brokenStall: { boxes: [{ w: 3.0, d: 1.6, h: 0.75 }] },   // a stall smashed flat: a low heap
  crates: { boxes: [{ w: 1.7, d: 1.7, h: 1.9 }] },
  heap: { boxes: [{ w: 3.6, d: 1.4, h: 1.3 }] },   // the townsfolk's failed barricade: an overturned cart, beams and barrels
  // (pass 347) Corvel's beach (tools/blender/beach_wreck.py): a fishing ketch wrecked on the shore, heeled on her port side (her
  // hull; the yard and sail on the sand are low enough to step over), and a longboat drawn up on the sand.
  wreck: { boxes: [{ x: -0.85, w: 3.0, d: 9.0, h: 2.2 }] },   // she leans to -x (heeled 30 degrees)
  beachedBoat: { boxes: [{ w: 1.7, d: 4.8, h: 1.0 }] },
  // (pass 172) The castles' set pieces: a gibbet (its footing and post, and the cage hanging off its arm at x +1.35) and
  // a weapon rack with its spears.
  gibbet: { boxes: [{ w: 1.1, d: 1.1, h: 0.42 }, { w: 0.3, d: 0.3, h: 4.35 }, { x: 1.35, y: 1.4, w: 0.8, d: 0.8, h: 1.8 }] },
  rack: { boxes: [{ w: 2.9, d: 1.3, h: 2.2 }] },
  palm: { boxes: [{ w: 0.6, d: 0.6, h: 5 }] },   // (pass 233) Gull Rock's: its trunk (js/props-world.js draws it, leaning)
  // (pass 270, Corvel's judges: "fights on bare floor") a harbour town's working things. A prop may carry `color` (an
  // index into its look's colours) where it has one.
  awningStall: { boxes: [{ z: 0.25, w: 3.0, d: 1.0, h: 1.0 }], noClimb: true },   // a market stall: its counter of goods under a striped awning on posts
  nets: { boxes: [{ w: 3.4, d: 0.7, h: 2.4 }] },                     // fishing nets hung to dry between two posts, a heap of net at their foot
  loot: { boxes: [{ w: 2.6, d: 1.6, h: 0.95 }] },                    // the town's silver and plate: open chests, sacks, candlesticks
  barrels: { boxes: [{ w: 1.9, d: 1.5, h: 1.6 }] },                  // a stack of barrels
  crane: { boxes: [{ w: 1.8, d: 1.8, h: 1.0 }, { w: 0.7, d: 0.7, h: 6.4 }] },   // a dock crane: its footing and post (the jib overhead, out along +z)
  boulders: { boxes: [{ w: 2.4, d: 2.0, h: 1.2 }] },                 // broken rock on an outcrop's top
  cannon: { boxes: [{ w: 1.3, d: 3.1, h: 1.25, z: 0.2 }, { x: 0.95, z: -0.6, w: 0.5, d: 0.6, h: 0.3 }] },                  // (pass 310b) a fort's gun on its carriage, muzzle out along +z
};
// A prop's collision boxes in the level: { x0, x1, z0, z1, y0, y1 }, standing on floor height y.
function propBoxes(P, y) {
  const yaw = P.yaw || 0, quarter = Math.abs(yaw / (Math.PI / 2) - Math.round(yaw / (Math.PI / 2))) < 1e-6;
  if (!quarter) {
    const c = Math.cos(yaw), s = Math.sin(yaw);
    return PROP_KINDS[P.kind].boxes.map(b => {
      const lx = b.x || 0, lz = b.z || 0, y0 = y + (b.y || 0);
      return turnedBox(P.x + lx * c + lz * s, P.z - lx * s + lz * c, -yaw, b.w / 2, b.d / 2, y0, y0 + b.h);
    });
  }
  const q = Math.round((P.yaw || 0) / (Math.PI / 2)), c = Math.round(Math.cos(q * Math.PI / 2)), s = Math.round(Math.sin(q * Math.PI / 2));
  return PROP_KINDS[P.kind].boxes.map(b => {
    const lx = b.x || 0, lz = b.z || 0, cx = P.x + lx * c + lz * s, cz = P.z - lx * s + lz * c;   // Three.js rotation.y by yaw
    const hw = (c ? b.w : b.d) / 2, hd = (c ? b.d : b.w) / 2, y0 = y + (b.y || 0);
    return { x0: cx - hw, x1: cx + hw, z0: cz - hd, z1: cz + hd, y0, y1: y0 + b.h };
  });
}

late.register({ get PROP_KINDS() { return PROP_KINDS; }, get propBoxes() { return propBoxes; }, set propBoxes(v) { propBoxes = v; } });
export { PROP_KINDS, propBoxes };
