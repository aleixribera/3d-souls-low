# Island 2: Mosshorn, the sinkhole that learns you

**The hook:** the Antlered Hunger learns every move you escape, and on Mosshorn the whole level feeds it: its crews
learn your escapes on the way down, and the beast meets you already knowing your habits. A player who keeps switching
between rolling, deflecting and jumping meets a hunger that doesn't know them yet.

## The one big idea: a chase (critique 367, applied in pass 369)

**The Hunger hunts you all the way down, and learns how you get away.** Between the fights it shows, charges, and you
run or hide; each escape it sees is one it knows at the bottom, so the boss fight ends a chase instead of starting cold.
It changes play, not looks: the walks between fights are where you are hunted (they are never empty), and how you
escape (roll, jump, side-step, hide) is what you face in the nave. Four legs in the block-out (`MOSSHORN_PLAN.CHASE`
in `js/levels/mosshorn.js`):
1. **Glimpse** (from the rim): it crosses the crash site far below, dragging a red coat. Seen, not fought.
2. **Caps charge** (after Cap bridges): it drops onto the far cap shelf and charges back along it; run up the stair
   or get under the roots.
3. **Slide run** (after the Wreck): the wreck falls; it comes down after you; run the Root Stair to the hollow, where
   it takes a crewman instead of you.
4. **Fen stalk** (after the Spore Fen's first fight): the lights go out one by one as it wades round the temple and
   into it. You follow it in.

**Call:** Main's chase taken as the island's idea, with the learning kept as what the chase feeds. Override: if a
reader of the block-out's frames can't say what the walks are for, the chase is too thin and wants a fifth leg.

## Counts and order (critique 367)

**19 foes in 12 fights** (Corvel, island 1: 15 in 9). Mosshorn is island 2 in the linear order, so Hook Rock and
Hushfall must each top 19 and each other in turn (Hook Rock 21; Hushfall needs 22 or more if it comes last).
**Call:** foe kinds fall out of the places, not a number: three kinds (Crew, Barrelback, Capman) because the hole has
three things in it: the lost crew hunting like the beast, the crabs of the fen mud, the caps that are the light. The
chase adds no kind; it is the boss itself. Override: a place in the block-out that calls for a foe none of the three is.

**The player has no shield** (VISION, Aleix 2026-12-05): the style board still draws him with one, as does the
game's model until pass 363 lands; redraw the board from the game then.

![Style board: a fight on a glow-cap at the game camera, the Hunger watching from the dark; palette; silhouettes](style-board.jpg)

Boss as the game draws it now (pass 288's model, rendered in pass 367): `boss/fight-antlered.jpg`,
`boss/windup-antlered.jpg`, `boss/model-lab.png`. The board's stand-in and palette follow that render, not pass 322's
memory of it: a rust-brown hide (not dark brown), near-black quills over the withers, a bare cream skull with **yellow**
eyes and a small red maw, the chest carried high on long legs, cream antlers streaked with **lime** moss, a red and a
blue hat speared on the tines. Its amber is gone from the palette; its yellow eyes and lime moss are the warm and the
loud notes against the night.

## What this island does first

- **A level that feeds its boss:** every escape the Crew catch is stored, and the Hunger starts its fight with those
  follow-ups already learned (its antlers come in lit, one glow-cap per habit).
- **Down, at night:** the first island you descend, 60 m into a sinkhole, lit only by glowing caps.
- **The light is a resource the foes eat:** the Yearling eats lanterns to heal; in the Spore Fen the caps go dark one
  by one ahead of you.
- **Ground that bounces:** big caps sag and bounce under heavy blows; a heavy on a cap pops everyone on it into the air
  (you too), so it opens or ruins a fight.
- **A set piece you ride:** the miniboss's wreck drops 20 m with you on it.
- **A foe that never takes a step** (the Capman) and **a foe that only moves sideways** (the Barrelback).
- **What it teaches:** escape well, and vary it (STORY tier 2).

**Not Corvel:** Corvel crosses a town at sunset, foes in the open announcing themselves. Mosshorn goes down at night
and its fights are ambushes: the Crew drop from roots, the Barrelback bursts out of mud, a Capman is a mushroom until it
turns. **Not Hook Rock:** Hook Rock climbs in daylight among busy riots; here you are alone and hunted. **Not
Hushfall:** Hushfall is open sea and fog; Mosshorn is enclosed, a hole with walls on every side.

**Call:** STORY's draft island kept: a level that teaches its boss your habits is the strongest idea in the
drafts. Override: a reader who can't tell, at the boss, that the level fed it.

## Look and music

- **Palette and light:** blue-black night, sinkhole teal, moss. Glow-caps in cyan and spore pink are the light. The
  Hunger's rust hide, yellow eyes and lime moss, and the lost crew's red coats, are the only warm notes. Cool moonlight
  on the rim, spores drifting, mist thickening toward the bottom, rain only in the Spore Fen.
- **Music:** slow hand drums, hollow wooden knocks, a low breathing drone, a kalimba picking out the glow-caps. The music
  drops to silence whenever the Hunger passes near. Boss track: the drums come back twice as fast under a bowed,
  groaning bass and something like a stag's bellow.

## Level shape

![Route and side view](map.jpg)

About 26,000 m² (Corvel: 21,060), **12 fights, 19 foes** (Corvel: 9 and 15). One road down, every point lower than the
one before, spiralling round the hole's walls on root ledges and cap bridges, then across the fen floor to the temple.

| # | Place | Foes | How it starts |
|---|---|---|---|
| 1 | Rim landing | Crew | drops from a root as you look down the hole; **the Hunger crosses a root far below** |
| 2 | Hat Hill | Crew + Capman | the Capman is one cap among many until it turns |
| 3 | Cap bridges | Barrelback | scuttles round you on a bouncing cap |
| 4 | Cap bridges, lower | 2 Crew | they drop together, one each side |
| 5 | The Hanging Wreck | **the Yearling** (miniboss) | on a ship's tilted deck lodged in a dead tree |
| | **Checkpoint 1** | | the crash site: the branch snaps and **the wreck drops 20 m** with you on it |
| 6 | Root Stair | Barrelback | rolls down the stair in its cask, then unrolls |
| 7 | Root hollow | Crew + Barrelback | **the Hunger drags a crewman off the path** ahead |
| 8 | Glow grotto | Capman | alone in a room of caps: find which one |
| 9 | Spore Fen | Crew | knee-deep water, rain |
| 10 | Spore Fen, centre | Crew, Capman, Barrelback | the one fight of 3; **the lights go out** one by one |
| 11 | Fen pools | 2 Barrelbacks | burst from the mud |
| 12 | Temple steps | 2 Crew | |
| | **Checkpoint 2** | | the temple door, right before the boss |
| | The flooded nave | **the Antlered Hunger** | |

Fight sizes: six of 1, five of 2, one of 3. **Call:** two checkpoints, not pass 322's three (recipe step 6).
Override: is the walk from the crash site to the temple over 2 minutes? Then the block-out shortens it.

**Block-out (pass 369):** built as `js/levels/mosshorn.js`; plan, frames and walk in `blockout/`, spot table in
`docs/story/mosshorn-progress.md`. It runs about 14,000 m² walkable, not the 26,000 planned: a hole's shelves 20-24 m
wide wind 666 m from rim to nave, and Aleix's "the walks are too long" wins over area. **Call:** smaller and denser
than Corvel by area, bigger by fights and foes. Override: frames where a fight feels cramped on a shelf.

## Foes (all taken from the Hunger)

**The Antlered Crew** (holds its ground): stranded pirates now hunting like the beast. Stag skull mask, antler crown
with glowing tips, faded red coat, a boathook in each hand held low like antlers. 2.3 m to the crown, hunched.
- *Learns You:* escape one of its moves and a tip of its crown flares lime and stays lit, and a lime print of your
  escape glows on the ground where you went. Next time it uses that move, its skull turns to that print first and a
  follow-up comes aimed there (rolled left, it cuts left). Deflects are never learned. Answer: change how you escape, or
  deflect. What it learns is what the Hunger knows.
- Tine Sweep: both hooks low at knee height. 0.9 s crouch. Jump it or roll through.
- Fling: hooks you under the arms and throws you over its shoulder. 0.6 s, both hooks pulled back. Roll only.
- Snap: both hooks close on you like jaws. 0.5 s. Deflect.

**The Barrelback** (the mover; it never comes straight at you): a hermit crab the size of a cart living in a rum cask,
pink glowing barnacles on top, one huge coral claw and one small one, spindly legs. 2.6 m.
- *Sidelong:* it only moves sideways, fast (6 m/s), circling you with its great claw toward you, then stops dead and
  snaps from the side. Its small-claw side is safe: turn with it to stay there and it has to stop and turn round
  (1.2 s, its opening). On a slope it pulls into its cask and rolls down at you; jump the cask.
- Great Snap: the great claw from the side. 0.55 s, claw opens wide. Deflect it twice and it flips onto its back,
  open for a Finishing Blow.
- Claw Clamp: grabs and shakes you. 1.2 s, claw raised high. Roll only.
- Burrow: sinks into fen mud and bursts up under you. 1.0 s, a ring of bubbles. Leave the ring.

**The Capman** (holds its ground; it never takes a step): a glow-cap 2.8 m tall with a slit face on its stem, two
root arms, roots spread round its foot, cyan spots on a cap 3 m wide.
- *Rooted:* it can't move, so it fights at its reach: roots burst out of the ground anywhere within 8 m (a glowing
  crack 0.9 s before). Close in and its cap is the danger. Blows on its cap bounce off; hit its stem. When it dies
  its light goes out.
- Root Burst: a root bursts under you. 0.9 s crack. Side-step.
- Cap Slam: lifts its cap and slams it down, a ring round its foot. 1.1 s, the cap lifts and glows. Roll out.
- Spore Puff: a cone of spores that blurs your view for 2 s. 1.0 s, the cap swells. Side-step.

**Miniboss: the Yearling.** The Hunger's fattened calf, 2.8 m, a moss mane, pink glow-caps on young antlers, no skull
yet. Fought on the wreck's tilted deck.
- *Lights Out:* it eats the deck's lanterns and glowing mushrooms (1.5 s head down, the opening). Each heals it 10% and
  darkens the deck. Smash the lanterns first, or hit its head while it eats. It learns one of your escapes per fight,
  like its parent.
- Snuffle and Snap (0.9 s sniff, then a bite), Tine Sweep (1.0 s), Ravening (three bites 0.55 s apart).

## Boss: the Antlered Hunger, in the flooded nave

**Arena:** the drowned temple's nave, 52 x 26 m, long and narrow, knee-deep water, broken pillars down both sides that
glow, the roof open to the hole far above. The largest of tier 2's arenas (Hook Rock's yard 36 x 28 m, Hushfall's court 24 x 20 m), long enough for its 10 m
lunge and wade.
The Hunger at 5 m to the tines stands over three times the player.

**Call:** only its look and its learning carry over; the moves below replace its old ones in the Story and in Boss
Rush. Override: should Boss Rush keep today's Hunger?

**Phase 1, The Graze**
- Snuffle and Snap: head low, sniffing (1.0 s, puffs of spores), then a 4 m bite. Deflect.
- Tine Scythe: antlers laid flat on the water and swept 200° (1.1 s, the water ripples ahead). Jump it.
- Fling: hooks you on its antlers and throws you behind it (0.9 s, head down and held). Roll only.
- Cough of Hats: three heaves, three cones of hats, buckles and bones (1.2 s, neck convulses). Deflect each.
- Three Steps Tall: up on its hind legs, a forehoof slammed down each step (0.7 s apart).

**Phase 2, The Dark Meal** (at half it eats the pillar lights; the nave goes black but for its yellow eyes and the
glow-caps of what it has learned)
- Eyes Out: the antler lights sway one way while the body steps the other; its eyes go out 0.6 s before it bites.
- Wade Under: sinks until only its antlers show, gliding like dead branches, then bursts up under you after a 1.0 s
  ring of bubbles.
- The Mouthful: from 10 m, a lunging bite that holds and shakes you (1.3 s crouch, the water goes still). Roll only.
- Ravening: five bites walking forward, 0.55 s apart; a deflected fifth breaks its posture.

Learned forms: every escape gets its follow-up, starting from the habits the level fed it. The fight opens on a short
shot up its antlers: one cap lit for each habit the Crew caught, each showing its lime print (a roll, a jump, a
side-step), so the player sees what the level taught it before it uses it. On the Finishing Blow its
antler lights go out and the hats fall into the water.

## Build first

1. The sinkhole block-out, walkable top to bottom, the 12 spots and 2 checkpoints.
2. The Crew and its Learns You store (shared with the boss). The Barrelback's sideways circling as behaviour data
   (`strafe`), the Capman as a foe with no walk (`rooted`).
3. The Yearling and the wreck drop. The bouncing caps.
4. The Hunger's new moveset, phase 1, then the Dark Meal. Then night light and glow-caps; the music pass is its own.
