# The Wreck Throne: plan and progress (Aldric's island)

PLAN S5, `docs/story/island-recipe.md`. This file is the island's plan (the hook, the road, the foes, the door) and its
build log, kept current by each pass on the island. The sheet's short form: `docs/islands/wreckthrone/sheet.md`.

## The one big idea: nothing stays down

**Aldric's star leaks down his stack of wrecks, and his old crew cannot die of it.** A crewman beaten to nothing falls
to the deck mending, the star's light knitting him, and stands up again with part of his bar back unless you finish
him while he lies there: one blow on a fallen body ends him for good. Every fight becomes a choice the other islands
never ask: press the ones still standing, or break off to finish the fallen before they rise. Higher up the stack,
nearer the throne, they mend faster, and the Ship's Surgeon walks the deck raising the fallen himself.

It is the boss's own rule made the island's (Aldric: every wound you open closes unless you keep at him), so the climb
teaches his fight: by the throne deck the player has learned that what is not finished comes back.

How it changes play, not looks:
- **Triage in every crowd.** Spreading blows across a crowd loses: three half-beaten deckhands rise as three. The
  player picks one, drops him, finishes him, then the next. A fallen body is a target with a clock on it.
- **The combo pays twice.** A finishing blow on a fallen body counts as a landed blow, so finishing keeps the combo
  alive and feeds the takedown; the takedown and the stun's opening are the fast ways to keep a fight from refilling.
- **Who to reach first.** The Surgeon (miniboss) heads for whoever is down; the player must cut him off or finish the
  body first. The Elder's walking frame stands between you and the fallen he guards.

Not Mosshorn (a chase: you run from one hunter between fights), not Hook Rock (a riot: foes fight each other for you),
not Hushfall (a silence: how you arrive decides who wakes). Here the fight itself never ends on its own: you end it.
**Call:** the rise is the island's rule in every fight, not one fight's trick, and every foe but the miniboss and the
boss mends. Override: a reader who clears the island without ever finishing a fallen foe on purpose (then the rise is
too slow or too weak to matter).

## The place: a palace of stacked shipwrecks

- **Direction: in and up, round and round.** A ship graveyard on a shallow sandbar, hulls lying on their sides in the
  surf in every direction. The road lands on the outer wrecks at the waterline and spirals inward and upward round
  the stack, wreck to wreck, each deck higher than the last and turned its own way, until the throne deck at the top.
  The other islands go across (Corvel), down (Mosshorn), up out of a pit (Hook Rock) and out to sea in a line
  (Hushfall); this one winds round one tower and you see the throne from every deck.
- **Ground: decks.** Every place is a ship's deck: hulls for halls, a gunwale for a rail, masts for towers, gangplanks
  and fallen masts between them. Decks lie at their own angles; the stack above casts the road below in shade.
- **Light: a low red-gold sunset through sea haze**, the star's gold glow at the top, the wrecks dark and wet below. Warm
  where Hushfall is pale dawn and Mosshorn green dark.
- **Size and outline:** a ring of places round one tall stack rather than a long line. The throne deck is the
  widest place on the island, decks lashed together round the throne: Aldric is big and charges.
- **Fights start as boarding:** the crew comes over the rail at you (pounces and swings from the deck above), never
  waiting at prayer or rioting.

## The foes: his old crew, as old as he is and still boarding

Each fights its own way; how it moves is data (`moves`); every attack signals blue or red; all built on freeflow
(zip, counter, dodge, stun, combo, takedown). All but the Surgeon and Aldric mend.
- **Deckhand** (the crowd type, many): stooped old boarders with a cutlass and a pistol butt. Weak alone; their threat
  is coming back. Walk in as a pack.
- **Topman** (the mover): a wiry old rigger who never stays put: darts side to side, works round to your back, and
  springs down at you from across the deck. Fast, light, hard to pin; finish him the moment he drops.
- **Elder** (the special, the funny one): the oldest of the crew on his walking frame. Slow and planted; the frame is
  his guard: blows from the front are turned, the stun or a blow from behind gets through. He shoves with the frame and
  brings it down in a slam. Stands over the fallen.
- **The Ship's Surgeon** (the miniboss, mid-island): a tall old sawbones with a bone saw and a lantern. He does not
  mend himself; he raises others. While any crewman is down he goes to the body, kneels and raises it at once unless
  struck off it. Beat him by finishing the fallen before he reaches them, or by keeping him busy.
- **Aldric** (the boss): his current model and moves (pass 294), the mending in his own bar. The climb taught it.

## The road (block-out)

A spiral of decks up the stack, a fight on most, growing toward the throne: more fights and foes than Hushfall, the
crowds bigger as you climb, the Surgeon at the middle, Aldric on top. One lantern at the middle (after the Surgeon) and
one right before the throne. The way reads from the place: each fight's way on is the gangplank up to the next deck,
lit once the fight is won.

## The door

An earlier island's end sails here (STORY "The order": tier 4 follows tier 3). Frostgate (pass 431, tier 3) had just
taken Hushfall's door, so Frostgate's own end (`fg-door`) now sails here; the Wreck Throne's end (`wt-to-corvel`, at
the back of the throne deck) sails home to Corvel until a later island takes it. Gust Strait and Aurel, built
alongside, slot in before it on the road when they land (move `fg-door` on, point theirs here).

## Log

- **Pass 436:** the plan (this file), then the island built to playable in the same pass:
  - The rule in the engine: `Enemy.fallMending` / `riseNow` (js/enemy.js), a zone member's `rise`; `raise` in
    js/foe-moves.js (the Surgeon); the clock on the floor, js/mend-view.js; online frames carry `mending`.
  - The place: ten wrecks spiral up the stack to the throne deck (js/levels/wreckthrone.js), gangplanks drawn as
    rope bridges, wrecks drawn by js/sea-dress.js's new `wreck` hulls (broken masts, rag sails, list and pitch).
  - The foes: Deckhand, Topman, Elder, Surgeon (tools/blender/wt_*.py, js/baked/wreckthrone-foes.js,
    js/data/wreckthrone-kinds.js), placed in js/levels/wreckthrone-foes.js, growing toward the throne.
  - **Call:** crew mend slower low on the stack and quicker near the throne, and a mended crewman stands with about
    half his bar (more near the top). Picked by the simulation test and the climb; override: a reader who never
    finishes a fallen foe on purpose (the rise too slow or too weak to matter), or fresh-play stuck re-fighting one deck.
  - **Call:** Aldric's might picked by story-curve's climb: as first written the bot won nearly every time in a long
    fight; now a step past Frostgate's guide, shorter and deadlier. The lower decks' crew hit harder so the early
    fights cost a fair share of what Aldric does; the surf deck stays light on purpose (it teaches the rule).
    Override: fresh-play or a player's falls.
  - Checked: tests/wreckthrone-blockout.cjs (the rule in the simulation, the road, the door),
    tests/wreckthrone-foe-figures.cjs; tools/island-walk.cjs shore to boss (docs/islands/wreckthrone/blockout/).
  - A fresh reader with every earlier island's frames: NOT A RESKIN, CHANGES PLAY "but only just at the camera". Its
    biggest giveaway: the decks read as one plank corridor reused (player at a gangplank head, long deck, mast, foes in
    a row). Its fix for the rule, done: a mending body made loud from across the deck (a gold glow rising off it,
    brighter as it nears standing, and a gold thread from the Surgeon to the body he raises).
  - Open for the places pass: each deck its own place (a galley's stoves, a hold's open hatch and cargo, a chapel's
    pews, a gundeck's cannon), decks pitched and broken so no two read alike; the fights' bot settles the crowded decks
    slowly because it never finishes the fallen (fine tuning after the freeflow core).
- **Pass 459, the places (pass 2 of them).** A reader saw the decks as one plank corridor reused. Each wreck now carries
  the things of what she was, a Blender kit (`tools/blender/wt_places.py`, `js/baked/wreckthrone-places.js`) placed by
  `harbour.pieces`: the galley's stove and mess tables, the hold's open hatch and cargo, the sickbay's cots, the gun
  deck's guns, the chapel's altar (a gilt figurehead saint) and pews, the stern castle's lit cabin and wheel, the mast
  yard's capstan and fallen spars, lanterns up the crown, Aldric's throne (a stern gallery and two mermaid figureheads,
  his star on top) beside the throne deck's mast, and old hull ribs in the surf. Each deck's wishes fit themselves
  along her sides, clear of the landings, the lanterns, the crew and the way (a wish that cannot fit stays out); what
  stands collides through her room's unseen pillars (`tests/wreckthrone-places.cjs`: every deck furnished, no two
  alike, all clear of the way). A first reader still saw one corridor (the same planks, props far off), so each deck is
  painted her own (a pale bleached wreck in the surf, a dark hold, a red gun deck, a violet chapel: `ship.deckTint`), a
  rust canvas awning stands over the galley's tables, the cots and the pews, a derrick over the hold's hatch, and a pair
  of lanterns flanks each gangplank's landing, a step aboard. The stern castle's cabin moved to her bow end, facing aft:
  at the stern the camera sat inside it.


- Pass 459, verification round (branch haiku/pass-459): `tests/wreckthrone-places.cjs` ok (70 placed, 10 decks furnished,
  none alike); `wreckthrone-blockout` passes; fresh-play ok (rank A). Frames: `.scratch/p459/f4/wr-*.jpg`.
