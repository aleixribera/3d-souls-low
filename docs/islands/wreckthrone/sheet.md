# Island: the Wreck Throne, where nothing stays down

**The big idea: nothing stays down.** Aldric's star leaks down his stack of wrecks and his old crew cannot die of it.
A crewman beaten to nothing falls mending, a gold clock closing on the deck round him, and stands with part of his bar
back unless you strike him where he lies: one blow on the fallen ends him for good. Nearer the throne they mend faster,
and the Ship's Surgeon walks to the fallen and raises them himself. Every fight is triage: press the ones standing or
finish the ones down. It is Aldric's own rule (every wound closes unless you keep at him) made the island's.

Plan and log: `docs/story/wreckthrone-progress.md`. Level: `js/levels/wreckthrone.js`, foes `js/levels/wreckthrone-foes.js`,
kinds `js/data/wreckthrone-kinds.js`, the rule `Enemy.fallMending` (js/enemy.js) and `raise` (js/foe-moves.js), the
clock `js/mend-view.js`. Held by `tests/wreckthrone-blockout.cjs` and `tests/wreckthrone-foe-figures.cjs`.

## What it does first

- **Triage in every crowd.** Spread blows and three half-beaten deckhands rise as three; drop one and finish him.
- **The combo pays twice.** A blow on the fallen lands and counts; the stun and the takedown keep a fight from refilling.
- **Who to reach first.** The Surgeon heads for whoever is down; strike him off the body or finish it before he kneels.
- **In and up, round one tower.** The road lands on the surf wrecks and spirals inward and upward round the stack, deck
  to deck by gangplank, each deck higher and turned its own way, the throne in sight from every one.

**Not Mosshorn** (a chase), **not Hook Rock** (a riot), **not Hushfall** (a silence: how you arrive decides who wakes).
Here the fight never ends on its own: you end it.

## The place

A ship graveyard on a sandbar at a red-gold sunset. Hulls lie in the surf all round; ten wrecks climb the stack, their
decks the ground (rails for walls, broken masts for towers), and on top the throne deck, decks lashed together round
Aldric's seat, the widest floor on the island. One lantern after the Surgeon, one right before the throne.

## The foes

- **Deckhand** (crowd): an old boarder with a notched cutlass and a peg leg; comes as a pack, weak alone, his threat is
  coming back.
- **Topman** (mover): a wiry old rigger with a boat hook; darts side to side, works round your back, springs at you.
- **Elder** (special): the oldest of the crew, bent double over a walking frame made of a ship's rail; the frame is his
  guard (the stun or a blow from behind gets through); shoves and slams with it.
- **The Ship's Surgeon** (miniboss, the sickbay deck): tall, a bone saw and a brass lantern; raises the fallen.
- **Aldric** (boss): his current model and moves (pass 294).

## Look and music

- Sunset through sea haze, wet dark hulls, the star's gold in seams and stitches on the crew, gold for the mending.
- Music: made by its own music pass (`.claude/iterate.md` "Music"); until then `tests/music-islands.cjs` names it missing.
