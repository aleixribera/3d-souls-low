# Level 1 rebuild and combat rework (Aleix, 2026-12-04 night)

Aleix's direction from the night of 2026-12-04, his words in `.claude/feedback.md`, settled in a two-round grilling.
History: Corvel shipped from it (v7.307.0). Since 2026-12-05 freeflow (`docs/combat-freeflow.md`) replaces its
combat, its fight sizes, "no small fry", its checkpoints and heals and its tutorial; those lines are struck below.
What still holds: big open places, linear, foes with mechanics of their own, a spectacular level.

## The rule for every level

- Bigger, more spectacular, less tight. Way bigger playable zones that are never empty or boring: "not empty and
  boring though, I'm warning you". Open places joined by wide paths, with views and set pieces. The game is linear: no shortcuts or loops back (Aleix,
  2026-12-05: "it just confuses, this is now a linear game").
- ~~No small fry~~ (replaced by freeflow: special foes among a weaker crowd). Each type well made, with varied kits,
  so no foe repeats one attack over and over.
- Foes do more than hit: each type has its own mechanic the player must read and answer. A shield really blocks
  and punishes a careless string; others might grab, pin, guard an ally, call help, change stance or use the
  ground. Go wild on later islands (Aleix, 2026-12-05).
- ~~Fight sizes: 1 or 2 foes at once~~ (replaced by freeflow: crowds around a few specials; the loop sizes each fight).
- Later levels tend to grow, longer and with more foes, a trend, not a rule (VISION). Linear order is the default; choice only if that
  system is done really well (Aleix, 2026-12-05).

## Level 1 (Corvel, the Captain's island; boss Captain Brann)

- **Its shape** (a starting point, re-tuned for freeflow): two foe types across several fights, then one elite (a mini-boss), then the two types again in
  fewer fights with more foes in each, then the boss. Brann is fought on his ship's deck at sunset.
- **Spectacular:** a big view on landing (the burning town, his ship in the bay), fire and smoke over the town,
  a collapsing set piece mid-level.
- ~~**Checkpoints are automatic.** Reaching one fills your health and your heals.~~ (replaced: lanterns, no heals, VISION) Every foe before it stays dead.
  Foes after it come back when you die and return to it, until you reach a later checkpoint. There is always a
  checkpoint right before the boss.
- **Getting around:** the current sprint isn't intuitive for a new player. Replace it with something a newcomer
  gets at once, plus faster travel between reached checkpoints only if the map's size needs it.
- **Camera:** a shot from the player to the thing that matters at the start of a scene, where it makes sense,
  short and skippable. The shots back to the player stay as they are; Aleix loves them.

## The tutorial (Gull Rock)

~~One small, static arena on dummies~~: the tutorial is redone for freeflow on the built island (`docs/combat-freeflow.md`).

## Combat

- ~~Slower, with Elden Ring weight~~ (replaced by freeflow: fast chained strikes). Readable wind-ups stay.
- No stamina bar ("stamina feels wrong"). ~~Attacks still commit you enough that the player questions each one.~~ (replaced: the counter cancels any strike, Batman parity)
- Responsive: no slow locked recovery. ~~Inputs queue, so a desperate block or dodge after an attack always comes
  out at the earliest cancel point, at a cost.~~ (replaced: the counter is instant, `docs/combat-freeflow.md` "Batman parity")
- ~~A timed deflect that breaks posture stays~~ (the counter on blue replaces it). Repeated attacks are punished, and foes are never dumb.
- Bosses: heavy attack reworks. Movesets may be redesigned so bosses don't all fight alike.
- Design notes and progress: `docs/combat-freeflow.md "Kept from the Souls rework"`.
