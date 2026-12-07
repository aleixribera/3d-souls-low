# Island 4: Hushfall, where every sound is answered

**The big idea: silence, where noise draws foes.** Everything you do makes noise, and the monastery hears it:
running, dodging, every blow landed and every bell tolled carries across the pillars, and foes in earshot come to it.
Walk in quiet and a fight starts with your free blow on a kneeling monk and stays one fight; fight loud and the next
pillar's foes cross the bridge into it. The bells are the noise you aim: toll one and all near it go down, and all in
earshot wake. The Bell Warden's own rule (strike two or three times, then step away) is the island's.

![Style board: a fight on a pillar top at dawn under a wrapped bell, at the game camera, the Bell Warden on the last pillar; palette; silhouettes](style-board.jpg)

Boss as the game draws him now (pass 320's rework, rendered in pass 367): `boss/fight-bellWarden.jpg`,
`boss/windup-bellWarden.jpg`, `boss/model-lab.png`. A skull mask crowned with iron nails and pale cold eyes,
verdigris skin, a long rust-red robe tied in gold rope, a red bead mala, gold bands at wrists and ankles, the great
bell mouth-forward behind his head in a timber frame hung with prayer strips, a long striker banded gold and black with
a cream bronze head. About 4.4 m (scale 2.5). The board's stand-in and palette come from that render. (The model reads
18,832 triangles against the lab's 14,000 budget. **Fixed in his model pass (S4b), after this block-out and before
the island ships:** the block-out changes no model, and `tests/<stem>-mesh.cjs` holds the budget once it lands.)

**The player has no shield** (VISION, 2026-12-05): the style board still draws him with one and is redrawn from the
game once pass 363's change lands; the block-out frames are the game's own player.

## What this island does first

- **Noise is the island's rule** (critique 367: made the main rule, not one fight's trick). Each fight place has a
  hearing radius; noise in it (a run, a dodge, a blow landed, a toll) wakes its foes, and a loud fight's noise reaches
  the next pillar, whose foes come over the span into it. Monks kneel at prayer or sleep with their backs to the way
  in: walk in and your first blow lands before they rise. Temple Dogs hear everything: their fights start as a chase.
  The block-out keeps every fight place within 90 m of the next (most 40-60 m) so the rule has somewhere to act.
- **The bells fight on your side, fairly** (critique 367: the knock-down must be fair). A bell fills only from blows
  landed within 6 m of it, so a full bell is always one you have just been fighting beside. Its hum shows in three
  steps (the wrap glows paler, a ring is drawn on the ground at 6 m when full), and a full bell shakes for 1.1 s before
  it tolls, a heavy attack's tell (`docs/combat-freeflow.md "Kept from the Souls rework"`). The ring is a wave along the ground: a dash through it, or
  being outside the drawn ring, is safe. On you it knocks you down for 0.8 s and does no damage; on foes it deals
  damage and downs them for 2 s. A heavy blow on the bell tolls it at once (once per 20 s). Check: the bell's frames,
  tell, answer and outcome as separate rows, a judge names the answer.
- **Out to sea:** the first island that heads away from land, pillar to pillar across timber bridges, then up.
- **A foe that fights with your moves** (the Echo), **a foe that fights on a beat** (the Timekeeper), **a pair that
  hunts as one** (the Temple Dogs).
- **A miniboss you take apart:** each bell on the Carillon's back is one of his moves; cut a bell off and the move is
  gone.
- **What it teaches:** strike and leave (STORY tier 2).

**Not Corvel:** Corvel crosses a loud burning town at sunset on flat stone; Hushfall goes out to sea through silent
fog at dawn, the ground a chain of pillars and bridges. **Not Hook Rock:** Hook Rock's fights start as riots and its
ground pushes you; Hushfall's start as prayer you can creep up on, and its ground answers back. **Not Mosshorn:**
Mosshorn goes down, enclosed and dark; Hushfall goes out and up, open on every side, pale and bright.

**Call:** STORY's draft island kept. The tolling bells and the silent approach come straight from the boss's own rule
(resonance, patience) and make a whole island of it, which no other draft does. Override: if a reader finds the
bells read as a Corvel-style hazard rather than a weapon, the island needs a stronger idea before building.

## Look and music

- **Palette and light:** dawn in a white sea fog. Pale fog and a gold dawn sky; wet black basalt pillars that pale
  with distance; bridge timber; the monks' rust-red robes (their master's) and gold rope; verdigris skin and temple-dog
  bronze; bell bronze. Cold pale-green light is the woken bells and his eyes. The sun breaks the fog only at the top,
  on the bell court.
- **Music:** near silence: a low drone of a singing bowl, slow wooden-fish knocks, breath in a bamboo flute, long
  rests where only the sea sounds. Each tolled bell is in the music's key. Boss track: one great bell every bar, war
  drums under chanting monks, the drone climbing as he wakes.

## Level shape

![Route and side view](map.jpg)

**The block-out (pass 371):** `js/levels/hushfall.js`, its foes `js/levels/hushfall-foes.js`, the spot table
`docs/story/hushfall-progress.md`. Plan: `blockout/hushfall-plan.jpg`; a frame at the game camera of every place in
`blockout/`.

**Islands grow** (VISION; critique 367): in the order the chart offers them after Corvel (15 foes): Mosshorn 19, Hook
Rock 22 (its block-out, pass 370), **Hushfall 25**, in 13 fights. Hushfall stays above Hook Rock whatever Hook Rock's build sets: a pass that
raises Hook Rock past 24 raises this too. Walkable ground about 13,700 m² (Corvel's island 21,060): a pillar chain is
narrow, so the island grows in foes, not floor.

One road out from the shore, pillar to pillar in a winding line, low over the sea (2-11 m) for ten fights, then a
rising span onto the tall pillar and up its face: three ledges in switchbacks (21, 28, 35 m), a fight on each, to the
court 42 m over the sea. (Call: the court at 42 m, not the draft's 60: three ledges carry the climb's three fights and
a fourth flight would only be a walk.) Spans are timber, 10 m wide (the long bridge 13, the twin bridges 7 each), so
the camera has room; each pillar top is its own uneven shape at its own angle.

| # | Place | Foes | How it starts |
|---|---|---|---|
| 1 | Shore | Echo | at prayer by the first bell: creep up |
| 2 | Gate pillar | 2 Temple Dogs | a chase: they hear the shore fight |
| 3 | Lantern pillar | Timekeeper + Echo | the Timekeeper keeps the beat, the Echo watches |
| 4 | Novices' cells | 2 Echoes | at prayer |
| 5 | Long bridge | 2 Temple Dogs | a chase on the bridge; **the bridge behind you drops** |
| 6 | The Belfry Rock | **the Carillon** (miniboss) | **his cut bells fall into the sea** |
| | **Checkpoint 1** | | leaving the Belfry Rock |
| 7 | Kitchen pillar | Timekeeper + 2 Echoes | at the fires, awake |
| 8 | Sleeping hall | Echo + Timekeeper | asleep: the place to learn the silent approach |
| 9 | Twin bridges | 2 Temple Dogs, one on each span | **a great bell breaks loose and rolls down a span**: jump it, it takes a dog |
| 10 | Scriptorium | Timekeeper + Echo | at prayer |
| 11 | Ledge 1 | Timekeeper | his beat on the climb |
| 12 | Ledge 2 | 2 Temple Dogs + Echo | a chase on the narrow ledge |
| 13 | Last gate | Echo + Timekeeper | at prayer |
| | **Checkpoint 2** | | the last gate, right before the court |
| | The bell court | **the Bell Warden** | **the sun breaks the fog** |

Fight sizes: three of 1, eight of 2, two of 3. (Call: twos lead because the island must top Hook Rock's 21 in a linear
road of 13 fights; the recipe's "1 or 2 at about equal chance" yields to VISION's growth.)

## Foes (all taken from the Bell Warden)

**Kinds fall out of the design** (VISION ae6a9690): the silence rule needs a foe that hears (the Dogs: every fight of
theirs is a chase), a foe that is noise (the Timekeeper: his beat fills the bells, so his fights turn loud on their
own) and a foe that answers what you do (the Echo). Three kinds and the Carillon; a fourth would add a look, not a
choice. Each is its own foe since pass 395 (`js/data/hushfall-kinds.js`).

**The Echo** (holds its ground): a young novice, 2.4 m, face painted white with no mouth, rust robe and saffron sash,
a staff capped in bronze. Sworn to silence, he mimes.
- *Your Echo:* his next attack is the last string you landed on him, done back to you: two light blows become two
  quick staff blows, a heavy becomes a heavy, a dash attack a lunge. He mimes it first in silence, slowed (0.6 s),
  then does it. Answer: choose what you feed him. A string you know how to deflect comes back to be deflected; a
  string you can't answer will come back too. From the Answering Toll: he gives back what you gave.
- The Hushing Palm (his own): palm raised flat (0.5 s), a push that throws you 4 m; into a bell post, it hurts twice.
- Staff Vault (his own): plants the staff and vaults over you, landing behind with a sweep (0.6 s, the staff planted).
  Roll forward under him.

**The Timekeeper** (holds his ground with parries): an old monk, 2.6 m, black robe and rust stole, a red lacquered
wooden fish drum on a cord at his chest, a short beater in each hand.
- *Keeping Time:* he strikes his drum on a steady beat (a tock every 0.8 s, a small ring on the drum), and the bells
  keep his time: every tock adds to the hum of the nearest bell. Blows that land on the tock he turns with a beater
  and answers with a quick rap (0.45 s); blows between tocks land. Fight him long and his own beat fills the bell over
  you both; when a bell tolls he loses his beat for 2 s. His beat quickens as he weakens. He never steps back.
- Double Rap: two quick blows on the beat (0.45 s). Deflect both.
- The Long Rest: the drum stops; in the silence (1.1 s) he lifts both beaters, then a heavy two-handed strike. Roll.
- Drumroll: six raps walking forward (from the Hundred and Eight). Back off or deflect the last.

**The Temple Dogs** (the movers; a pair that hunts as one): silent lion-dogs of verdigris bronze, 2.3 m to the crown
of the head, curled gold manes, cold eyes. Always two.
- *The Pair:* they circle you in opposite directions, fast, side to side, crossing in front and behind; the one about
  to leap stops dead mid-circle and crouches (0.55 s): watch the one that stops. Hit one and the other rushes in. Put
  your back to a rail or bell post so one can't get behind. Kill one and the other bounds straight at you, faster
  and easier to read.
- Pounce: the crouch, then a leap that lands on you. Deflect, or roll through.
- Pincer: both leap at once from opposite sides (0.7 s, both stop). Roll forward or back, never sideways.
- Pinning Bite: a bite that holds you down for 1 s, long enough for its mate's pounce (0.5 s, jaws wide). Deflect the
  bite, or roll the pounce the moment you're free.

**Miniboss: the Carillon.** A broad bell-ringer, 3.2 m, five bronze bells of five sizes hung in a frame on his back,
a mallet in his hand. Fought on the Belfry Rock, open on the sea.
- *Five Bells, five moves:* each bell rings for one of his moves (the great bell, the Toll Ring; the small ones, a
  rapid strike, a thrown mallet, a sweep, a palm). A heavy blow on a bell, from behind or as he turns, cuts it off and
  it falls into the sea: that move is gone. With fewer bells he gets faster. Take him apart in the order you choose.
- The great bell's Toll Ring: a ring 6 m out from him (1.0 s, the bell swings). Jump it.

## Boss: the Bell Warden, in the bell court

**Arena:** the bell court on the highest pillar, 32 x 24 m in the block-out (the draft's 24 x 20 left no room for his Silent Glide), the smallest of tier 2 (Hook Rock's yard 44 x 32,
Mosshorn's nave 52 x 26): a cramped, uneven pillar top, open on the sea on one side behind a low broken wall, four
wrapped bells on posts at its edges. At 4.4 m he stands nearly three times the player in a space that puts him always
close. His Hushing Palm throws you into the posts.

**Moveset:** pass 320's monk moveset stays (the Striking Log, the Hushing Palm, the Bow, the Kneeling Sweep, the Silent
Glide, the Answering Toll; woken: the Echo, the Hundred and Eight, the Bow from Above, the Answering Peal) with its
resonance rule. The island adds one thing: the court's four bells hum with him, and when he tolls they answer, a ring
from each post as well as from him. Stand away from both.

## Build first

1. ~~The pillar chain block-out, shore to court, with its spots and 2 checkpoints~~ (pass 371, `docs/story/hushfall-progress.md`).
2. The noise rule and the bells as level data: a place's hearing radius, noise that carries to the next pillar, the
   prayer start; a bell's hum, drawn ring, shake, toll and cooldown ("The bells fight on your side, fairly").
3. ~~The Timekeeper's beat, the dogs' paired circling, the four kinds' figures~~ (pass 395); the Echo's replay of your
   last string, then the Carillon's bells cut off.
4. The court's answering bells, the dawn fog light, then the music pass (its own pass).
5. The Bell Warden's model to its 14,000-triangle budget (S4b, its own pass), before the island ships.
