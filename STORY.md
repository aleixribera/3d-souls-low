# STORY: The Stolen Stars

The Story mode's story, rewritten from zero (PLAN S1, 2026-12-03). Aleix gave the story to the loop; `VISION.md`
binds it: combat and bosses first, the story secondary and never forced, told the way an action anime tells it. The
old Story (the Gaoler King, Ysolde, Thrale, the bonfires) is a failed draft, in git history only
(`git show 5391d50:STORY.md`). The levels it built keep their places and bosses as raw material, nothing more.

What this file holds: the premise in a breath, the player, the 14 villains (their places, personalities and fights),
which ones are met early and how, and the order of the levels with the bot runs behind it. The Captain's level on
paper: `docs/story/storyboard.md`. Its looks: `docs/story/looks.jpg`.

## How it is told

- **In scenes, short and loud.** A villain's entrance, an ambush, a taunt: 4 to 8 seconds, a moving camera,
  skippable after the first viewing, control back the instant it ends. Nothing longer, no text screens, no lore to
  read. A villain says one or two lines, in their own voice.
- **The fight says the rest.** Each villain's moveset is their personality: the Captain grabs, the Bell Warden hates
  noise, the King's Blade answers you the way you answer him. A player who skips every scene still knows who they
  fought.
- **Some of it is funny.** Villains have big personalities and their crews can be absurd (VISION: "some absurd and
  comic to break the seriousness"). The tone is an action anime's: high stakes, big gestures, a joke between fights.
- **One thing changes in the world:** the sky. It is black when the game starts. Each villain beaten puts a star
  back; the next level's sky has one more. By the last door the sky is full, but for one.

## The premise

One night the sky went out. Gemini, the watcher of Neon High, a glass observatory above the clouds, pulled the stars
down and set each in a crystal prism. She gave thirteen of them away, each to someone who wanted something badly
enough to rule a place for it: a pirate who wanted everything that shines, a king who wanted never to die, a dead
king who wanted his throne back, two sisters who wanted the same castle. With a star in hand each became the villain
of their place. Why Gemini did it is the one question the story keeps; she answers it at the end, in her own fight.

## The player

A wanderer: red scarf, round shield, a sword, few words. Corvel, a river town of bells, is the nearest thing to home
they have. The game starts the night Corvel burns. No name, no backstory on screen, no levelling: what grows is the
player's skill and two or three Story abilities won from bosses (PLAN S6).

## The villains

Fourteen, one level each (VISION: "one level per boss", Gemini included; Hale and Harrow are one villain in two
bodies). Each line: the place, who they are, how the fight shows it. Places marked *new* have no level in the game
yet; the others reuse a place the old Story built, rebuilt to S4's bar when their turn comes.

| # | Villain | Place | Who they are |
|---|---|---|---|
| 1 | **The Pillager Captain** | Corvel, burning | A loud, greedy raider who burns what he can't carry. Took Corvel's star off its bell tower. Laughs while he fights; his hook drags you in to be chopped, and at half he sets his bill alight and fills the square with fire. |
| 2 | **The Antlered Hunger** | The Church in the Pass | A starving stag that ate its star and is still hungry. Silent, curious: every move of its own you escape, it learns, and the next one comes built to catch you. Break its guard and it forgets them all. |
| 3 | **The Giant Skeleton** | The Long Hall, a gaol | A prison's dead stood up as one giant. Collects prisoners: its left hand is a cell that closes on you and lifts you to its face. Childlike about it, proud of its collection. |
| 4 | **The Bell Warden** | The Tower Bell, above the clouds | A bellkeeper cast in bronze who can't stand noise. Every blow you land makes him hum louder until he tolls it all back at once. Two or three blows and away. Shushes the player. |
| 5 | **The King's Blade** | The Still Mere, a frozen lake | The rival. A swordsman with a round shield who fights exactly as the player does: waits behind the shield and answers. Wants the one opponent who can beat him, and doesn't think it's you yet. |
| 6 | **Old Ostrey, the Porter** | The Windward Moor gate | A grumpy toll-keeper who charges for everything, breathing included. His star burns in his lantern; hurt enough, he opens it and fights with the fire. |
| 7 | **The Regent Hollis** | Aurel, the Gilded City | Gracious, vain and cruel. Gilds everything he owns, his cuts included: each one hangs in the air as gold leaf and cuts again a beat later. Bows while it falls. |
| 8 | **Aldric, the Gaoler King** | The Final Castle | A king terrified of dying, who traded for the star that mends him. Every wound you open closes unless you keep at him. A soldier still: greed gets you shouldered off. |
| 9 | **The Kindling Tree** | The Ember Root, *new* | A burning tree that never walks: it reaches you through the floor, roots running after you. At 60 % it tears itself out and comes for you on fire. |
| 10 | **Oswin, the First Crown** | The Grave Court, *new* | A long-dead king who climbed out from under his own throne and wants it back. Pompous, shouts "Long live the king!", cracks the floor with every stamp until the cracks stand up as walls of fire. |
| 11 | **Mother Agathe** | The Torn Abbey, in the storm | An abbess with a great hook who holds on and never lets go. At half the storm comes at her back and lightning falls where you stand. |
| 12 | **The Ringer** | The Night Gaol, among the stars | A bell-ringer's daughter chained inside a ring for ringing without leave. Her chain broke long ago and she hasn't noticed: she fights inside its circle, until at half she steps over the line for the first time. |
| 13 | **Hale and Harrow** | Saltgrave, a sea fortress | Twin sisters who split one suit of armour and bicker in the middle of the fight. Hale has the top half and the axe, Harrow the bottom half and the boots; their blows set each other up. When one falls the other puts on the whole suit. |
| 14 | **Gemini, Neon High** | Neon High, the glass observatory, *new* | The one who stole the sky. Poised, amused, always watching. Plants crystal prisms round the arena and fires them all at once; past half she opens an eclipse and blinks through silver mist. |

## Met early

The key villains are met early, in a scene that makes the player want to go and beat them (VISION).

- **Gemini**, at the end of the first level: when the Captain falls, Corvel's star lifts off his bill and stops in her
  hand on the gate tower. "One down. Twelve to go, and then me. I'll keep this one warm." She keeps Corvel's star to
  the end: the player's reason to climb.
- **The King's Blade**, at the start of the second level, whichever door: he is already there, standing over the
  level's first crew, all of them down. He turns, crosses blades with the player once (a single parry, scripted, the
  shield ringing), nods, and leaves. "Not yet." He is fought in the third tier, when the doors offer him.
- **The Pillager Captain** meets the player in the first scene of the game (`docs/story/storyboard.md` panel 01).
- The others are found and beaten in their own level, as most villains in a long anime are; their scene is their
  entrance in their arena.

## The order

The player picks the next boss in the world, at the end of the level just finished (VISION): the level ends at doors,
each marked with who waits behind it. So the order is a set of **tiers**: each level's doors offer the unbeaten
villains of the lowest tier left, and a tier opens when the one before it is cleared. Within a tier the player
chooses; across tiers it gets harder. On top of the tiers, the Story road (`CONFIG.story.road`) scales the bosses by
how many levels the player has cleared, not by which ones, so the level-by-level climb holds whatever door is taken.

| Tier | Villains | Why here |
|---|---|---|
| 1 | The Pillager Captain | The easiest fight measured (no falls in 36, least damage taken), a clear teacher (parry the cuts, roll the cleave, step out of fires), and the most readable villain to open on. |
| 2 | The Antlered Hunger, the Giant Skeleton, the Bell Warden | The next easiest; each teaches one thing (escape well, break a grab, strike and leave). |
| 3 | The King's Blade, Old Ostrey, the Regent Hollis | Middle of the field. The King's Blade measures as easy as the Bell Warden (the bot waits him out), but he is the rival: he comes when the player can answer him, and the road's scaling makes him the harder fight there. |
| 4 | Aldric, the Kindling Tree, Oswin | Falls rise to 1 in 6 to 1 in 4 for a new player; the floor itself starts to fight (seams, roots). |
| 5 | Mother Agathe, the Ringer, Hale and Harrow | The hardest measured: a new player falls in a quarter to a third of fights; the sisters together, as written, beat the new-player bot 3 times in 4. |
| 6 | Gemini | The finale, by the story. Measured alone she sits mid-field (bot falls 1 in 18, but the second-most damage taken); as the last fight she gets the road's full scaling and her S5 level adds a third phase. Her S5 check proves she is the hardest fight of the Story. |

**How it was measured** (pass 199, `tools/rush-curve.cjs bosses`, each boss alone at the start of a run, no
abilities): the default bot, a friend new to the genre, 36 fights per boss (12, then 24); the skilled bot (fitted to
Aleix's replay) 8 per boss; the pair with `BASE=1 ONLY=hale tools/story-curve.cjs 16`. Ranked by falls, then damage
taken (the new-player bot won almost every fight, so falls alone barely separate them):

| Boss | New player: falls a fight | Damage taken | Skilled: wins |
|---|---|---|---|
| Pillager Captain | 0.00 | 33 | 8/8 |
| Antlered Hunger | 0.00 | 36 | 7/8 |
| Giant Skeleton | 0.08 | 48 | 8/8 |
| Bell Warden | 0.11 | 54 | 8/8 |
| King's Blade | 0.06 | 51 | 8/8 |
| Old Ostrey | 0.11 | 58 | 8/8 |
| Regent Hollis | 0.11 | 66 | 8/8 |
| Gemini | 0.06 | 83 | 7/8 |
| Aldric | 0.22 | 65 | 8/8 |
| Kindling Tree | 0.17 | 71 | 7/8 |
| Oswin | 0.25 | 87 | 8/8 |
| Mother Agathe | 0.25 | 89 | 8/8 |
| The Ringer | 0.33 | 95 | 8/8 |
| Hale and Harrow, together | 0.75 | (16 fights, 4 flasks) | not run |

Laid out in tier order, 5 % of pairs of villains are out of order by this measure (the old chapter order put the
Captain third and the Giant first). The numbers are today's bosses: each level's S5 pass refits its boss with
`tools/story-curve.cjs` to the plan's tries (a new player 2-4 early, 3-6 late; skilled 1-2 early, 2-3 late), and the
tiers move if a refit changes the ranking.

## The first level: Corvel, burning

The Pillager Captain's level, on paper: `docs/story/storyboard.md` (eleven panels, `docs/story/storyboard.jpg`).
Five rooms and an ambush through the burning town, up to his square before the gate; Gemini on the gate tower; the
result; three doors to the second tier.

His crew, made for this combat (S4 builds them as Blender models):
- **Torchboys:** small, fast, comic arsonists. Parry one and his own torch sets his trousers alight; he runs off
  screaming, into his friends.
- **The Pillager Brute:** a wall of a man with a door for a shield. The ambush: he smashes through his own Torchboys
  to get at you.
- **Roof Rats:** sling-throwers on the ridges, who flee along the roof when you close in.

## Names

| Thing | Name |
|---|---|
| The story | The Stolen Stars |
| The player | the wanderer (never named on screen) |
| The first town | Corvel, a river town of bells |
| The thief of the sky | Gemini, the watcher of Neon High |
| What she handed out | the stars, each set in a crystal prism |
