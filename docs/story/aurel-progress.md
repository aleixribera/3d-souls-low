# Aurel: plan and progress (Hollis's island, the golden port)

PLAN S5, tier 3 (STORY.md section 7 and "The order"). Built by pass 433 from nothing, by `docs/story/island-recipe.md`.
This file is the plan (the one idea, the foes, the road), then the build's log and its fight-spot table.

## The one idea: what holds still turns to gold

Hollis gilds everything he owns, and in Aurel the gilt takes whatever stops moving. **Stand still and gold creeps up
you from the feet; full, you are gilded, locked in place a moment while they hit you. Hold a foe still (stun, counter,
the reel of a combo) and the gilt takes him instead: a gilded foe is a statue, and the next blow shatters him.**

So Aurel plays as **keep moving, pin them down**: the player never plants his feet (zip, dodge, keep the string
travelling) and fights to hold the dangerous ones still long enough for the gold to finish them. It is the opposite
of Hushfall (there moving loud was the danger, here standing is) and it is freeflow's own verbs (stun, counter, combo,
takedown) given a second payoff, not a new button.

- **Not Mosshorn's chase:** nothing hunts you across the island; the pressure is on your own feet, in every fight.
- **Not Hook Rock's riot:** foes never fight each other; the gold takes whoever holds still, and the player decides who.
- **Not Hushfall's silence:** fights start in the open, loud; what matters is stillness, not sound.
- **Frostgate (pass 431) and Gust Strait (pass 432)** were starting at the same time with no plan on main; if either
  lands an idea of stillness or freezing, theirs and this must part (this one is stillness as a trap you set on foes,
  gold you shatter, and the cure is water).

How a player reads it (no text needed): a ring of gold fills on the ground under any body standing still, and the body
yellows from the feet up; a gilded body is solid gold, still, and glints; a shattered one bursts in gold leaf. The
gilded citizens standing about the city in mid-step (statues of people who stopped) tell the rule before the first
fight.

**Water washes gilt off.** Aurel is a desert port with fountains: a fountain's basin clears your gilt as you wade
through it. Along the road the fountains are where you breathe; in Hollis's courtyard of fountains they are the boss
fight's map (his gold-leaf cuts hang over the dry stone; the basins are where the gold can't hold you).

**Built around its boss:** Hollis's cuts hang in the air as gold leaf and cut again (his `echo`, `js/gilt-echo.js`).
The island teaches it before you meet him (the Gilt Dancer's cuts hang the same way) and the gilt is his rule made
the ground's: in his court, stopping to wait out a hanging cut is how you get gilded.

## The foes (each fights its own way; signals blue to counter, red to dodge)

- **Hireling** (the crowd): a pirate in Hollis's pay, gold in his ears and a curved blade, met in crowds. Quick to
  beat; packs round you. Gilds fast once stunned: a stunned crowd is a row of statues to shatter.
- **Gilded Guard** (the special, tough): a palace guard in creaking gold plate who **moves only while you stand
  still**: while you keep moving he creaks forward slowly; stop and he rushes. No wall to chip: the stun or a counter
  holds him, and gold plate gilds at once; shatter him.
- **Gilt Dancer** (the mover): a court dancer with two gilded fans' blades, darting side to side and round you; her
  cuts hang in the air as gold leaf and cut again a beat later (Hollis's trick in small): step out of the line.
- **Coin Merchant** (at range): a fat merchant who throws handfuls of gold coin at where you stand: the coins gild
  whatever they land on. Leave the spot, then get to him: up close he is soft.
- **The Mint-Master** (the miniboss): a giant coiner with the mint's stamping die on a pole. His Stamp gilds everything
  in a wide ring, his own Hirelings too: bait it onto his crowd and shatter them, keep out of it yourself.
- **Hollis** keeps his model and moves (a Bosses pass may rework him); his courtyard has the fountains.

## The road (one way, inward from the sea)

From the golden quay inland through the city to the palace on its rise: the quay (landing), the customs gate, the spice
souk (narrow-ish winding streets, wide enough for the camera), the gilded square of statues, the Mint yard (miniboss;
checkpoint), the covered bazaar, the caravan court, the stair of the domes, the palace gate (checkpoint before the
boss), the courtyard of fountains (Hollis). Direction: in and up, away from the sea (Corvel across, Mosshorn down, Hook
Rock up a stack, Hushfall out to sea). Light: hard white noon, deep blue shadows, ochre sandstone, white plaster,
gold everything that holds still. More fights and foes than Hushfall (tier 3); counts picked by play.

## Door

An earlier island's end sails here, tier 3 after tier 2 (STORY "The order"). Hushfall's end now sails back to Corvel;
Frostgate and Gust Strait are tier 3 too and are built at the same time. The door goes on the last tier-3 island on
main before Aurel when this lands (Gust Strait, else Frostgate, else Hushfall), and Aurel's own end sails on to Corvel
until the next tier exists.

## How it is built

- The level `js/levels/aurel.js` (id `aurel`), its foes `js/levels/aurel-foes.js` (`AUREL_FOES`, keyed by spot id), the
  kinds `js/data/aurel-kinds.js`, their figures `tools/blender/au_*.py` packed in `js/baked/aurel-foes.js`.
- The gilt: level data `gilt` (`js/gilt.js`, drawn by `js/gilt-view.js`), checked in `js/validate.js`.
- Behind `#dev`: Practice, Play a level, "Aurel, as built". Every player reaches it through Hushfall's door (`hf-door`).
- The houses are baked: `node tools/aurel-houses.cjs` lays the city out (the code in `js/levels/aurel.js`, `layout`),
  drops every house the game's data check refuses and writes `js/levels/aurel-houses.js`; `tests/aurel-blockout.cjs`
  fails when it is stale. Why: laid out at load the level cost about Corvel's build in every simulation a test makes.
- The city draws as a desert town (`townLook.desert`, `H.flat`, `H.dome`, `H.minaret` in `js/town.js`): flat roofs
  behind parapets, domes on drums, pointed windows, wooden screens, minarets with a balcony and a gold finial.

## Fight spots

Up and inland, one road; floors from the quay (sea level) to the court (the top of the city). Who stands where:
`js/levels/aurel-foes.js`. Counts are play's to set; the trend is a crowd round a few specials that grows toward the palace.

| Spot | Floor | Who | Why there |
|---|---|---|---|
| quay | sea level | Hirelings | loading the Governor's gold |
| customs | sea level | Coin Merchant, Hirelings | coin from the booth, the first `gild` |
| souk | sea level | Gilt Dancer, Hirelings | the first mover |
| square | first rise | Gilded Guard, Hirelings | the first watcher: keep moving |
| mint | first rise | the Mint-Master, Hirelings | the miniboss: bait his Stamp onto his crew; lantern on the way out |
| bazaar | second rise | two Merchants, Hirelings | coin from two sides |
| alley | second rise | two Dancers | a narrow street fight |
| caravan | second rise | Guard, Dancer, Hirelings | the first fountain (water washes gilt off) |
| landing | stair landing | two Guards | stand still and both come |
| terrace | top terrace | Guard, Dancer, Merchant, Hirelings | every idea at once |
| gate | top terrace | Guard, Hirelings | lantern on the way into the court |
| court | the top | Hollis | four fountains |

Calls (picked by testing, never targets):
- Call: streets run a little into each place; where a place's curved rim met a street's side at a graze, its wall stood
  inside the street (the data check), so those streets run further in (`street(..., { in })`).
- Call: the alley is narrower than the other streets: the data check refused its wall at the caravan, and a narrow way
  suits a fight in a street.
- Call: no "medina" filler of houses facing no street (the data check wants every house to face a floor); the houses
  fronting the streets and places run deep instead.
- Call: the raised floors stand on one rock plateau per height, the hull of that height's floors (the sea's shader sees
  only a few shores).

## Log

- **Pass 433, the plan.**
- **Pass 433, built from nothing to playable.** Block-out (12 places, one road up from the quay to the court, 150 baked
  flat-roofed houses with domes and minarets, `tools/aurel-houses.cjs`), the gilt (`js/gilt.js`, online too: frames carry
  it), five foes in Blender (`tools/blender/au_*.py`, packed `js/baked/aurel-foes.js`), Hushfall's door sails here.
  Checked: island-door all ok (`docs/islands/aurel/door`); fresh-play shore to Hollis's fall, 0 deaths, stuck 0,
  console clean, but Hollis settled by script past 150 s (the bot wins slowly: tuning after freeflow); gilt frames
  (`docs/islands/aurel/frames`); a fresh reader: not a reskin (PASS), the idea changes play (PASS, only just: the live
  fight frames show no gilt); its weakest frame was the bare court, since dressed with palms and gold.
  Glitch sweep: z-fight 49 pairs down to 19 (houses' feet, roofs and fronts a hair off the floors', walls' and each
  other's planes); left: one alley wall against a house at the caravan and the town's timber door frames (shared code).
  Camera walk: one jump a hair over the bar at the mint's mouth to the bazaar street, against the wall (open).
  Open: the online shatter and burst events are not sent to clients (the gilt itself is); Ember Isle's plan (pass 437,
  "the ground answers stillness") overlaps this idea: one of the two should change its answer to standing still.
