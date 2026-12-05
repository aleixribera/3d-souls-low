# Island 4: Hushfall, where every sound is answered

**The hook:** the Bell Warden can't stand noise, and his monastery answers every sound you make. Wrapped bells hang
over every fight: land blows near one and it fills with a hum until it tolls a ring that knocks down everyone in it,
foes and you alike, so the whole island is his fight's rule (strike two or three times, then step away) played with the
place itself.

![Style board: a fight on a pillar top at dawn under a wrapped bell, at the game camera, the Bell Warden on the last pillar; palette; silhouettes](style-board.jpg)

Boss as the game draws him now (pass 320's rework, rendered in pass 367): `boss/fight-bellWarden.jpg`,
`boss/windup-bellWarden.jpg`, `boss/model-lab.png`. A skull mask crowned with iron nails and pale cold eyes,
verdigris skin, a long rust-red robe tied in gold rope, a red bead mala, gold bands at wrists and ankles, the great
bell mouth-forward behind his head in a timber frame hung with prayer strips, a long striker banded gold and black with
a cream bronze head. About 4.4 m (scale 2.5). The board's stand-in and palette come from that render. (The model reads
18,832 triangles against the lab's 14,000 budget: for his island's build to fix
before it ships him.)

## What this island does first

- **The place fights back:** wrapped bells in every fight place hum with each blow landed within 6 m of them; full,
  a bell tolls a ring 6 m wide that knocks everyone down, foes included. Lure foes under a full bell and step out;
  linger and it takes you too. A heavy blow on the bell itself tolls it at once (once per 20 s).
- **Fights can start in silence:** monks kneel at prayer with their backs to the way in. Walk in, never dodging or
  running within 15 m, and your first blow lands before they rise. Run or fight nearby and they hear you. Temple dogs
  hear everything: their fights start as a chase down a bridge at you.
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

About 28,000 m² over thirteen pillars and their bridges (Corvel: 21,060), **12 fights, 20 foes** (Corvel: 9 and 15).
One road out from the shore stair, pillar to pillar in a winding line, low over the sea (4-14 m, the spray reaching
the bridges) for nine fights, then straight up the one tall pillar: the bell stair climbs 45 m in three fights to the
court 60 m above the sea. Its shape is flat, then a wall: neither Hook Rock's steady climb nor Mosshorn's drop. Bridges are timber spans 14 m wide hung on ropes; short, and the dogs' fights happen on them. Pillar tops are
uneven, each its own shape: a temple, a kitchen, a scriptorium, a dormitory.

| # | Place | Foes | How it starts |
|---|---|---|---|
| 1 | Shore stair | Echo | at prayer by the first bell: creep up |
| 2 | Gate pillar | 2 Temple Dogs | a chase: they come down the bridge at you |
| 3 | Lantern pillar | Timekeeper + Echo | the Timekeeper keeps the beat, the Echo watches you |
| 4 | Novices' cells | Timekeeper | at prayer |
| 5 | Long bridge | 2 Temple Dogs | a chase on the swaying bridge; **the bridge behind you drops** |
| 6 | The Belfry Rock | **the Carillon** (miniboss) | **his cut bells fall into the sea** |
| | **Checkpoint 1** | | the Belfry Rock |
| 7 | Kitchen pillar | Timekeeper + 2 Echoes | the one fight of 3 |
| 8 | Sleeping hall | Echo | asleep: the place to learn the silent approach |
| 9 | Twin bridges | 2 Temple Dogs | **a great bell breaks loose and rolls down the bridge**: jump it, it takes a dog |
| 10 | Scriptorium | Timekeeper + Echo | |
| 11 | Bell stair | Timekeeper | |
| 12 | Last gate | Echo + Temple Dog | |
| | **Checkpoint 2** | | the last gate, right before the court |
| | The bell court | **the Bell Warden** | **the sun breaks the fog** |

Fight sizes: five of 1, six of 2, one of 3.

## Foes (all taken from the Bell Warden)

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

**Arena:** the bell court on the highest pillar, 24 x 20 m, the smallest of tier 2 (Hook Rock's yard 44 x 32,
Mosshorn's nave 52 x 26): a cramped, uneven pillar top, open on the sea on one side behind a low broken wall, four
wrapped bells on posts at its edges. At 4.4 m he stands nearly three times the player in a space that puts him always
close. His Hushing Palm throws you into the posts.

**Moveset:** pass 320's monk moveset stays (the Striking Log, the Hushing Palm, the Bow, the Kneeling Sweep, the Silent
Glide, the Answering Toll; woken: the Echo, the Hundred and Eight, the Bow from Above, the Answering Peal) with its
resonance rule. The island adds one thing: the court's four bells hum with him, and when he tolls they answer, a ring
from each post as well as from him. Stand away from both.

## Build first

1. The pillar chain block-out, shore to court, with the 12 spots and 2 checkpoints.
2. The bells as level data (hum, toll ring, cooldown) and the prayer start (`asleep`, woken by noise in a radius).
3. The Timekeeper's beat, the Echo's replay of your last string, the dogs' paired circling as behaviour data (`pair`,
   `circle`), then the Carillon's bells.
4. The court's answering bells, the dawn fog light, then the music pass (its own pass).
