# Feedback

Aleix's bug reports, complaints and ideas for the iterate loop, newest last. Each entry: date, what, and the pass that
took it (once taken).

- 2026-11-13, complaint (bots): Make the bots smarter. Not perfect dodging every time: better spacing, and waiting for
  the enemy to finish its attacks before going in. Right now bots keep walking straight into an attack combo and end up
  in an endless rolling loop. Make them more human, believable and realistic, and a bit stronger in general: they
  should carry a bit more, just a bit. (Answers pass 26's question on companion risk-taking.) Taken by pass 29 (v7.52.0).
- 2026-11-13, addition to the bot complaint above: vary their strategy too, not always the same pattern. Taken by pass 29 (v7.52.0).
- 2026-11-13, addition to the bot complaint above: when an enemy is open to an execution, bots leave it to the player
  and do it themselves only if the player doesn't, at the end of the window. Bots should feel like an aid to the
  player, not a carry. Taken by pass 29 (v7.52.0).
- 2026-11-13, complaint (boss health): boss health is too large for most of them; relax it, Aleix's friends are new to
  the genre. Covers the per-player group scaling (v7.35.0, +50% health per extra player) and the health the loop picked
  for the new story bosses (Ostrey, the castellans, the Ringer, Hollis, Oswin, Agathe, the Kindling Tree, the King's
  Blade).
- 2026-11-13, correction to the boss health complaint above: withdrawn. The normal (non-Elden Ring) bosses' health,
  group scaling included, is right: keep it as it is. Only the Elden Ring bosses felt too tanky, and they are leaving
  the game soon, so no health change is needed.
- 2026-11-13, decision (relayed by the director from the grilling): remove the Elden Ring bosses and their levels (the
  whole old second road, the Lands Between) now, not later at the swap: "let's make them leave now ... so that the
  next loops build their own levels and bosses." The director records it in VISION.md and PLAN.md. Taken by pass 31
  (v7.54.0).
- 2026-11-13, follow-up to v7.52.0's bots (they now win 111 of 132 three-bot boss fights): weaken them a bit, but make
  them smarter about the game, their position, the situation and their health, so they stay alive longer. Read as:
  less damage and greed, so they win fewer fights on their own; better positioning and backing off to heal when hurt,
  so they die less and live longer. Taken by pass 32 (v7.55.0).
- 2026-11-13, decision (relayed by the director): nothing replaces the removed Lands bosses. The Boss Rush (The Calling,
  being renamed "Boss Rush") roster and the Arena boss lists become the story's own bosses only: Ashmere's five
  (Pillager Captain, Bell Warden, Giant Skeleton, Aldric, Antlered Hunger) plus chapters 7-14's (Ostrey, Hale and
  Harrow, the Ringer, Hollis, Oswin, Agathe, the Kindling Tree, the King's Blade). A story boss built on a Lands boss's
  moves keeps working as it is for now; each gets its own moveset in later passes. Taken by pass 31 (v7.54.0).
- 2026-11-13, complaint (render scale, relayed by the director): "It is crucial that the quality preset never gets a
  lower that 100% render scale setting, it looks incredibly bad, optimize it another way." The director found every
  preset's renderScale is 1, but maxPixelRatio caps Low at 1x and High at 1.5x (js/config.js ~393/397, applied in
  js/visuals.js ~1417), so on a scaled screen they draw below native resolution and get stretched. No preset, and no
  auto-quality step, may render below the screen's own resolution; the speed has to come from elsewhere. Taken by
  pass 33 (v7.56.0).
- 2026-11-13, correction to v7.55.0's bots: bots are normal players. They keep 100% of the player's stats and attacks
  (undo the 75% damage cut and any other stat handicap). The only things to tune are how smart they are and how they
  act in each situation. They should be more of a help and less of a carry through behaviour alone (leaving openings
  and executions to the human, supporting rather than leading), while still playing as individual players.
  Taken by pass 35 (v7.57.0).
- 2026-11-13, measurement (Fedora laptop, Lenovo V15 G5, integrated graphics, v7.56.0, Level 5 the Final Castle):
  Low holds a locked 60 fps most of the time; High runs at about 30-40 fps with the occasional stutter. This is the
  calibration point for `PLAN.md`'s Normal preset (Low and High merge into Normal, plus Ultra): Normal must hold 60 on
  this laptop, so it starts from Low's cost and takes back only the parts of High's look that fit in the budget. Ties
  the stand-in for integrated graphics to these numbers.
- 2026-11-13, correction by the loop chat to its own reading of the laptop entry above: ignore "starts from Low's cost
  and takes back only the parts of High's look". `VISION.md` and `PLAN.md` (Story track item 3) rule: Normal keeps every
  one of Ultra's effects, each toned down slightly and never switched off; lighting is baked everywhere, in every preset,
  in place of most real-time lights and shadows; never below 100% render scale. The laptop numbers (Low 60, High 30-40
  on the Final Castle) only calibrate the stand-in for integrated graphics; Normal must hold 60 on it.
- 2026-11-13, bot follow-up after playing v7.57.0: they are good now but wait too much; make them a bit more
  aggressive. And smarter about rolling: they sometimes roll when the attack's hitbox is nowhere near them, for example
  when they stand behind the boss. A bot rolls only when the swing can actually reach it. Taken by pass 38 (v7.58.0).
- 2026-11-13, after seeing pass 43's lobby (v7.63.0, `docs/scorecard/lobby-v2/`): yes, the title and the other menus
  follow this look (mode list over one big Start, the party as the other column, key hints that follow the device).
  The title taken by pass 49 (v7.71.0); Practice, options, pause and the end of run follow (PLAN.md Track B item 3).
- 2026-11-13, on pass 45's question (Kindling Tree 2,500 and King's Blade 3,000 below Agathe's 3,200): fine for now.
  Every boss's health gets adjusted once all the bosses are finished and reworked; until then don't spend passes on it.
- 2026-11-13, after playing the Regent Hollis (pass 44, v7.66.0): "a perfect example of a well built boss". A clear
  idea, a distinct character, a good model, clear attacks, fair attacks, cool effects, balanced, and ready to be pushed
  hard by Boss Rush. Hollis is the bar for every boss still to be redone (Oswin onward, then Ashmere's five), and for
  any second pass on Ostrey, Hale and Harrow and the Ringer.
- 2026-11-13: the wait between Boss Rush rounds goes back from 10 to 30 s (`CONFIG.blessings.pickTime`), and still
  skips as soon as everyone has chosen. This overrides PLAN.md's "10 s clock". Done by the loop chat in v7.67.0.
- 2026-11-13, after seeing pass 49's title (v7.71.0, `docs/scorecard/title-desktop.jpg`, `title-phone.jpg`): yes, it
  matches the mockup he chose. Practice, options, pause and the end of run follow the same style.
- 2026-11-13, after playing Mother Agathe (pass 48, v7.70.0): her mechanics are cool, especially the lightning
  strikes; keep them. Her model and weapon animations need polish: in several attacks the hook is held and rotated
  wrong. Fix the grip and the weapon's angle through every attack (check each tell and strike in the model lab and in
  the abbey), and polish the model (the backlog already notes her face reads as a mask). This is her second pass.
  Taken by pass 53 (v7.77.0).
- 2026-11-14, how a boss's final pass is judged (on top of `VISION.md`, `PLAN.md` track A item 2 and track B item 10,
  with the Regent Hollis as the bar). Three additions, for every boss redo and polish pass from now on:
  1. **Grip and angle in motion.** Every attack is checked from wind-up to recovery as a short clip or a frame strip,
     not one still pose: the weapon's angle and how the hand holds it, all through the swing. (Agathe's hook was held
     and turned wrong in several attacks and still frames didn't catch it.)
  2. **Blind side-by-side against Hollis.** A separate judge subagent sees the boss and Hollis unlabelled, scores both
     on Aleix's list (clear idea, distinct character, good model, clear and fair attacks, cool effects, balanced, ready
     for Boss Rush) and names the single biggest gap. Fix that gap, judge again.
  3. **Aleix is the last gate.** A boss is marked final only after Aleix has fought it. The bot measures balance; fun
     and whether the tells feel fair are his call. Until he has, the boss stays "awaiting Aleix" in `STATE.md`.
- 2026-11-14, the ability pick between Boss Rush fights: "Add a small pause after choosing the card so that the player
  can see what it does, and also view other cards, and make other card's info available to see by the player, because
  they might forget how they work, their triggers, and they might want to form synergies." So:
  1. After a card is chosen, the pick screen holds briefly: the chosen card shows what it does, and the other offered
     cards stay readable.
  2. Every ability the player holds can be looked up at any time (trigger, effect, rarity), so they can remember how
     each works and plan synergies.
  Taken by pass 70 (v7.93.0): a 2 s hold after the last pick (`CONFIG.abilities.pickHold`), the held list under the
  cards and in pause.
- 2026-11-14, **standing rule** for every ability (and blessing) description: "Simplify descriptions to the maximum
  aswell for abilities, and make that a rule". Each says only the trigger and the effect, in the fewest plain words
  ("Parry: a hound bites the boss."), with no flavour text and no restating what the card's name or rarity shows.
  Applies to the existing pool now and to every ability added later.
  Taken by pass 70 (v7.93.0): every text rewritten, capped in `js/validate.js` (9 words, 56 characters), AGENTS.md rule 10.
- 2026-11-14: "Very quickly remove the auto fullscreen". Done in v7.116.0 by the loop chat: the first click or key no
  longer enters fullscreen.
- 2026-11-14, asked whether passes may download the Sekiro and Stellar Blade reference clips again for the animation
  judge: "Yes, download them". Kept in `.scratch/`, never committed.

- 2026-11-16, Aleix: model change Opus 5.5 -> Astra; resume now with full authority. Astra runs audit repairs itself. Online first, offline only if unavailable. No new Story, level/enemy content, ability/crate systems, or boss/attack redesign. Approved repair plan: docs/audit-repairs.md. Stopped by Aleix the same day: the Astra run is over; the Friday pause and the plan stand again.

- 2026-11-20, Aleix's art style pick (PLAN item 4), from `docs/style/`: "Let's go with Cel-shaded anime!! It looks
  great!! This is the new style for the entire game!" So cel (`?style=cel`, `js/data/styles.js`) is the game's style:
  the Pillager Captain's model and effects are built in it (item 5), then player and bosses, enemies, levels.

- 2026-11-21, Aleix, on the cel style: "OMG cel shaded graphics are so good!"
- 2026-11-21, Aleix: "Keep in mind that some bosses still need to be reworked, not just restyled." So every boss through
  the system starts with an audit of its moveset against the bars (`docs/bosses/system.md` step 0): rework or restyle.

- 2026-12-03, Aleix, to the loop chat: "Yeah the iteration speed, efficiency, and quality are important"

- 2026-12-03, Aleix, Story look (PLAN S1, `docs/story/looks.jpg`): "Go with C, the bright and bold look"

- 2026-12-03, Aleix, on pass 202's clip (R1, cobalt cape): "Why the player blue though? I think it looks weird."

- 2026-12-03, Aleix, on pass 208's shifting arena (S3, `docs/scorecard/now/kit-shifts.mp4`): "About the first special arena effect, I like the idea but it is broken"

- 2026-12-03, Aleix, to the loop chat: "I am not going to be involved in the creation of the thing live, I will occasionally play the game myself at a random time, boot the story/boss rush, and if I find something I will tell you."

- 2026-12-03, Aleix, on pass 224's young pirate and Captain Brann (`docs/story/world/00-player.png`, `01-captain.png`): "They look decent, make them less realistic if it helps with a better overall character, and make sure the weapons are right."

- 2026-12-03, Aleix, on the weapon check: "When I say weapons, I mostly mean how they are held, how the character interacts with them, etc, not only about the sword model itself."

- 2026-12-03, Aleix, on the island order example: "It doesn't need to be exactly like this, I don't want the captain in a closed space, that was just an example, but this captain is better suited for an open space, maybe a dock, a market, etc..."

- 2026-12-03, Aleix, on placing bosses and foes: "That apies to all bosses and enemies, don't spam them randomly, be thoughtful."

- 2026-12-03, Aleix, after playing Corvel on v7.275.0: "there are a lot of issues, the character is too big compared to everything else, the pirate hat is too big and obnoxious, the shield is wrong angled. The level is way way way too bright, overexposed, visual glitches, etc, and right now it is just a reskin of the other level, the latest organic town ideas are not built right?"

- 2026-12-03, Aleix, on reviewing live: "I need the error to get fixed asap. Also, I need the playable level now, no more waiting, and I review while it keeps getting finished."

- 2026-12-03, Aleix, on balance after playing Corvel: "OMG the balancing is off haha. The enemies couldn't be any easier, they are flies, but I get to the boss, and since it has a lot of health and I only have 2 heals, it is too much. I suggest turning the heals all the way up, and reducing the mid checkpoints to 1 or 2 max, and make all enemies way harder overall, don't touch the boss."

- 2026-12-03, Aleix, refining the organic rule: "not everything needs to be organic, some squared things are fine, like a normal town"

- 2026-12-03, Aleix, exact balance numbers: "On checkpoint before the boss always, and only another one in the middle of the level. Also, 4 heals should be perfect."

- 2026-12-03, Aleix, on the main menu: "OMG the main menu is broken, when you hover one option, the text below moves everything."

- 2026-12-03, Aleix, on menu loading: "the render loading slows down the entire main menu for everything while loading, going back, etc, poorly built."

- 2026-12-04, Aleix, after one full play of Corvel on v7.290.0 (the list with checks: `docs/story/aleix-play-2026-12-04.md`; screenshot 1: `docs/story/aleix-play-2026-12-04-fx.png`): "Fixes:
  * Camera around corners gets cut and blocks visibility.
  * Brutes appearing animation is blocked by walls, and activates through walls, bad.
  * The player is just too op for the poor starter minions, and the walking between zones feels tedious, don't nerf the player, give the normal enemies a way higher minimum hp number. It is too easy to just spam attack and kill everyone.
  * Dashes to move faster to the next zone feel frustrating and underwhelming, it is the natural response to wanting to go faster, but they cut you short, figure out how to give the player what it desires while still not being OP, this applies to the entire game, the player should not be locked by frustrating things.
  * It can be confusing to know which way to go, streets don't really make 100% sense, and the player can get lost easily. DON'T JUST PLACE A GIANT ARROW. Investigate how games solve these issues, but the city itself feels nice to navigate, good job.
  * Enable lock-on to the archers aswell, same Y level as the player, not lock-on to balcony archers, but if the player walks to the balcony, it should lock-on. (not super strict y level, close angle)
  * Why tf do you tell the player to use the mouse to look around, when the intended way is to have both hands on the keyboard because of the "l" key which is "block/parrry"? Keep these keybinds, 2 hands on the keyboard.
  * The tutorial doesn't show mechanics properly. It doesn't teach the player what it needs to know for the later game, and the player probably never figures it out on its own. Avoid information overload.
  * Yeah the walks are too long, figure out a way to either make them faster, shorter, or distracting.
  * Let's revise how multiple enemy combats work, they overwhelm the player quick, and the tab key switches to pretty random enemies, the player never truly has the control, because when it is locked into 1 enemy, tab moves onto the closest enemy to the middle, and back and forth. I think the game should have less enemies but more powerful, more health, and difficult. (or have an auto-target switch to closest or some sort of thing that facilitates the multi enemy combat, figure it out).
  * Downward stairs glitch the camera, a lot of places also glitch the camera, look at souls gameplay and see how the camera facilitates movement.
  * First level has to be a bit easier.
  * HOLY SHIT THE FIRST LEVEL BOSS DOES TOO MUCH DAMAGE. Don't change the boss stats, they affect the boss rush, instead, use the 0,x damage multipliers. The first boss should be able to land 2-3 hits and leave the player at 1 strike health. I also think it has too much health.
  * These things: (screenshot 1) get left on the arena, these are the boss breaking visual effects, which are meant to be on his body, but they get separated at one point and stay there forever.
  * The boss attacks WAAAAY too frequently to be the first level, and the fire feels super unfair. I say remove the fire entirely or make it way slower damage and clear visual indicators, right now I only noticed because I looked at my health bar.
  * One particular forward thrust from the boss when I heal is super unfair, and does more than half my health.
  * The ship after the boss is good, but make it easier and simple to understand for the player where he is supposed to go. Also, why is everything locked behind a gate, with "the gate opens" or "the barricade falls"?? Most of them don't make sense really, the enemies are the roadblocks, and after defeating a boss, the ship animation should pop up, and smoothly transition the camera from the ship to the player's view, no cuts, smooth camera movement, same with all other animations. And the player's orientation should be orientated to the important thing, the objective, and a small glowing marker doesn't hurt.
  * The combat feels more janky now than what it used to feel, back when we had stamina, investigate why the combat feels worse to play today.
  * Yes, officially, the difference in difficulty for the first level is completely abismal. From one-shnotting 2 small minions, to a boss with infinite hp, burning ground, a one-shot hit when you heal, super frequent attacks, this cannot be.
  All of this is from a single level play session, imagine how many more things can be fixed, no more levels get built until we fix all of this."

- 2026-12-04, Aleix, correcting the first boss's damage (note 4 of `docs/story/aleix-play-2026-12-04.md`): "Actually the first boss should do less damage, not 2-3 hits, more like 4-5"

- 2026-12-04, Aleix, after the loop restarted: "There was too much brightness all over the map, icons, UI, and enemy glowing weapons were not easily visible, the darker style from before worked well for that, I think the world has to get a bit less contrasty and overexposed, still maintaining its cool style"
- 2026-12-04, Aleix: "Run more passes at the same time if you want, as long as it makes sense and they won't trip over each other, also, the laptop is open for testing! Make things load fast, 0 stutters in the entire game, menus, etc, and locked 60 fps on the laptop."
- 2026-12-04, Aleix: "We need to fix the combat overall, not the attacks themselves, probably yes aswell, but more importantly, the camera, feel, multiple enemies, kind of following what we started now with the multiple enemy groups. Sekiro is a good example to follow right?"
- 2026-12-04, Aleix: "Also, most of the streets are too small, and the camera gets awkward in tight spaces, so the levels have to be a bit more camera forgiving, or build a really good camera."
- 2026-12-04, Aleix: "The camera must keep showing the player and enemies clearly, even when tight, visual proof, videos"
- 2026-12-04, Aleix: "I would like your messages to me to be a bit shorter and more concise/simple, very easy to understand at a glance." And: "unless we get a perfect level 1, we don't build anything else for the story mode, all other levels will add friction for changes, and all of them will get built eventually with the full finished system."
- 2026-12-04, Aleix: "Sorry but some models got a massive downgrade, the antlered hunger used to be so cool and scary, now it looks chopped. The tree is terrible, and the modles look very basic and slop, make them scary like the old elden ring bosses used to look, I like the new ideas and styles a lot, but the execution is not there yet, let's do the bosses now aswell, one subagent per boss, full design and animations, attacks, and show me the final boss result."
- 2026-12-04, Aleix: "Player movement is also super important, I think it should go with the combat feel, because right now the player walk is exactly the same as when the game was just boxes."
- 2026-12-04, Aleix: "Also, the starting showcase animation can be removed, straight menu, super fast load."
- 2026-12-04, Aleix: "In general, all passes that take a bit too long should be optimized and made way faster and more resource eficient, without me telling you."
- 2026-12-04, Aleix: "Repeated attacks should be punished, enemies should not be dumb in the sense that they just let themselves get cooked."
- 2026-12-04, Aleix: "Right now, the lock-on is instant, bad, let's make it a smooth movement, to not disorient the player. Also, the combat still feels not refined."
- 2026-12-04, Aleix (clarifying): "Not combat sorry, most importantly movement., and also enemies in general and how the combat interacts with them."
- 2026-12-04, Aleix: "The camera is also a key point to movement, right now it makes it feel bad."
- 2026-12-04, Aleix (bug): "The deflect/parry counter should go to the enemy that you countered, not to the one the player is looking at."
- 2026-12-04, Aleix: "Yes, there is a weird camera/movement combo right now that makes every single aspect of the game frustrating, from moving, combat, etc. Also, the camera transitions back to the player are super good, also add a transition from the player to the thing at the start of each scene aswell. (when it makes sense)"
- 2026-12-04, Aleix (direction): "The part I like the most about the game are the bosses. The entire story level, enemies, and everything feels like filler. I want to keep it, improve it, but these are just my thoughts when playing the game."
- 2026-12-04, Aleix (decision): "But yes the changes you proposed are perfect! And overall bigger areas, not closed tight streets, and fewer more powerful and unique enemies that have some smaller versions of the boss attacks, for example 2 boss attacks get one enemy that uses them, another attack another enemy, etc." (Proposal he approved: level 1 = 3-4 named, unique, stronger foes with intro shots, the level as the road to its boss, each fight teaching what the boss needs; cut trash mobs and filler streets.)
- 2026-12-04, Aleix: "Also while you are at it, improve the bosses attacks and animations, you can freely change things, just make them play good and look/feel even better." (Loop: each boss's second pass covers attacks and animations as well as the model, one boss per pass, as slots free up.)
- 2026-12-04, Aleix: "I am talking changing moves if you want, different better attacks that fit." (Boss passes may redesign the moveset itself, not only polish.)
- 2026-12-04, Aleix (direction, overnight and on until he says stop): "Essentially we want levels to feel bigger and more spectacular, less tight, less enemies, stronger special enemies all over the level, no small fry, every single enemy is a smaller boss or special enemy. Keep the levels interesting, but way bigger playable zones. Over tonight, you will recreate the entire level 1 (the first island we have been woking on all day). You will make it bigger, spectacular, special, enemies that make sense, no small enemy, only the special ones, still allowing multiple enemy combats. Also, one more thing I want to mention, I don't like how fast the combat system is. Rework the entire combat system to make it make sense, there are lots of wrong things currently, you have full authority to change anything you want about it. Understood? Apply all of this, write it as the rules/plan/whatever, and spend all night (and tomorrow too, until I tell you to stop basically) working on this. You can always make it better, I believe in you."
- 2026-12-04, Aleix: "Let's do a grilling session aswell right now"
- 2026-12-04, Aleix (grilling round 1 answers): "Q1 Yes [combat slower, Elden Ring weight] / Q2 Yes, but stamina feels wrong, figure out a way to make the attacks committing enough to feel weight and make the player question their actions. / Q3 Yes, bigger world, not empty and boring though, I'm warning you. Maybe some form of faster travel works well for the game, you figure out what works, the current sprint is not intuitive for a new player. / Q4 Sure, but less solo duels overall, double fights should be common. / Q5 Yes, and the overall experience is nice. / Q6 Rebuild the tutorial, make it one static small arena, and teach everything with dummies, make sure the player performs the key action for each step. / Q7 At most 3, and only about once per level right? The most common should be 1-2, about the same chance for 1 and 2, and then maximum a single or two 3 enemy encounters, depending on the map. / Also, experiment with the attacks, all bosses can feel like the same type of attacks, and spamming special enemies that just have the same attacks over and over again can feel boring, rework the bosses attacks heavily. Also, few special enemy types, and repeat them, we don't want 12 different models per level, we want very few but well executed, and they take from the boss."
- 2026-12-04, Aleix: "Make combat responsive though, don't force the player to a slow locked recovery, and allow input queuing, so if they desperately want to block/dash after an attack they can."
- 2026-12-04, Aleix (grilling round 2): "Q8 I am thinking: 2 special enemy types (across some battles), then 1 more special elite enemy, then repeat the 2 special enemy types (fewer battles than the first stage), then the boss. So essentially the first level plays more like small enemies, miniboss, more small enemies per battle, boss. / Q9 Once you get a checkpoint (automatic) your health fills up, heals fill up, and all previous enemies stay dead, the later ones keep respawning when you die and go back to the checkpoint, until you achieve a later checkpoint. Always a checkpoint before the boss. / Q10 Sure, you choose what you want [Brann on his ship at sunset] / Q11 Yes, and the game fully prepared for me to play."
- 2026-12-05, Aleix: "Later on, for later levels, each one gets progressively longer, and I think a good rule to keep is a least each island should have more enemies than the last (or last tier, if we go with the 3 unlocked islands and the player chooses, but linearity feels better unless we do that system really well."
- 2026-12-05, Aleix: "Quit the shortcuts, remove that idea from your plan, it just confuses, this is now a linear game."
- 2026-12-05, Aleix: one main session, quiet orchestrators; misrouted messages auto-move once (from ryanvogel's main-session workflow post). "This should be applied to the global iterate skill and loop"
- 2026-12-05, Aleix (via Main): "All camera transitions should move from the player, smoothly, and return to the player, smoothly."
- 2026-12-05, Aleix: "When tomorrow I wake up and have the first island fully built, I will play it, and after sending you a big paragraph of fixes and improvements, I will probably allow the rest of the levels to be built. It is important that each island feels special, unique, and don't be afraid to change the formula, this island 1 is the most stereotypical island a bit on purpose. Go crazy with style for the other islands, go crazy with enemies, boss, etc. I believe in you. (but those later levels start tomorrow)."
- 2026-12-05, Aleix: "You have to be critic and the responsible agent for these new islands." (The loop chat owns the islands' quality: it reviews each sheet against the rules and sends weak ones back before Aleix sees them.)
- 2026-12-05, Aleix: "Oh yeah I didn't think about that, enemies doing more than just hit, the shields actually block and punish the player for example, and way more crazy stuff the loop can build for other enemies!"
- 2026-12-05, Aleix: "Combat camera feels weird, it keeps going sideways, which is kind of okay, but at the same time no. The solution is not to have a straight camera, just pass the camera feel issue."
- 2026-12-05, Aleix: "And overall camera smoothness, no harsh movements"
- 2026-12-05, Aleix: "Also, the camera fix can be more than just that, also the distance, zoom, height, angle, cop famous games"
- 2026-12-05, Aleix: "Also the run mechanic is kind of broken, doesn't feel nice."
- 2026-12-05, Aleix: "Also, WASD movement feels too wrong, because the camera also moves to where the player is running, make it better."
- 2026-12-05, Aleix: "NOO, the game is meant to be played with 2 hands on the keyboard" (no mouse: camera and controls must work keyboard-only)
- 2026-12-05, Aleix: "The movement feels too robotic with wasd"
