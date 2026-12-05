# Oswin, the Carnival King

## Pass 448 (S4b): the parade king of Confetti Key, on the figure kit

Rebuilt from scratch on the shared figure kit (`docs/bosses/figure-method.md`, `tools/blender/figure_kit.py`) from his
island (`docs/story/confettikey-progress.md`: every fight a parade, the marchers who get through join his band): he is
the drum major at the head of the parade that never ends.
- **Look:** a bandmaster's crimson tunic with gold frogging and a white crossbelt over a king's belly; gold fringed
  epaulettes; puffed magenta sleeves gored into lobes with gold slashes; white gloves closed round the Firework Sceptre
  (a drum major's mace, its head a crowned cage of rockets); a pleated millstone ruff; a magenta mantle to the floor on
  the cape chain, an ermine collar with black tails and a gold hem; white breeches and tall black boots with gold cuffs.
- **Face** (the King's Blade's lesson: no featureless face): a porcelain half mask (a high brow, slanted eye holes with
  gold lights, crimson diamonds, a long nose) over his own face: a heavy jaw and chin, an open laughing mouth with a row
  of teeth, a curled dark moustache and a chin tuft, a dark plum mane so the white mask reads against it; the crooked
  crown on top.
- **Against the judges' old finds:** cloth a step lighter than meant on a plain texture (crimson, magenta) so no coat
  reads as one dark mass at dusk; bulk 1.0 (was 1.3: the width a doll's) with the width built into the figure; the tunic
  short so the legs read long; a showman's lean in his posture.
- **Moves:** the two moves a drinking player fired (flasks are gone) are now the island's: **the Grand March** (crowned,
  from off: a knee high and the sceptre beaten down ahead on each step, three beats parried, each cracking the floor
  where he trod, so his route feeds Long Live the King) and **the Encore** (uncrowned, when struck: a showman's bow, the
  swept hand round low across you, then both burning hands flung up through you; both parried). Both blue.
- **Checked:** figure judge (`node tools/figure-sheet.cjs`, a GG Strive figure, three fresh judges) 0/3 in all three
  rounds (`oswin-448/figure-blind.jpg`, `figure-after.jpg`): the face now reads (the mask only ever named second); the
  giveaway stays the body as primitives (barrel torso, tube sleeves) and stiff doll-like anatomy, the pale breeches
  read as bare legs. Shipped as the best of the rounds; the gap is in BACKLOG. Bars judge: the red rockets read as a
  red tell before a blue blow (now paper white) and the Encore's swept hand was hidden (now the camera-side hand; strips
  `grandMarch.jpg`, `encore.jpg`). Weapon probe, framing alone and online (desktop, phone), Rush alone, the rush curve
  within noise of main (`rush-curve.txt`).

## Pass 296: the Carnival King, redrawn to scare

Aleix (2026-12-04): the bosses rebuilt "scary like the old elden ring bosses", keeping the new ideas. STORY.md villain 10:
a deposed king who crowned himself again on the carnival island; the walls of fire become walls of fireworks. The old
figure (the First Crown, below) was the dead king of the old story; the new one is a parade giant gone wrong, at the same
size (about 4.7 m) and on the same moveset:
- **Face:** a porcelain carnival mask, a fixed painted grin cut deep and black with square teeth, crimson diamonds through
  hollow eyes with small gold lights in them, rouge, a tear down one cheek, a crack across it. The head thrust forward
  and tipped down at you (posture).
- **Silhouette:** a crooked tin-gold crown too tall for him (nine uneven tines), a great pleated ruff, puffed and slashed
  sleeves, a paunch, a magenta mantle to the floor with an ermine collar, gold edges and tassels, torn at the hem.
- **Hands and weapon:** white mime's gloves, the left hand's fingers too long; the Firework Sceptre, a crowned cage of
  five rockets on a gold staff, fuses lit (the tell glows on the rockets). Lit fuses wind up his gloves in phase two.
- **Fight:** every timing and hitbox kept. Renamed: the Royal Decree (was the Headsman's Fall), Fists of the Fuse, the
  Grand Finale. His walls of fire stand up as fireworks (`fireworks` colours, js/ember-seams.js).


The tenth boss through the system (`system.md`; PLAN item 6, the roster in the order players meet them). Data:
`js/data/bosses/oswin.js` (boss id `oswin`, model `oswinFirstCrown`); model: `tools/blender/oswin.py`. Status: pass 145,
the audit and the rework (below); pass 146, the `bars-1` round and its fixes (below); awaiting Aleix's fight.

## Moveset audit (pass 145): rework

Against the system's bars (`system.md` section 0), with Aleix's word that some bosses need a rework, not a restyle:
- **8 to 12 attacks of his own: one short crowned, fixed.** His moves were made for him in pass 47 (his own `oswin*` key
  poses, no move sources, no other boss's names), but crowned he had 7 (with the leap again when you drink). Pass 145
  adds **the Royal Progress**: 9 crowned, 10 uncrowned.
- **3 or 4 combos: meets.** Threefold Reign, the Sceptre's Reach, the Tread's branch into Threefold or the Headsman, Long
  Live the King; Fists of the Fuse, the Grand Finale. Pass 145's two new strings branch: the Royal Progress (back off and
  the sceptre reaches; get behind and he turns), Empty Reign (stay close and he takes hold of you; back off and the Sworn
  Fist comes).
- **One or two signature moments a phase: meets.** Crowned: the cracks that stay open, and Long Live the King standing
  every one of them up as a wall of fire. Uncrowned: the Crown Cast Down and the Grand Finale.
- **A real phase two: meets.** The axe is cast down (a cross of seams), the Ember takes his hands, and a new rule: he
  grabs.
- **`noParry` on a quarter at most: missed badly, fixed.** Crowned 5 of 8 could not be parried (the Tread, Threefold
  Reign, both Leaps, Long Live the King); uncrowned 7 of 9 (the change, both Holds, Ground Breaker, the Lunging Grasp,
  Twin Tread, the Grand Finale). The fight was mostly rolling the floor. Pass 145: Threefold Reign's three blows, the
  Leap's axe on landing, Ground Breaker's and the Grand Finale's hands onto you are parried (their ring and their fire
  stay roll or step, a hit's `noParry` or `erupt`); the Lunging Grasp, the second Hold and Twin Tread go. Now 2 of 9
  (the Tread, Long Live the King) and 2 of 10 (the change, the Hold).
- **Every wind-up his own: meets on paper** (the in-page `Aurel in Ash` test holds no two alike); the `bars-1` round
  decides it.
- **The body check: missed, fixed.** `node tools/body-check.cjs oswin`: 19 of 25 hits flagged (every slam stopped dead on
  the strike; the leaps and the holds all arm). Now 0 of 31.

So it was a rework: four new moves (the Royal Progress, Empty Reign, the Sworn Fist, the Open Hand), three gone, six
parries, tells on what strikes, and the body check.

## Idea

The first king of Thrale the Ember ever wore, laid beneath the throne with the crown still on him, risen when the hunger,
refused, burned the city it could not keep (STORY.md, part one, chapter 11). The throne court is his grave and it does
not hold. **Fighting him is about the floor:** every stamp and every blow of the axe cracks it open and the crack stays,
so you choose where he breaks it; when he calls on the throne every crack burns. Past the worst of his hurt he fights as
the man he was before the crown: bare-handed, burning, close.

## Silhouette

A huge old king (2.2x), stooped with age and the head still high: the First Crown's seven flame tines fused to his brow,
a white mane and beard, round bronze pauldrons, the king's mantle burned nearly black with its hem still smouldering, and
the Crown's Axe, a great bearded crescent on a long gold-bound haft. From 20 m: the crown's tines and the axe's crescent;
uncrowned, the burning hands.

## Moveset

Crowned, the axe (9):

| Attack | Tell (his own pose) | Answer | Punishes |
| --- | --- | --- | --- |
| The King's Tread | the right knee lifted high, the axe upright at his side | jump or roll the crack | standing in line ahead of him |
| The Royal Decree | up on his toes, the axe straight up over his head; held | parry on its fall, step off its crack | rolling early |
| Threefold Reign | wound back level at his right hip, turned away | parry three | rolling after the first |
| The Sceptre's Reach | the axe reversed at his shoulder, its crowned butt at you | parry the butt, parry the head rising | backing straight off |
| The King's Leap | a deep crouch, the axe trailing low behind him; the leap | parry the axe as it lands, then off its cracks | standing off, drinking |
| The Royal Progress | his left hand raised palm out, the axe dragged at his right, its bit on the floor | parry, parry, jump the crack | rolling after the first |
| The Turn | a look over his left shoulder, the axe on it | parry or roll | standing behind |
| Long Live the King | the haft stood on its head before him | step off every open crack | standing on his cracks |
| The Grand March (pass 448) | a knee lifted high, the sceptre upright at his shoulder like a drum major's mace | parry each beat, then the sceptre brought down across | standing off |

Uncrowned, the hands (10):

| Attack | Tell | Answer | Punishes |
| --- | --- | --- | --- |
| The Crown Cast Down (opener) | the axe high over his head, held a full breath | roll the ring | standing near at the change |
| The King's Hold | both arms spread wide, hands open, rearing | roll it; caught, struggle | standing in front |
| Fists of the Fuse | fists drawn to his chin, hunched | parry three | rolling once |
| Empty Reign | both hands clasped at his left shoulder where the haft lay, head bowed to them | parry, parry; then roll the hold or parry the fist | staying close after it |
| Ground Breaker | both hands clasped high, leaning back | parry the hands, jump the ring | standing near |
| The Sworn Fist | a runner's crouch, the right fist drawn back by his ear | parry | standing off, drinking |
| The Open Hand | his burning hand low behind him, open, the other on his heart; it may wait | parry the palm | rolling early |
| The Grand Finale | on one knee, both hands raised | parry the hands, then step off every open crack, twice | standing on his cracks |
| The Backhand | a look over his left shoulder, the right fist cocked across his chest | parry or roll | standing behind |
| The Encore (pass 448) | struck: a showman's bow, a hand on his heart, the other swept out behind him | parry the low sweep, parry the hands flung up | striking him carelessly |

Strings, every one broken by a counter (PLAN item 3): Threefold Reign, the Sceptre's Reach, the Royal Progress, the
Tread's branch, Long Live the King; Fists of the Fuse, Empty Reign, Ground Breaker, the Grand Finale.

## Signature moments

- **Crowned:** the cracks that stay open; Long Live the King, every one of them a wall of fire.
- **Uncrowned:** the Crown Cast Down, the axe hurled into the floor and a cross of cracks from it; the Grand Finale, the
  floor burned twice from his knees.

## Phase two

At 40 % he casts the axe down and the Ember takes his hands: closer and sooner, a new rule (he grabs; only a roll gets
clear), his fists and palms in place of the axe, Empty Reign (his hands still swinging the axe that is gone) and the
First Hunger.

## Effects

Earth and ember (`BOSS_FX.oswin`, fire once uncrowned): the cracks drawn by `js/ember-seams.js`, quakes and shatters on
impact. The wind-up's tell (pass 145) sits on what strikes: the axe's bit (`edgeTell`, banded as steel in cel), or a hit's
`tell`, a burning fist or the foot thrown down; with the axe cast down every blow names its own. A heavy grows that halo
instead of washing him orange (`tellsGrow`). The axe's ribbon is a thin arc at the bit, its head smeared.

## Animation

Key poses per hit (`oswin*` in the data file, haft angles as `pitch`). Pass 145: every follow-through carries a fifth
again of the blow's lean, bend and turn past the strike (`carry`), the leap and the hold rear up before they fall, and
every hit gets in-between keys from its own poses (all `rel`, as the Regent's) with `outCubic` wind-ups. Strips
(`STYLE=cel`): `docs/scorecard/now/oswin-*.jpg`; clip `oswin-cel.mp4`.

## `bars-1` round (pass 146)

Ten cel strips blind (four of his uncrowned moves: Empty Reign, the Royal Progress, the Sworn Fist, the Open Hand, beside
the Regent's Pavane, Ostrey's Drop, the Ringer's stamp, the castellans' Crown Cleave, the Hunger's Pound and Aldric's
Key). Its biggest problem was his: the Sworn Fist and the Open Hand "share" a wind-up, his whole body washed red, so a
fist to parry and a palm to parry read like an eruption to roll. The cause was not a tint but the shared effect light
(`js/effect-lighting.js`): a burning boss's wind-up lights from his weapon's tip, and uncrowned his axe is cast down
but still hangs at his side, so the light sat on him through every wind-up. Now, with the weapon cast off, a blow lights only
as it lands, from the part that strikes (a hit's `tell`), and a blow with no part lights nothing; the fists' halos are a size down (0.34),
so the Sworn Fist's no longer hides his head. Also: Empty Reign winds only part way round (from the player's camera his
hands and front show through it; from the side camera the mantle still stands between them for a beat, `BACKLOG.md`).
Rechecked in cel strips (`oswin-swornFist.jpg`, `oswin-openHand.jpg`, `oswin-emptyReign.jpg`); in-page
`Guiding light: with the weapon cast off` fails before the light fix and passes after; body check 0/31; clip
`oswin-uncrowned.mp4`.
