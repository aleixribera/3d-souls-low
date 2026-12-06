# Bellbrawl: plan and progress (the Ringer's island, the fighting island)

STORY.md 12: a tournament island of moored junks and lantern streets, a ring on every deck; the Ringer, the champion
chained inside the ring for ringing its bell without leave. Tier 5 (STORY "The order"). Built by pass 444 from nothing
(PLAN S5, `docs/story/island-recipe.md`). This file is the island's plan, then its build log and fight-spot table.

## The one big idea: the ropes throw you back

**Every fight on Bellbrawl is in a ring, and the ropes throw back anything that hits them hard.** A foe you send
flying with a heavy blow, a counter or a combo's finisher sails into the ropes, and the ropes sling him straight back
across the ring, faster than he went in, as a body that bowls over whoever stands in his way, his own side too. The
same ropes catch you: dodge into them and they fling you back across the ring, and your next blow off the ropes
throws whoever it lands on. A foe's big blow can throw you into them as well, and you come back off them wherever
they send you.

So every fight is a game of angles no other island plays. The player stops asking "who do I hit next?" and starts
asking **"where do I send him?"**: a crowd bunched by one rope is a row of pins, a foe between you and the far rope is
a shot that comes back through his friends, and the corner you are pushed into is either a trap or a springboard.

How it changes play, not looks:
- **Aim, don't just hit.** Freeflow's heavy, counter and finisher get a direction that matters: where the thrown foe
  lands, and what he hits on the way back. A thrown body knocks down every foe it bowls through.
- **The ropes are a way to move.** A dodge into the ropes comes off them fast in the other direction, so the edge of
  the ring is never a dead end: it is where you turn a crowd's rush into your own.
- **Every ring's shape is its own puzzle.** A square ring banks straight, a round one curls, a triangle throws hard
  into its point, two lashed junks make a long ring with a seam. The places differ in how they play, not only in
  how they look.

**Built around its boss.** The Ringer fights inside a circle she believes she cannot leave; at half she steps over the
ropes for the first time. The island is her ring made into a whole town: every fight is bounded, and the bounds fight
back. Her own fight keeps the rule: in the champion's ring the ropes throw you (and every foe ever thrown) back at
her. She is used as she is: her model and her moves are not touched.

**Not Mosshorn** (a chase: one hunter learns you), **not Hook Rock** (a riot: foes fight each other on their own),
**not Hushfall** (a silence: noise wakes foes), **not Frostgate** (the drill: ranks on a caller's count), **not the
Wreck Throne** (nothing stays down: finish the fallen), **not Aurel** (what holds still turns to gold), **not Ember
Isle** (the ground burns where you stand still), **not Confetti Key** (the parade passes: stop who you can), **not
Stormhold** (a mark one body carries and a blow hands on). **Not Gust Strait** either, the nearest: there the wind
moves every body and an open edge takes a foe away for good; here nothing is ever lost over an edge, nothing moves
on its own, and every flight is one the player (or a foe's big blow) started and aimed. The ropes return bodies; the
wind removes them.

## What it does that no island before it did

- **A way to move:** off the ropes. A dodge into a rope comes back off it, faster, the other way.
- **A foe idea:** thrown bodies as weapons: a foe thrown into the ropes bowls over the crowd on his way back.
- **A place shape:** a raft of moored junks lashed hull to hull, crossed deck to deck in a zig-zag, each deck a ring
  of its own shape, the lantern street on the quay first. Direction: **across a raft and in to its heart** (Corvel
  across a town, Mosshorn down, Hook Rock up out of a pit, Hushfall out to sea in a line, Frostgate in to a square,
  the Wreck Throne up a spiral, Stormhold round a bay and out).
- **Light:** a clear night lit by paper lanterns, strings of them over every deck, each ring under its own hanging
  cluster so the rings are bright stages and the water between them dark. Warm red and gold under a deep teal sky;
  Stormhold is the cold blue storm, the Wreck Throne the low sunset.
- **How fights start:** as bouts. The challengers wait their turn at the ropes and climb in when you step into the ring.
- **A miniboss trick:** the Cannonball uses the ropes against you: he runs to the ropes, leans back into them and
  comes off them as a human cannonball across the ring. Get out of his line, or put his own side in it.

## The foes: the tournament's fighters

Each fights its own way; how it moves is data (`moves`); every attack signals blue (counter) or red (dodge); all are
built on freeflow (zip, counter, dodge, stun, combo, takedown).
- **Challenger** (the crowd): tournament scrappers with taped fists and topknots, waiting their turn at the ropes.
  Quick jabs and a wild haymaker; they pack round you. Light enough to throw with any big blow.
- **Kicker** (the mover): a lithe boxer who never stands square: darts side to side, round to your flank, and
  springs in with a flying kick from across the ring.
- **Heavyweight** (the special): a huge belted wrestler. Too heavy to throw until he is stunned; he grabs and hurls
  you into the ropes himself. Counter his slap, dodge his throw, stun him, then send him.
- **The Cannonball** (the miniboss): a round giant in a barrel-belt who fights with the ropes.
- **The Ringer** (the boss): her current model and moves; the ropes of the champion's ring are the island's.

## The road (block-out)

Land at the outer jetty, fight in the weigh-in ring there, walk the lantern street along the quay, then cross the
raft of junks deck to deck to the champion's junk in its middle. A ring on every deck, each its own shape and its own
place (a tea barge, a gambling junk, two junks lashed into one long ring, a drum boat with a triangle ring at her
bow, the Cannonball's round raft, a market raft, the challengers' junk). The fights grow toward the champion's ring:
more fights and foes than the island before, the crowds bigger near the end, the Cannonball mid-raft. A lantern after
the Cannonball and one right before the champion's ring. The way on is the lit gangplank to the next deck.

## The door

An earlier island's end sails here (STORY "The order": Bellbrawl is tier 5). Stormhold's end was taken by Brassdeep
(pass 446), whose end sailed on to Starspire, the finale; pass 444 chained Bellbrawl between them: Brassdeep's end
(`bd-door`) sails here, and Bellbrawl's (`bb-door`, at the champion's junk's bow) sails on to Starspire.

## The fights (pass 444 block-out)

| Ring | Place | Shape | Who |
|---|---|---|---|
| weighin | the weigh-in raft at the jetty | square | challengers: the ropes taught |
| street | the lantern street on the quay, stalls along it | long six-sided | challengers |
| tea | the tea barge, its pavilion beside | eight-sided | kickers and challengers |
| kitchen | the cook boat, stoves on pontoons | five-sided | a kicker, challengers |
| dice | the gambling junk (her whole deck, her mast a post in the ring) | hull | a heavyweight, punters |
| twins | two junks lashed into one long ring (pass 466: 7 m shorter at the west end) | notched | heavyweight, kicker, crowd |
| barrel | the Cannonball's round raft | twelve-sided | the Cannonball and his seconds |
| drum | the drum boat's bow, the great drum beside | triangle | kickers, a heavyweight, crowd |
| market | the market raft between stalls (pass 466: bar and leg narrowed) | L | two heavyweights, a kicker, crowd |
| bridge | the lantern bridge, poles along it (pass 466: 18 m wide, not 24) | long six-sided | kickers and a crowd |
| line | the challengers' junk | hull | every kind, the biggest crowd |
| champ | the champion's junk, the bell gantry over her ring | square on a deck | the Ringer |

The crowd is more than Brassdeep's before it and under Starspire's, the finale (tests/bellbrawl-blockout.cjs).

## Log

- **Pass 444:** the plan (this file); then the island to playable in one pass: the block-out (eleven rings, the
  champion's junk), the rule (js/ring-ropes.js, its view js/ring-ropes-view.js, tests/bellbrawl-ropes.cjs), four
  Blender fighters (tools/blender/bb_*.py, tests/bellbrawl-foe-figures.cjs), the town's pieces (tools/blender/bb_places.py),
  junks in js/sea-dress.js, the door chain. Island walk shore to boss clean (docs/islands/bellbrawl/blockout/).
- **Pass 444, playable:** fresh-play shore to the Ringer's fall clean (rank B, one death, nothing stuck;
  docs/islands/bellbrawl/fresh/); camera walk clean; glitch sweep walk clean, z-fight within its bar. The fresh reader:
  not a reskin. Its first read said the throw could not be seen (red ropes on red decks, the foe "simply appeared" by
  the far rope), so the ropes went white-red-white, bow wide with a ring of dust, and a thrown body trails dust; its
  second read said the flight still looked like a walk, so a thrown foe's drawn body now leaves the floor and lies back
  along its flight (docs/islands/bellbrawl/throw/).
- **Open:** the line fight (the biggest crowd) settled by script in fresh-play past the bot's patience: a real player
  should be checked there for length once the freeflow core's tuning lands. The far junks' decks read greenish in one
  early frame; the sky and hemisphere colours were changed, not yet confirmed from that angle. Bellbrawl's music is
  the Music pass's.

- **Pass 466 (rings tightened):** the three oversized rings cut to fit their crowds: twins (811 m² to ~650), market (867 to ~660)
  and the bridge (850 to ~600), every foe spawn still at least 1.6 m inside its ring (the same margins as before; BELLBRAWL_FOES untouched).
  Walks, planks, the town's pieces and the blockout invariants unchanged; the boss ring and the rest untouched.
