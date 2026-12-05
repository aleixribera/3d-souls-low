# The Bell Warden

The second boss through the system (`system.md`; PLAN item 5's real check). Data: `js/data/bosses/bell-warden.js`; model:
`tools/blender/bellwarden.py`. Status: pass 123, the design page and the cel look (dark bronze, the bell the one bright
metal, the tell on the bell's lip, soft joints, a smear on his swings), all by data. Pass 124: the moveset audit (below),
a second cold string, and in-between keys on seven attacks. Pass 125: the `edges-1` judge (rounds 7 and 8), one fix
(his weight sinks after the blow lands). Pass 132: every follow-through carries the body on past the strike (`tools/body-check.cjs`, none flagged). Pass 239: his bell comes down on the stones and rests there (`weaponFloor`; `node tools/weapon-probe.cjs bellWarden` measures it: the Upswing's scoop had sunk it about 1.9 m). Awaiting Aleix.

## Pass 381: the third build, pass 2

The fight camera keeps him whole (`frameTop: 1.55`, docs/camera.md "A tall boss kept whole"). From the judges of 376 and
381: the arms rebuilt as a strongman's (deltoid cap, biceps, triceps, a forearm flare), the capes gone so his bare green
shoulders are his widest shape, the mala coral beads strung down the robe's V over his bare chest, the bell 1.85x (was
1.38x) and higher so its gold ring rings his head and shoulders, the frame two straight posts and a straight beam, the
striker's head plain (no torn tail) and matte cream, the bell matte gold, no rim streaks on the robe. 12,600 triangles.
Judges (`bell-look-381`, three fresh at the game camera, two rounds): 5/5/5 and 5/5/5. Open: the bell's mouth reads brown,
not black; the frame tilts with his lean in Boss Rush; the striker's head still reads warm yellow in the dusk light.
Rush, `ONLY=bellWarden rush-curve bosses 24`: 21/24, win 40 s (unchanged). Frames: `bell-381/`.

## Pass 376: the third build (PLAN S4b)

Passes 290-332 tweaked one figure to 5/10 and 18,832 triangles. Rebuilt in `tools/blender/bellwarden.py` from Hushfall's
sheet (`docs/islands/hushfall/`) in big blocks, each its own value: a bone-white skull mask (brow shelf, black nose
hole, hollow cheeks, square teeth) with cold eyes lit in front of black sockets, set in the black mouth of the great
bell ringed in gold, crowned with nine iron nails; a stiff red mantle with a collar behind his head and faceted
gold-edged capes over the shoulders; bare blue-green verdigris arms with gold bands and big fists; a rust-red robe to
the floor (the legs are robe now, no dark trousers), gold rope at the V neck, a coral bead mala, a heavy gold belt with
its knot and tails, gold hems; the bell and its timber frame lowered so the bell's mouth rings his head at the fight
camera; the striker banded gold and black, its log cream bronze. 12,540 triangles (`tests/bellwarden-mesh.cjs`).
The moves were already Hushfall's own since pass 320 (a monk's moves and the bell's tolls: re-skinned there), so they
keep their names, timings, hitboxes and effects. Weapon probe: every held hand within 0.08 m but the Echo's raised
bar (0.2, its `grip: false` pose); floor sinks 0.08 m at most; the Answering Toll's striker hidden 41% (it is reached up
behind his head against his own bell, by design). Rush, `ONLY=bellWarden rush-curve bosses 24`: 21/24, win 40 s
(pass 320: 22/24, 39 s; the fight is unchanged). Judges (`bell-look-376`, three fresh, game camera): round 1 on the
first build 4/4/4, SCORE 0/3, READ 0/3, SHAPES 0/3 (a doll-like tan mask, the bell cut off at the top of the fight
camera, a red apron over dark trousers, balloon shoulders, muddy values). Fixed in the pass (the robe to the floor over the
legs, a stiff gold-edged mantle, a bigger bone-white skull with lit eyes, the bell lowered, brighter values): re-check 1
4/15 gaps fixed (robe, values), 5/10; re-check 2 3/10, its verdict on the Rush frames, where at fight range the camera
crops his head and bell behind the boss bar. Cut at the best shipped; the open gaps are in BACKLOG.md.
Frames: `bell-376/final.jpg` (Practice, wind-ups), `bell-376/rush-*.jpg` (Boss Rush), `bell-376/turnaround.jpg` (beside
the sheet's drawing).

## Pass 320: the second rework (look and moveset)

Pass 290's monk judged 4/10 against Elden Ring ("small, reads as a little man"). **The look:** a big bronze death-mask
of a skull (1.42x), seven iron nails driven into his crown, the stapled lips torn open on long fangs, two cold lights
for eyes; the great bell turned MOUTH FORWARD behind his head, so its black throat rings his face like a halo; the
saffron gone to rust and soot, blackened verdigris skin, soot-black wraps; a long narrow column robe to the ankles;
drawn 2.5x. Blind judge, old against new at the game camera: new 5/10, old 3/10 (twice); the gap left is the shared
skeleton's short legs (BACKLOG). Sheet: `bell-warden-final.jpg` (desktop left, phone width right, the old look in the
corner).

**The moves** (cut: Bronze Sweep, the Hammerfall, the Ward Push, Rampart Charge, Backhand and Hammer, Sweep and Return,
the Upswing, Three Tolls, the Bronze Fall: sweeps, chops, a bull charge and a scoop every boss has). A monk's moves:

| Attack | Tell | Answer | Punishes |
| --- | --- | --- | --- |
| The Striking Log | striker drawn back level at his right, swung out and back (held 0.2-1.1 s) | parry the ram (4.6 m long, narrow) | standing off in line |
| The Hushing Palm | left palm raised flat before his face, the striker hung low behind | parry; it throws you far | hugging his front |
| The Bow | hands in prayer, the striker upright; he bows lower and lower (held, creeping), rears, falls | roll | greed in front |
| The Kneeling Sweep | down on one knee, the striker laid low at his right | jump it, or roll (a floor hit) | rolling at his side |
| The Silent Glide | upright in prayer, he glides at you without a step | parry the fall | backing off |
| The Answering Toll | the striker reached up against his own bell | roll, or be out of reach | too many blows |
| The Waking (woken opener) | the striker swung out wide, his head turned to it | roll | standing close |
| The Echo (woken) | the striker raised over his head, his face turned up; driven into the stones | jump the ring out, then the echo coming back IN | running out of the first ring |
| The Hundred and Eight (woken) | the log's draw, twice, uneven; then the bow | parry, parry, roll | mashing |
| The Bow from Above (woken) | crouched deep in prayer; a leap | roll | distance |
| The Answering Peal (woken) | the answer, twice | roll twice | too many blows |

Strings: the Log into the Palm (near), the Palm into the Bow (near), the Hundred and Eight. Timing varies on purpose:
the Log's swing (0.2-1.1 s), the Palm's (0.15-0.6 s), the Bow's creeping hold, the Hundred and Eight's second draw.
The Echo is the only ring in the game that closes in. The resonance rule (strike two or three times, then step away)
stays. Boss Rush, `ONLY=bellWarden rush-curve bosses 24`: 22/24, win 39 s (before: 22/24, 41 s).

## Pass 290: the Hushfall bronze monk (the boss rework)

Aleix, 2026-12-04: "make them scary like the old elden ring bosses", "I like the new ideas and styles". The world card's
monk (STORY.md 4: a bronze monk, 3.8 m, the bell in a frame on his back) built with the old bronze warden's craft
(`tools/blender/bellwarden.py`, one rigid piece per bone, so every key pose, grip and hitbox holds). A temple statue cast
in verdigris bronze that walks: a small bald head sunk in a hump of shoulders, hollow sockets with cold lights, lips
stapled shut (his vow), a crack down his face; a saffron kasaya over his left shoulder, the right arm bare and roped, a
mala of dark beads; the great bell in a timber frame on his back above his head, wrapped silent and hung with prayer
strips; a temple striker (a log on a roped haft, its face capped in bright bronze: his reach and his tell). Hunched, the
head thrust forward. Woken, the wraps fall (`muffle`) and the cracks in his face, bell and striker light (`toll`).
The Answering Toll's tell is now the striker reached up behind his head against his own bell. The moves, timings and Rush
numbers are unchanged. Final sheet: `docs/bosses/bell-warden-final.jpg`; a fight: `docs/bosses/bell-warden-final.mp4`.

## Idea

The tower's bellkeeper, chained into bronze cast like the Bell of Waking he keeps, set by the king on the Seven's
watchtower so the Bell is never rung (STORY.md, part one). He rings when struck. **Fighting him is about patience:**
every blow you land fills his bronze with a hum, and when it is full he gives it back as one toll all round him. Two or
three blows, then step away. Greed is what he punishes; the tower's open edge is what his push threatens.

## Silhouette

A squat bronze colossus (1.9x): a bell for a helm with a barred gaol window, bells for pauldrons and skirt, a bell maul
whose head is a real cast bell on a long haft. From 20 m the stacked bells and the maul's flared mouth read as nothing
else in the game. Cel style: dark weathered bronze, near black-green with worn gold trim bands; the maul's bell the one
bright bronze on him (where his reach ends); the pale green hum at his breast the one light until he wakes.

## Moveset audit (pass 124): restyle, not rework

Against the system's bars (`system.md` section 0), with Aleix's word that some bosses need a rework, not a restyle:
- **8 to 12 attacks of his own: meets.** 11 moves made for him in pass 68 (his own `warden*` key poses, no move sources,
  nothing renamed from another boss), plus two variants (the charge sooner, the answer twice).
- **3 or 4 combos: met only now.** Backhand and Hammer, Three Tolls and the Peal, but the Peal is one toll twice and the
  silent phase had a single string. Pass 124 adds **Sweep and Return** (both phases), so three real strings.
- **One or two signature moments a phase: meets.** The Answering Toll; the Waking.
- **A real phase two: meets.** New moves (the Waking, the Bronze Fall, Three Tolls, the Peal) and a new rule (his bronze
  fills at 4 blows, not 6, and answers twice).

So he keeps his moves; the work is the look, the animation and the judge.

## Moveset (13 attacks; 4 strings)

| Attack | Tell (his own pose) | Answer | Punishes |
| --- | --- | --- | --- |
| Bronze Sweep | maul hauled back low on his right, the bell trailing at his heel | parry | standing at his side |
| The Hammerfall | raised straight up, up on his toes, held | roll | greed after a combo |
| The Ward Push | haft crosswise before his chest, shoulder down | parry | standing near the edge |
| Rampart Charge | head down like a bull, the bell levelled under his arm | parry | backing off |
| Backhand and Hammer | maul high over his LEFT shoulder | parry the backhand; roll the hammer | rolling early |
| Sweep and Return | the sweep's haul, then the maul lifted over his left shoulder | parry, parry | rolling away after the sweep |
| The Upswing | bell let down on the floor ahead, crouched over it | parry | standing in front |
| The Answering Toll | maul hugged upright, head bowed, shaking | roll, or be out of reach | too many blows |
| Rampart Charge (punish) | the charge, sooner | don't drink in his sight | healing |
| The Waking (woken opener) | maul swung out wide on his right, his head turned to it | roll, or be out of reach | standing close at the change |
| The Bronze Fall (woken) | crouched, the bell swung behind him | roll | keeping your distance |
| Three Tolls (woken) | over his right shoulder, then his left, then straight up | parry, parry, roll | mashing |
| The Answering Peal (woken) | the answer's hug | roll twice | too many blows |

Strings, every one broken by a counter (PLAN item 3): **Backhand and Hammer** (the backhand decides where the hammer
falls); **Sweep and Return** (the sweep carries him round, and the backhand comes straight back); **Three Tolls**, right, left, then the held fall; **the Answering Peal**, two tolls. Unparryable: the Answering Toll, the Waking and the Peal (3 of 12; the
Hammerfall, the Bronze Fall and the strings' last blows are roll only).

## Signature moments

- **Silent: the Answering Toll.** The hum at his breast swells blow by blow and rings higher; when it is full he hugs
  the maul, bows and shakes, and every bell on him rings at once. Players learn to count their blows.
- **Woken: the Waking.** At half his strength he swings the maul into his own bell-helm: the chains fall from the bell,
  its old crack lights, and the toll breaks out of him.

## Phase two

The bell is unchained and the rule tightens: his bronze fills sooner (`resonance.max` 6 to 4) and his answer rings
twice. He leaps (the Bronze Fall), strikes three tolls in a row, and comes closer (approach 0.75, kite 0.05).

## Effects

On impact (each mouth-first blow's `toll` ring and dust), the answer and the Waking (the toll's ring, the phase's
`revealBurst`). Pass 123, from his first strips in cel: the heavy wind-ups tinted his whole body orange and lit the
whole haft; now the tell sits on the bell (`edgeTell` on the `bell` slot) and his body keeps its colour. His swings
leave a thin arc at the bell with a smear (`BOSS_FX` `trail`).

## Animation

Pass 124: in-between keys (`via`) on the Sweep, the Hammerfall, Backhand and Hammer, Sweep and Return, the Upswing, the
Bronze Fall and Three Tolls: his hips and chest lead and the bell trails, then whips through; on impact his weight sinks
on. Every heave overhead goes through the pose library's `haftOverheadRaise` with a last arch (the load); the held
hammers creep through their holds (`hold.creep`). The Bronze Fall now holds its coil on the ground (the tell) and swings
the bell overhead in the air, knees tucked, instead of flipping it up from behind as it lands.

Pass 125, from judge round 7 ("when the blow lands nothing reacts"): every mouth-first blow (the Hammerfall, the
Backhand and Hammer's fall, the Bronze Fall, Three Tolls' last) ends in `landed`: his hips drop and his knees give
after the bell hits, the arms raised a little so the bell stays on the floor. Round 8 read it within its noise
(motion 4-5 both rounds) and named the same gap as the Captain's round 6, the body's coil and overshoot: the judge
repeats itself, so he goes to Aleix (`system.md` section 6).
