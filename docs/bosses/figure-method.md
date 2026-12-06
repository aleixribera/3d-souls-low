# Boss figures that read as finished (pass 442)

Every new boss figure failed its blind figure judge the same way: Ostrey's coat and arms "faceted slabs" (pass 435),
the King's Blade "a boxy chest, column limbs, stump feet, a flat disc shield" (pass 434). The cause was the method, not
the bosses: `toon.py`'s Body is a stack of plain masses by design (cones for limbs, an elliptic loft for the torso, a
chain and an egg for a boot), and `toon_rig.surface` decimated each piece and lit the result by its own triangles. This
page is the shared way out. A boss pass reads it before it builds a figure.

## The kit: `tools/blender/figure_kit.py`

On the same `toon.Body` (the rig's rest pose, so every key pose, `softJoints` and the bake still fit `js/rig.js`):

- **Anatomy, not primitives.** `torso()` (pass 452) is a loft of shaped sections (`section_loft`: each height a
  superellipse with its own front and back depth), not a stack of ellipsoids: a pelvis wide at the hip bones with the
  seat behind, a waist narrower and shallower than both, a ribcage widening to a chest whose front squares into a
  plane, a back flat between the blades, the top falling to the neck; pecs with a shelf under them, shoulder blades,
  lats and traps on it, and `belly` for a paunch low in front (a round section at every height is what the judges
  called a barrel). `arm()` is a core that tapers from shoulder to wrist with a deltoid cap, biceps, triceps, a narrow elbow
  and the forearm's swell below it. `leg()` has quads sweeping out, the inner teardrop over the knee, hamstrings, a calf
  high on the back of the shin and a thin ankle. Each takes `pad`: a garment is the body grown by its pad, so a coat
  keeps the chest, the waist and the slope of the shoulders under it.
- **Hands that hold.** `grip_hand()`: the back of the hand along the forearm, four fingers curled round the handle (one
  chain each), a thumb over them, an optional gauntlet cuff. Same return as `Body.fist` (`B.grip`), so weapons and
  shields hang off it unchanged.
- **Boots with a foot.** `boot()`: the shaft is the shin grown by a pad (it follows the calf), the foot a heel, a high
  instep, a wide ball and a narrowing toe on a sole with a heel block, and a folded cuff.
- **Cloth with weight.** `drape()` hangs folds from a hang line (a belt, the shoulders) that deepen and widen to the
  hem, unevenly spaced (`fold_phase`), each a rounded ridge and a tight valley; `hem()` cuts the bottom along the same
  folds (and optional rips), so the silhouette ends in cloth, not a ruler; `limb_folds()` creases a sleeve or a
  trouser leg along its length and bunches it at the bent joint; `fur()` is one roll broken into hanging locks, not a
  string of balls; `shell()` gives a cape or lame its thickness.
- **Shading from the sculpt.** `surface()` meshes a field, keeps its smooth high-resolution surface as the piece's normal
  source and decimates the game mesh to its budget; `FigureRig` (in place of `toon_rig.Rig`) transfers each slot's
  source normals onto its baked mesh. The game's cel bands and fold ink then follow the sculpted form, not the
  decimated triangles: no "faceted slabs" at any triangle count. The glTF export carries the custom normals and
  `pack-baked.cjs` keeps them.

## The budget

A boss has 14,000 triangles (`tests/<boss>-mesh.cjs`). Spend them where the form is: the coat, the torso, the boots and
hands. Trim, rime and plume tubes are capped hard: a decimated tube gains no shape at the camera. Cut the whole with a
loop that repeats until it is inside (the decimator falls short of its ratio on small pieces).

## The loop

1. Change the shared anatomy on the bare body first: `blender -b --factory-startup -P tools/blender/figure_render.py --
   figure_mannequin <out.png> [yaw]` (front three-quarter at 25, side at 90).
2. The boss in Blender's cel look, fast (under a minute): `figure_render.py -- <stem> <out.png> [yaw] [height] [hide]`
   (`hide`: slots left out, e.g. `boots,trousers` to find what pokes through a skirt); `STATURE=legs=..,head=..,neck=..`
   gives it the model's js `stature`, so the still has the game's proportions. Its bands come from the surface
   normal (shadow, mid, lit) and an ink hull; the hull can show as black specks in deep fold valleys that the game's
   screen-space ink never draws.
3. The game's own frame, the one the judge sees (the camera steps back for a stature's longer legs): `STYLE=cel VIEW=figure TILE=900x1200 node tools/anim-strip.cjs
   boss:<attackId> <out.jpg> 1 1 1 900 1200` (his stance as an attack begins, the whole body from the front
   three-quarter).
4. The blind judge: `node tools/figure-sheet.cjs <frame> <reference>` (a shipped game's finished figure, full body), three
   fresh judges, most decide. Fix the one giveaway they name and shoot again.

## Body first, then each item alone (pass 461)

From "Stop Asking AI for Whole Characters" (Can It Code?, YouTube, 2026), about dressing an AI-made RPG hero in
swappable clothes. What it says:

- A character asked for whole is a statue: one shell, no body under the clothes, nothing comes off. Ask for a body
  with a skeleton first, then for every item alone.
- Each item is drawn on that body from the front, the side and the back (so its place and size are right), then once
  more alone, and made into a model alone.
- Code then fits it: puts it where the drawing has it, bends it to the body so nothing floats and nothing goes
  inside, and gives each point the bones of the skin under it, so it moves with the body.
- Then the tricks studios use (Destiny's body split into parts, Unreal's Mutable, Cyberpunk's jeans into boots): skin
  under clothes is never drawn; layers have an order and an outer one pushes the one under it in, but only while it
  is on (their trousers stayed pushed in with the boots off: legs like two sticks); anything that hangs is cloth the
  legs push aside, or it is "a stiff board" the knee goes through; the arms held a little out, so the hands don't sink
  into the gear at the hips.

What applies to a Blender-script pipeline of cel-shaded bosses:

- **The doll is judged alone, before anything is worn.** Every garment here is the body grown by a pad, so the body's
  faults come through every coat: a column torso makes a column coat, tube limbs make tube sleeves. `FIGURE_BODY=1`
  in front of `figure_render.py -- <stem>` builds the boss's own Body bare (`figure_kit.doll`) and stops.
- **Each item on the body from three sides.** `YAWS=25,90,180` renders the front, the side and the back in one run;
  `hide` takes slots off to see what lies under them. An item that floats off the body or sinks into it shows from
  the side long before a judge's front frame does.
- **Fit to the body, never a free shape.** A coat, a sleeve, a boot shaft built from the body's own fields follows it;
  the pieces that read as boards are the ones lofted on their own (a skirt, a mantle). Derive those from the body too.
- **No hidden skin, layers in order.** Nothing is built under a garment, so its triangles go to what shows; an inner
  layer is cut back where an outer one covers it, never thinned where it shows.
- **Hanging cloth follows the legs.** In motion the model's `skirt` and `flaps` (js/bodykit.js) already give a skirt
  the thighs' weights; the still needs the same: the cloth falls round the posed legs, not as one plank.

## What made the difference (pass 452)

Every kit boss failed on the body, and the cause was as much the figure's build and the game's drawing as its sculpt:
- **Proportions first.** The shared skeleton has short legs (hips at 0.9 m on a figure over 2 m); a boss with no
  `stature` stands on them, and wide shoulders, a ruff and puffs on top read as a doll or a nutcracker whatever the
  anatomy. Give every boss a `stature` (longer legs, a head that holds its own, a little neck) and narrower shoulders
  (`proportions.shoulderX` and the script's `SX`, `sw`, `chest` together), and check them in the fast still with
  `STATURE=`.
- **A torso of shaped sections** (`section_loft`), not ellipsoids: a waist that pinches in depth as well as width, a
  chest whose front is a plane. Seen at the game camera this cured "barrel torso" on both bosses.
- **Layers over shading.** On Normal the game inks only where depth jumps (`styles.js` cel `sceneDepth`), and a coat lit
  from the front falls into one band: its sculpted chest and folds don't show. What shows is where one layer lies over
  another (a plastron, lapels, a sash and its knot, a cuff, a skirt's lip), so build a garment as layers with edges
  that stand proud, and make folds deep enough to break the depth.
- **Nothing boxy on the shoulders.** Gored puffs, big epaulette boards and a coat's shoulder ball read as "slab
  shoulders" in grey: a fitted sleeve over the arm's own muscles and a small roll at the seam do the same job.
- **A face of its own.** A mask over the lower face reads as "a flat featureless slab"; a half or domino mask over the
  brow and eyes, with the man's own nose, mouth and jaw under it, reads as a face. On a white mask the sculpt washes
  out at dusk: painted dark lines (brows, a moustache, a mouth) are what read. The face keeps its triangles when the
  budget trims the rest.
- **A stance, not a rest pose.** The judge's frame is his stance: a `posture` with the weight on one leg, the hips and
  shoulders turned against each other and the head turned to the camera side.

## What the judges caught (keep adding)

- 434 King's Blade: boxy chest, column limbs, stump feet, a flat disc shield.
- 435 Ostrey: the coat and arms as faceted slabs.
- 442 King's Blade, round by round on the kit (each fix moved the judges' giveaway somewhere else, which is the sign it
  worked):
  - a flat cuirass on the coat read as "a slab torso" whatever its shading: a coat front (lapels, frogging, buttons, a
    gorget) on the shaped torso does the same job and reads as cloth over a body;
  - mitten fists and tube arms: `grip_hand` and `arm` cured them;
  - a dark coat drawn as "one dark shell": at the game's dusk light a near-black cloth loses its bands, so give it
    folds deep enough to cast fold ink (`drape`, `limb_folds`) and a tint a step lighter than the colour you mean;
  - fur and shoulder pieces "faceted lumps": fine noise on `fur` turns into facets once decimated (`grain=0`), and a
    small piece needs triangles in proportion to how much silhouette it carries, not to its size;
  - a face: a mask's texture mottling read as "blotchy", a pale rim and a heavy smoothing pass as "a featureless
    slab". A face needs a few strong planes (brow, nose, jaw) and one dark mouth line that survive the cel bands.

- 448 Oswin (built on the kit from the start): the face passed unremarked once a half mask left his own jaw, an open
  mouth and a moustache below it (a full mask, and a mane the mask's colour, hid it); a dark-textured coat at dusk
  still read as one black mass until it went to a plain texture a step lighter. What stayed, round after round:
  "a stiff, doll-like body, a blocky torso, tube arms", in a stance where both arms hang straight. Bulk under 1 (the
  game's width multiplier) and a short tunic helped; the next lever is the stance itself (an asymmetric rest pose).
