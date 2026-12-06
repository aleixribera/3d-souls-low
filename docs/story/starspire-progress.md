# Starspire: plan and progress (Gemini's island, the end of the Story)

STORY.md 14: a lighthouse and observatory on the highest island, above the clouds, the stars kept in its lens. Gemini,
the Lightkeeper, who stole the sky. Tier 6, alone: the finale. Reached from the last tier's end (Stormhold's pier
sails here; Bellbrawl and Brassdeep chain in before it as they land). This file is the island's plan (pass 447) and
its build log, kept current by each pass on it (PLAN S5, `docs/story/island-recipe.md`).

## The one big idea: only the light is real

**Gemini's crew are her reflections, figures of mirror-glass, and a reflection is only solid where light falls on
it.** Every fight on Starspire turns under a lamp: the lesser lenses Gemini set along the climb, each on its pillar,
sweeping its beam across the place like a lighthouse. In the beam a reflection is solid: struck, it is hurt, stunned,
taken down. Out of it, it is glass: blades ring off it and nothing lands, but it still strikes you, so a blue blow is
still countered (it reels) and a red one still dodged. The beam is a broad gold wedge across the floor and up the
air, and a reflection it touches flares gold: who can be hurt reads from across the fight.

So the player fights *with the beam*: reads where the sweep goes next, zips to the reflections it is about to catch,
parries the ones in the dark and holds them for the light, drags a crowd into the beam's path. It changes play, not
looks: on every other island any foe in reach can be struck; here the question each second is "which of them can I
hurt now, and where will the light be next?". The data varies it fight to fight: a slow wide lamp to learn on, a
quick narrow one, a lamp swinging back and forth over a ledge, two lamps crossing, and the Lamplighter, who carries
his own.

**Built around its boss.** Gemini is the one who took the light: her prisms fire light-lances, her eclipse puts the
light out (`js/data/bosses/vesper.js`). Her reflections are her light made into a crowd: the climb teaches the player
to fight by the light, and at the top the light's keeper fights in it. She is used as the game draws and moves her
now (model, moves untouched).

**Not any island before it.** Not Mosshorn (a hunter learning you), Hook Rock (a riot to turn), Hushfall (noise draws
foes), Frostgate (ranks on a drummer's count), Gust Strait (gusts carry bodies), Aurel (stillness gilds you), the
Wreck Throne (the beaten stand again), Ember Isle (the ground answers stillness), Confetti Key (a procession that won't
stop), Stormhold (a mark passed by blows; its lighthouse is a look), Bellbrawl (ropes throw bodies back) or Brassdeep
(two divers' wounds stick only together). Here nothing changes how foes move or fight: what changes is *when and where
a blow can land at all*, set by a light the player does not hold.

## What it does that no island before it did

- **A foe idea:** foes that can't be hurt out of a light, as data (`js/lamp-light.js`): a fight's `lamps` (where each
  stands, how it turns or swings, its beam's width and reach, one or two beams), a def's `glass` (true: a reflection;
  `{ carry }`: it carries its own lamp, lit before it).
- **A way to move:** the Flicker, a reflection that darts side to side in zig-zags, a mover the player must catch in
  the beam's edge as it passes.
- **A place shape:** a ridge climbing straight at the light, out of the sea and up through the cloud to the tower on
  the peak, ever in view ahead. Direction: **up**, the highest climb of any island (sea level to the gallery), the
  cloud passed through midway: below it a grey mist, above it a night with no stars over a sea of cloud. Light: the
  night of the stolen sky, deep indigo; the only warm light is the lamps'. Ground: pale moonstone and silver flags,
  glass shards growing out of the rock.
- **A miniboss trick:** the Lamplighter, a giant reflection with a lantern on a pole: his own lamp lights his front,
  so he is solid only to a blow from inside his light, from where his blows come; his back is glass; his lamp makes
  real any reflection it swings across.
- **How fights start:** in the dark: the reflections stand where the place explains them, half seen, until the lamp
  comes round and they flare.

## Foes (kinds by the design, counts by testing)

- **Glassling** (the crowd): a reflection of mirror-glass in a night-blue cloak, a glass blade grown from its arm.
  Glass Cut (blue), Shatter Lunge (red).
- **Flicker** (the mover): thin and quick, darting side to side and working round to your flank. Flick (blue), Glass
  Dash (red).
- **Sentinel** (a special): a tall crystal statue standing among the place's statues (`hide: still`) until you come
  near; tough, slow. Sweep (blue), Shard Stomp (red, a ring round it).
- **The Lamplighter** (the miniboss): a giant reflection carrying the old lamp on a pole. Lamp Swing (blue), Pole
  Slam (red), Flare (red: the lamp thrust out ahead).
- **Gemini** (the boss): as the game draws her now.

## The road (one way, no loops)

The foot's jetty (sea level) -> the shrine steps -> the cloud stair (in the mist) -> the cliff ledge -> the breach
(out above the cloud) -> the observatory court (the Lamplighter; a lantern) -> the star bridge over the cloud ->
the prism garden -> the lamp ring (two lamps crossing) -> the spire's flank -> the crown (the biggest crowd; a lantern
right before her) -> the gallery round the lamp room: Gemini.

Fights grow toward her: one slow lamp and a few glasslings first, to learn it; movers; a ledge with a swinging lamp;
the breach's crowd; the miniboss; two lamps crossing; the biggest crowd last. Foes in all: more than the tier before
(Stormhold's, Confetti Key's), the exact counts picked by play (`Call:` lines).

## Steps (pass 447, each pushed as it is done)

1. This plan.
2. Block-out and places, read from the game camera (`js/levels/starspire.js`, `js/levels/starspire-foes.js`).
3. Foes: `js/data/starspire-kinds.js`, the light (`js/lamp-light.js`, drawn by `js/lamp-light-view.js`), Blender
   figures (`tools/blender/ss_*.py`).
4. The door: the last tier's end (Stormhold's pier) sails here.
5. Playable: fresh-play shore to her fall, camera walk and glitch sweep clean, a fresh reader.

## Fight spots

The block-out (`js/levels/starspire.js` SPOTS; who stands there: `js/levels/starspire-foes.js`; places beside the walks:
`tools/blender/ss_places.py`). Frames at the game camera: `docs/islands/starspire/blockout/` (places),
`docs/islands/starspire/foes/` (the figures in their fights, dark and lit).

| Spot | Floor | Light | Who | What it asks |
|---|---|---|---|---|
| jetty | the foot's jetty, by your boat (y 1) | one lamp, two beams, slow and wide | glasslings | learn it: strike what the beam holds |
| shrine | the shrine steps (y 6) | a lamp swinging across | glasslings, two Flickers | the first movers, caught in a swing |
| cloudstair | a landing in the mist (y 13) | one beam turning quick | Flickers, glasslings | movers under a quick light |
| ledge | a narrow cliff ledge (y 20) | a lamp swinging along it | two Sentinels among the statues, glass | statues that wake; little room to dodge the light |
| breach | out above the cloud (y 29) | three beams turning | the first crowd, a Sentinel | a crowd: which ones are lit now |
| orrery | the observatory's court (y 33; a lantern) | only the Lamplighter's own | the Lamplighter, glass round him | fight inside his light; his lamp makes his glass real |
| bridge | the star bridge over the cloud (y 33) | a lamp swinging along it | Flickers, glass | movers on a narrow way |
| garden | the prism garden (y 40) | two beams | Sentinels, glass, a Flicker | statues and crowd together |
| ring | the lamp ring (y 47) | two lamps turning opposite ways | a crowd, Flickers, Sentinels | two lights crossing |
| flank | the spire's flank (y 55) | a quick narrow swing | Flickers, glass, a Sentinel | a quick light, quick foes |
| crown | the crown before the gallery (y 62; a lantern) | two lamps | the biggest crowd: everything | everything at once |
| gemini | the lamp room's gallery (y 70) | the great lens turning over her | Gemini | her duel, under the stolen light |

## Log

- **Pass 447, the plan.** The light chosen over two others: a mirror maze whose reflections copy the player's last
  move (a foe idea, but it leans on Mosshorn's "learns you" and is hard to read in a crowd), and the thin air of the
  peak (stamina that drains with height: a tax on every verb, not a question to answer). Call: only the light is real,
  because it is Gemini's own theme (light taken, light turned on you) made into the climb, and it asks a question no
  island asked: whether a blow can land at all, decided by a light that moves on its own. Override: if a reader finds
  the glass reads as "foes that block a lot", the beam needs to be louder and the glance plainer.
- **Pass 447, block-out to playable.** Eleven fights up a rising road (floors climb from the jetty to the gallery), the
  biggest crowd last, a lantern before the Lamplighter and before Gemini; Stormhold's pier sails here. Walk: every spot
  walked in and out, both scenes played, Gemini reached (`docs/islands/starspire/blockout/starspire-walk.txt`). Calls:
  - The night: a near-black indigo sky with the sun under the horizon, a cloud sea far out to each side and below the
    upper places, none beside the jetty (the first frames had bright puffs filling the view and a gold sky).
  - Floors: dark stone. On the first pale floors the beam's gold wedge drowned at the game camera (a fresh reader:
    "a faint pale wash on a pale floor"); dark stone and a louder wedge make the light the brightest thing in a fight.
  - Beam widths: every lamp a third wider than first set, so a passing beam holds a body or two of the crowd; the
    reader saw crowds with nobody lit. Override: if fights go flat (everything lit at once), narrow them again.
  - Glass with no light left (a zone with no lamps whose carrier has fallen, or a foe in no zone) can be broken: the
    orrery's glass after the Lamplighter falls. Without it the court could never be won (review).
  - Online: a browser predicts the ring off the glass as the server will judge it, and the server allows a lamp's turn
    over `CONFIG.lamps.lag` s, so a blow the browser drew in the beam's edge still lands there (review).
  - Reader (given every earlier island's frames): not a reskin (closest: Aurel's gold mark, Stormhold's night),
    changes play ("every swing first asks: which foes are in the beam now, and where will it be next").
  - Glass health: each kind about two thirds of what a foe elsewhere has, since a beam holds it only part of the time
    (the bot, which goes for a lit one, took the jetty's four in 102 s at full health, 67 s after; Aurel's three: 34 s).
    Override: if a player who reads the light finishes fights much faster than elsewhere, raise it back.
  - The Flicker's flick lunges shorter: parried, it stood inside the player (glitch sweep overlap).
  - Camera walk clean (`docs/islands/starspire/play/ss-cam.txt`). Glitch sweep: walk, zfight and fall clean; fight
    overlap is open (a foe pressed into the player in a few frames; it moves from fight to fight run to run, as on
    Stormhold and Confetti Key).
  - A blow through glass in the dark passes harmlessly with no bounce. With the shield's bounce every glance left the
    player open in a crowd, and the fresh run died in the first stretch every time; the ring and the empty swing say
    "not now" without the punishment.
  - The first stretch (five fights before the orrery's lantern) eased: the ledge one statue, the breach no statue and
    a smaller crowd, the two foes moved to the crown's (still the biggest). The shrine's swing wider, the cloud stair's
    lamp two beams. Fresh runs: the jetty 102 s -> 39 s; the shrine 150+ s -> 72 s.
  - Owner retune (pass 447, 2026-12-06): the light lingers. A beam that leaves a glass foe keeps it real for 1.2 s
    (`CONFIG`-free: `LINGER` in js/lamp-light.js), then it glances in the dark again; tests/starspire-light.cjs proves both.
    Every beam is wider, most glass eased (the crown 1.45 -> 1.05 health, the ring 1.2 -> 0.85, the garden 1.2 -> 0.85),
    the garden loses a statue, the ring lamps widen to 0.85, the crown takes two more glass (76 foes, the most of any island).
  - Fresh runs, `OUT=docs/islands/starspire/play`: run e reached Gemini's fall (rank D, 3155 s, 7 deaths) with the garden
    and ring settled by script; run f failed (21 deaths, the ring and garden settled); run g (the ring lamps widened) was
    not finished. So: NOT yet proven clean. Open: the ring and the garden, where the bot walks the floor and does not
    get into a beam.
  - Not run in this pass: `tools/story-curve.cjs 8`, `tools/glitch-sweep.cjs fights`, `tools/camera-walk.cjs`.
  - Node checks: `node tests/starspire-blockout.cjs` ok (76 foes; the crown is the biggest fight), `node tests/starspire-light.cjs`
    ok (the linger included), `node tests/vesper.cjs` ok.
