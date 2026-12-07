# Brassdeep: plan and progress (Hale and Harrow's island)

PLAN S5, `docs/story/island-recipe.md`. This file is the island's plan (the idea, the road, the foes, the door) and its
build log, kept current by each pass on the island.

## The one big idea: two on a line

**Brassdeep's divers work in pairs, two helmets on one air line, and the line keeps them both breathing.** A blow on one
diver is pumped back out of him: his wound stays only if you strike his partner before the air comes back. Strike one,
then the other, then the first again, and every wound sticks; strike one alone and his wound fills back in while you
watch, the line between the two pulsing toward him. When one of a pair falls, his partner pulls on the dead man's half of
the suit and comes on harder.

So every fight on Brassdeep asks a question no other island asks: **which two belong together, and can I bring them
down together?**

How it changes play, not looks:
- **Weave, don't focus.** The combo, the zip and the counter run back and forth across a pair. Standing on one foe and
  hitting him wastes the blows; zipping between two partners is how anything dies here.
- **Bring them down together.** A pair worn down evenly falls in one stroke each; a pair burst one at a time leaves a
  survivor in the whole suit, faster and heavier. A takedown or a quick burst may still drop one before the air comes
  back, and that is a choice: the fight gets shorter and the last one gets worse.
- **Read the lines.** The hoses show who is whose. A heavy tied to a mover makes the weave a chase; a pair standing
  far apart (one on the pump barge, one on the deck) makes the player cross the fight between blows; a crane hand
  dropping loads from the gantry is somebody's partner, and has to be reached.

**Built around its boss.** Hale and Harrow are one villain in two bodies (STORY.md 13): one suit, split; their blows
set each other up; when one falls the other puts on the whole suit. The island is their rule made everybody's: by the
great bell the player has learned to work both sisters and to bring them down close together, or to face the whole
suit alone. The sisters are used as they are (models and moves, `js/data/bosses/castellans.js`, untouched).
**Call:** the great bell's deck is on the line too: Hale's wound pumps back unless Harrow is struck, and the other way
round. Override: `story-curve` putting the sisters past tier 5's band, or a fresh player stalled by it.

The other islands' ideas don't touch it:
- **Not the Wreck Throne** (nothing stays down: pick one, drop him, finish him): its opposite. There you focus one body;
  here focusing one undoes itself, and the answer is to spread your blows across two.
- **Not Stormhold** (a blow hands the storm's mark on): there a blow picks who carries a bomb; here a blow on one foe
  decides whether his partner's wounds stick. Nothing is carried, nothing falls from the sky.
- **Not Frostgate** (a rank on its caller's count; take down the caller): no one leads; the two of a pair are equals,
  and losing one makes the other stronger, not weaker.
- **Not Confetti Key** (the parade leaves), **Gust Strait** (the wind moves bodies), **Ember Isle and Aurel** (the ground
  punishes standing still), **Hushfall** (noise wakes foes), **Hook Rock** (foes fight each other), **Mosshorn** (one
  hunter learns you): none of them pairs foes, and none makes the order of your blows matter.

## What it does that no island before it did

- **A foe idea:** pairs as data. A zone member's `line` names its pair (two or more bodies on one line); the level's
  `airline` sets how long a wound waits for the partner's blow, how fast it pumps back, and what the survivor gains
  (`js/airline.js`, engine; `js/airline-view.js`, the hoses and the pumping).
- **A miniboss trick:** Old Ironlung, the salvage master with the great pump on his back: every hose in his fight runs to
  him. He cranks the pump (a blue blow: counter it) and every wound on his line comes back at once unless you stop him.
- **A place shape:** a town that floats. Rafts and pontoons lashed at their own angles over a drowned city whose roofs,
  belfry and dome break the water; the road hops raft to raft and over the drowned roofs themselves.
- **A way to fight from far:** the crane hands drop salvage on you from the gantries (a mark that follows you, then the
  load falls: step off), and each of them is somebody's partner.

## The place: a salvage town over a drowned city

- **Direction: out across the water.** From the boat landing the road hops outward over the drowned city toward the
  great crane on the horizon and the great diving bell under it, raft to roof to raft, turning as the rafts are lashed.
  Corvel goes across a harbour town, Mosshorn down a pit, Hook Rock up out of one, Hushfall out along a line of sea
  pillars, the Wreck Throne up a spiral, Stormhold round a bay: here the ground is low and floating, the sea on every
  side, the drowned city's tops the only high ground (the belfry, the dome, the crane gantry).
- **Ground:** wet raft planks lashed over oil drums, brass-plated pontoons, the green-tiled roofs and the stone gallery
  of the drowned city, the steel of the crane gantry. Many surfaces where other islands have one.
- **Light:** a white overcast noon over sea-green water, verdigris and brass. Bright and wet where Stormhold is night and
  the Wreck Throne sunset.
- **Size and outline:** a wide scatter of places at their own angles, every one surrounded by water and seen from the
  last; the great bell's deck a round brass deck, the widest arena yet (two sisters twice your height).
- **Fights start as a pair surfacing:** divers stand at their pumps and hoses, crane hands on the gantries above, and
  every fight shows its lines before the first blow.

## The foes: salvage divers in mismatched suits, the crane crew that drops things

Each fights its own way; how it moves is data (`moves`); every attack signals blue or red; all built on freeflow (zip,
counter, dodge, stun, combo, takedown). Every one of them is on a line.
- **Mudlark** (the crowd): a salvage diver in patched canvas and half a helmet, a boat hook. Weak alone; comes in pairs
  and in packs of pairs.
- **Bellhead** (a special, the heavy): the full riveted helmet and the lead boots, a rivet hammer. Slow, planted, never
  flinches; stamps the deck (red: jump or dodge) and swings the hammer (blue: counter). Usually on a line with a Tender.
- **Tender** (the mover): the line-tender, lithe, hose coiled over his shoulder and a hook knife. Darts side to side,
  works round to your flank, springs in from across the raft. His partner's wounds wait on him: catching him is the fight.
- **Craneman** (a special, from far): a crane hand on a gantry or a barge with a chain and a wrench. From far he drops
  the load where you stand (a mark follows you, holds, falls: step off); close, he swings the wrench (blue).
- **Old Ironlung** (the miniboss): the salvage master in a hard-hat suit, the great pump on his back, every hose in his
  fight run to it. He cranks the pump (blue: counter, or every wound on his line comes back), swings his anchor (red).
- **Hale and Harrow** (the boss): their current models and moves, on one line on the great bell's deck.

## The road (block-out)

Out across the water, a fight on most places, growing toward the bell: more fights and foes than Stormhold, the crowds
bigger as the bell nears, Old Ironlung at the crane barge in the middle, the sisters at the end. A lantern after
Ironlung and one right before the great bell. The way reads from the place: each fight's way on is the gangway to the
next raft, lit once the fight is won.

## The door

An earlier island's end sails here (STORY "The order": Brassdeep is tier 5, with Stormhold and Bellbrawl). Stormhold's
end (`sh-door`) sails home to Corvel today: it sails here instead, and Brassdeep's end sails home until a later island
takes it. If Bellbrawl lands first and takes Stormhold's door, its end sails here instead.

## Log

- **Pass 446, the plan** (this file). Ideas weighed: a floor that tips under weight (cut: the wind already moves bodies
  on Gust Strait), the crane dropping wrecks where you stand (cut: Stormhold's bolt and Ember Isle's roots already make
  the place fall on you; kept only as one foe's blow), divers who swap gear when one falls (kept as the survivor's
  rule). The pair on one air line: chosen, because it is the boss's own rule and it makes the order of your blows the
  fight. Call: a wound is pumped back, never a death undone (Wreck Throne owns rising). Override: a reader who clears a
  fight by focusing one foe at a time and never notices the line (the pump too slow to matter).
- **Pass 446, the build.** The air line in the engine (`js/airline.js`, run by the server's simulation too, so Boss
  Rush and the page hold it alike) and seen (`js/airline-view.js`: a red hose between partners, air pulses running to a
  wound pumping back, a ring at each wounded foe's feet draining to the moment it pumps). Every foe's `line` is data in
  `js/levels/brassdeep-foes.js`; the level's `airline` holds the clock, the pump and the survivor's suit; a hit with
  `pump: true` is Ironlung's crank. Five foes of their own in Blender (`tools/blender/bd_*.py` on `brassdeep_kit.py`):
  the mudlark in a brass bonnet, the bellhead in a full helmet with lit ports, the tender in a knit cap, the craneman in
  rust overalls, Old Ironlung the biggest with the pump on his back. The town's pieces (`bd_places.py`): air pumps,
  tin shacks, drowned belfries, derricks, diving bells on frames, the great bell under the boss's deck. Stormhold's
  door sails here.
  - Call: the great bell's deck wider than Stormhold's flensing deck, the widest duel before it (two sisters, each
    twice your height). The bell's model scales with it.
  - Call: the line's clock long enough to land a blow on the partner after a combo on the first, short enough that a
    whole combo on one foe alone gets pumped back (`brassdeep-airline`). Tuned against fresh-play below.
  - Call: the craneman's load is its own look (`bolt: { look: 'load' }`, `js/load-drop.js`): an amber mark and a load
    hanging over your head on its rope, then dropped, not Stormhold's lightning. Hung low enough to show in the frame
    above the player through the wind-up (higher, it hung out of the camera's view).
  - Review (pass 446): the last of a line could never be brought down (its wounds pumped back with no partner left to
    strike): its wounds now stick, the price being its suit. Ironlung's crank pumps only when the blow lands or is
    blocked (a counter or a dodge stops it). One hose a pair.
  - Call: fewer foes than first planned: the finale (Starspire, pass 447) holds the most foes of any island; Brassdeep
    stays above Stormhold and under it.
  - Reader (fight and walk frames against every island): not a reskin (closest Gust Strait: daylight, plank piers); the
    hoses read with two or three foes, not in a crowd, and the rule itself does not show. Answered: each line of a fight
    its own hose colour; a wounded body's partners wear a strike ring while the wound waits; the great bell ringed by
    derricks, belfries and a bell; the tender out of navy (Gust Strait's guards) into a wine-red knit.
  - Fresh-play (`tools/fresh-play.cjs --level=brassdeep`, laptop; frames and log in `docs/islands/brassdeep/play/`):
    shore to Hale's fall, nothing stuck, console clean. The first runs: the bot (it fights one foe at a time) ran fights
    past the limit and died again and again under the great bell. Calls: the clock longer and the pump slower; then the
    pump a share of the wound, not of the bar (a boss's wound came back as fast as a mudlark's whole bar). Override:
    if a person clears Brassdeep's fights one foe at a time without ever switching, the pump is too slow; if the sisters
    still cost far more tries than Stormhold's Agathe, slower again.
  - The climb (`ONLY=hale story-curve 12 --level=brassdeep`) fights the sisters in the arena, without the island's
    rule: about two tries there; fresh-play is the measure with the line on.
  - Camera walk (`tools/camera-walk.cjs --level=brassdeep`): every count at its bar, stuck 0. Glitch sweep
    (`tools/glitch-sweep.cjs --level=brassdeep`): nothing inside, fell, stuck or off; the player pressed into the
    bellhead's figure (wider than his body): his body widened to his figure.
  - Fresh-play with the pump a share of the wound: every fight won by play inside the limit but the causeway (the
    whole town at once, settled by script), the sisters brought down by play after ten falls. Calls: the causeway a
    pair smaller (still the biggest fight); the sisters' damage a step softer, toward tier 5's guide. Not re-run after
    these two calls.
  - Glitch sweep after the bellhead's body widened: foes inside each other down to a handful; still over the bar on
    the player pressed into a foe's figure while it reels from a parry (mudlarks, cranemen, tenders, the sisters), the
    same pattern Gust Strait's sweep showed: open, for a pass on the parried reel's spacing.
