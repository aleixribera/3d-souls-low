# Vision

What Combat Arena 3D is, in Aleix's words. This file wins over everything else in the folder; it changes only with Aleix's OK.

## What binds

- Aleix's words are the truth: this file, his feedback in `.claude/feedback.md`, and his answers recorded in
  `PLAN.md`. Everything else agents wrote (`AGENTS.md`, the story file, docs, notes, earlier code) is a draft,
  not a rule. When his words disagree, the newest wins; this file is kept current, so an older feedback entry it has
  replaced no longer binds (on 2026-12-05 he asked for every assumption to be vetted, keeping only the essential).
- **Hard rule: no fixed limits.** Counts, sizes and recipes (foes per fight or per island, checkpoints, foe kinds,
  tries, timings, reused attacks) are guides, never caps or quotas: whoever builds it sizes each to what the island, fight or
  boss needs and says why in a `Call:` line. Only the goals bind. Why: in the 2026-12-05 vetting Aleix turned every
  fixed limit into freedom (foe growth a trend, lanterns as many as needed, no re-skin rule), then: "Do you notice a
  trend in those answers? Make it a hard rule." A number met in a doc is a starting point.
- Agents may change key parts of the game from the ground up (enemies, bosses, levels, systems) as long as the result
  follows this vision.
- An agent has full authority over whatever it works on: enemy and boss balance, numbers, timing windows, attack
  frequency, anything. Weak foundations get fixed or rebuilt, never built on.
- Ideas and plans from Aleix are references, not orders (Aleix, 2026-12-05: "Everything we write are
  references, the loop then chooses what's best in each case always, changes our ideas and preplanning, etc, changes
  enemies, bosses if it needs to, dynamics, new mechanics"). Whoever builds picks what is best each time and says why in a
  `Call:` line. A new mechanic is welcome; one that reaches shared systems (combat, camera, the player) is proved on
  every built level and in Boss Rush before it ships ("these can affect other levels so we should be a bit careful").
  The rules in this file still hold.

## The bar

Top-tier production: AAA quality in the gameplay and mechanics (Aleix, 2026-12-03), meaning the fights, foes,
bosses, levels, animation, feel and polish. Not in the graphics: they stay simple, cel-shaded with baked lighting,
easy to run on a toaster. Fun and challenging, with the rush that makes players want to keep coming back. The end
result must be excellent.

## The game

An action game in the browser with Souls-like bosses, that Aleix plays with his friends, who are new to the genre. Its main event is the Open World; Story and Boss Rush, built
before it, remain as test beds.

- **The Open World is the game** (Aleix, 2026-12-07 grilling; 2026-12-08, picking "Open World is the game"): one huge
  streamed sea of islands with Shadow of War's mechanics in a One Piece spirit, its islands mostly made from a seed and
  a recipe. Its decisions, quoted, are in `docs/open-world/PLAN.md` and bind like this file; its finish line is
  `docs/open-world/finish-line.md`. Story, Boss Rush and Practice below are now test beds for foes and bosses, kept
  working, not polished. Where an older line below is about Story or Boss Rush (no levelling; Boss Rush the only mode
  played together), it holds for those modes only: the Open World has levels, skill trees and gear, and friends join a
  world. Everything else here (the world, the feel, the bar, the look, music, speed, controls) holds for the Open World.
  Nothing waits on Aleix: "a playable build is never a stopping point"; he plays when he wants and his notes steer.
- **The world** (Aleix, 2026-12-03): "less castle/souls and more pirate/one piece". The whole world feels like
  islands and pirates, but not everyone is a pirate and not every town is a pirate town: each island has its own
  style, coherent inside, varied from the next. The Souls gameplay stays; the Souls look goes (no gothic castles,
  undead or gloom). Since 2026-12-05 the gameplay of combat and movement is the Batman Arkham games' core, ours in
  weapons and world ("Make all combat and movement feel more like Batman ... don't stop until the movement and combat
  are the same"); the Souls part that stays is the bosses' challenge, each attack with its own tell. Any rule that
  stands in the way of that feel may go ("Take all the freedom you want, skip preestablished rules, to achieve similar
  combat and feel to Shadow of War", 2026-12-05 night; 2026-12-06: "I want you to do another full combat and camera
  pass, getting closer to Middle Earth Shadow of War. You have full control over what stays and what drops. Remember,
  some established systems might be wrong, and reworking them is fine."; 2026-12-07: "Let's make this game's combat
  exactly like Middle Earth Shadow of War. Same keybinds, same attacks and special attacks, same mechanics." + "Make the
  game progressively more similar to Middle Earth Shadow of War with the One Piece world with each pass. Everything, you
  can change all systems built, but keep the direction we have right now, the world, the levels, but you can change
  anything you want about the game feel and systems to make it more Middle Earth."). The player is a young pirate, in both modes. His coat stays brown (Aleix, 2026-12-03, on the card's blue: "Keep the current brownish color"); he stands to
  scale with the world, his hat modest (Aleix, on his first play: "the character is too big
  compared to everything else, the pirate hat is too big and obnoxious"), and he carries no shield (Aleix,
  2026-12-05: "Remove the shield from the player, refine its animations"). Every boss gets a new look made for this world (a
  new model, big almost always, only a few human-size: "bosses should be big almost always ... big bosses are cool"), and its island is built around that look. Each boss's attacks show its island, and each island's foes fight in a
  way of their own (Aleix, 2026-12-03: "give each boss attacks that represent the island and unique enemies with
  unique combat"): each boss gets the moveset its idea needs; reusing an old attack is allowed, never the goal
  (Aleix, 2026-12-05, dropping the re-skin rule). The absurdity and excitement of One Piece, never its look.
- **Story** (Aleix, 2026-12-03). The Story built before is a past failed project: nothing in it carries over by
  default. Each boss gets the level it deserves, the island it rules, Gemini included: one level per boss, after a quick
  level 0, a tutorial island that can be skipped in-game straight to the first real level. Level 0 teaches what
  the later game needs, one thing at a time (Aleix, 2026-12-04: "It doesn't teach the player what it needs to know
  for the later game ... Avoid information overload"). An "island" is any place at sea (Aleix, 2026-12-03):
  beaches and jungle, an artificial island built of stone, a floating island of ships, or no island at all, a fight out at sea against a sea monster or a pirate crew. Islands differ in size and shape, and each has things of
  its own, never a reskin of another (Aleix, 2026-12-03: "future islands can be bigger, smaller, different shapes,
  each one will have its own unique things, not just a reskin"). The island list is a draft: a better idea wins
  (Aleix, 2026-12-05: "if the loop thinks a pancake island is way cooler than the one it was supposed to build, let
  it build the pancake island"), with a `Call:` line. Nothing old steers a new island: old levels, old foes, old
  references and drafts that are not the new world are removed, not left to copy ("clean everything that can
  influence future islands, all references, old levels, old enemies, etc").
  Islands tend to grow: later islands usually have more foes in all (Aleix, 2026-12-05: "each island gets bigger than
  the last in terms of total enemies"), a trend, not a rule: an island whose idea wants fewer may have fewer, with a
  `Call:` line (Aleix, 2026-12-05 vetting). The number of foe kinds has no link to that count: it falls out of each island's
  design, is the builder's pick and changes while the island is built ("Clear distinction: More enemies, correct. NOT
  MORE ENEMY TYPES ... the 12th island might have 7873425 enemies, and only 2 enemy types, and the first island
  might have 3 enemies with 3 enemy types, that's fine"). Combat and bosses come first; the story is secondary and never forced, told the way an action anime tells it.
  - The same player combat as Boss Rush.
  - Bosses are villains with big personalities. The key ones are met early, in a scene that makes the player want to
    go and beat them; others are found and beaten within their own level, as most villains in a long anime are.
  - **Linear Story, straight into the next level** (Aleix, 2026-12-06, replacing the old helm/island-choice chart:
    "I don't really like the end of the level after beating a boss, there should always be a straight up cinematic and
    to the next level, start loading it lazily as soon as the boss falls, and no island choice, linear story, and we
    need more future island foreshadowing inside the other levels, and more enemy variety between islands."): when a
    boss falls, start lazily preloading the next level immediately while a short victory/transition cinematic plays
    straight into the next island — no helm chart, no island picker, no post-boss walk-back. Earlier levels plant clear
    foreshadowing of future islands and bosses, and enemy rosters vary strongly from island to island.
  - Levels are simple, arcade and built for combat. Most fights are out in the open, under the sky (Aleix,
    2026-12-03: "I don't want all fights to be closed spaces, in fact, I think most of them should be out in the
    open"): a square, a quay, a beach, a deck, the rooftops, each shaped by what stands in it to make the fight fun,
    never a bare field. No fight is a bare, perfect shape (Aleix, 2026-12-03: "Don't make everything squary, all combat
    arenas currently are squares and perfect shapes", then "it can be squared sometimes, but the thing is, even a
    squared market, has different streets, different symmetry, different environment items, not all perfectly
    squared"): its ground takes the shape of the place, a coastline, a quay that bends, and where the place is square,
    as a market can be, streets leave it at uneven places, its sides differ and stalls, crates and houses break it up.
    Boss Rush's arenas included. Nor are an island's places set in a row (Aleix: "the rooms are too 'straight' one
    after another, same orientation, and all in a kind of grid"): the way across it winds, turns and climbs, and each
    place sits at its own angle, as a real town or coast would ("what we want is a bit more organic world"). Not everything is organic: a town
    can have straight streets, square blocks and a square plaza like a normal town (Aleix: "not everything needs to be
    organic, some squared things are fine, like a normal town"); never a bare, symmetric box or a grid of the same
    places in a row. A closed space only where the island calls for one ("a fight in the beach, then in the town
    centre, and then maybe at a closed palace is what we want"). Each level is one coherent place: the island is
    sketched whole first, and its fights are placed where they belong in it, never designed apart and joined up
    (Aleix: "it builds a coherent island sketch first, and places the encounters in coherent places"). Every boss
    fights where it suits who it is, and every foe stands where it makes sense (Aleix: "this captain is better suited
    for an open space, maybe a dock, a market ... That applies to all bosses and enemies, don't spam them randomly, be
    thoughtful"). An arena is as big as its boss and its fight call for, from a cramped room to the inside of a huge
    volcano (Aleix, 2026-12-03: "don't be afraid to have larger arenas for the bosses, or smaller arenas, for example,
    a DS1 boss is famous for its small room, while another one is famous and it is inside a huge volcano").
    Foes are the roadblocks, never a gate the place doesn't explain (Aleix, 2026-12-04: "why is everything locked
    behind a gate, with 'the gate opens' or 'the barricade falls'?? Most of them don't make sense really, the
    enemies are the roadblocks"). The way on reads from the place itself, never a giant arrow ("DON'T JUST PLACE A
    GIANT ARROW. Investigate how games solve these issues"); a small glowing marker on an objective is fine. Walks
    between fights are short, quick or have something on them ("the walks are too long, figure out a way to
    either make them faster, shorter, or distracting").
    Mechanics keep coming back and combine, several per arena: arenas that change mid-fight (Devil May Cry), things
    to grab and use (God of War), rooftops and fighting in the air (Sekiro), traps that hurt foes too (Hades), moving
    ground, ropes. New player moves and new foe mechanics are welcome experiments.
  - Foes are designed for this combat, with personality, many absurd and comic to break the seriousness (One
    Piece's feel, never copied). Each island has its own; pirate crews turn up across the world. Ambushes happen: stronger foes
    cut through the weak ones, then come for you.
  - Foes and bosses are wildly different from each other, never the boss recipe of more health and attacks (Aleix,
    2026-12-05: "Some should have crazy movement, fast, side to side, etc, various wildly different enemies as a
    whole, not just our recipe that works for bosses (same goes for bosses, not just big tanky bosses with just
    their attacks, innovate, think outside the box, try cool shit out, take inspiration from hundreds of games").
    Every level has a miniboss, some two ("I really like the idea of the miniboss in each level. Future levels can
    even have 2! Really go wild with the enemies"). A miniboss's health bar always appears at the top of the screen,
    same as a boss, even when other enemies are around (Aleix, 2026-12-06: "Miniboss health bar should always appear on
    top, same as boss, even when other enemies are around"). Each foe stands where it makes sense and never hides another in
    a scene shot, and enemies are always visible from very far away (Aleix, 2026-12-06: "Increase enemy draw distance,
    enemies should always be visible from very far away"). A foe holds its ground with attacks, danger, blocks and parries, never by stepping just out of reach
    (Aleix, 2026-12-05: "they should push you back through attacks, danger, them parrying, blocking, not by moving
    centimeters out").
  - Hard but fair: challenging and rewarding, harder level by level, the foes more varied; never a setback that makes
    the player want to quit. Foes are a real threat on the way, not flies, and the boss is the peak (Aleix,
    2026-12-03, after his first play of Corvel: "The enemies couldn't be any easier, they are flies"). The climb from
    the first foe to the boss is smooth, never a jump from easy foes to a crushing boss (2026-12-04: "this cannot
    be"): the special foes are tough, among a weaker crowd (freeflow); "don't nerf the player". The first level is a
    bit easier and its boss forgiving: a new player survives a good few of his blows (Aleix asked for a gentler first
    boss, 2026-12-04; the exact count changes as combat changes, 2026-12-05). Story tunes a boss with
    its own multipliers, never the boss's stats, which Boss Rush shares ("Don't change the boss stats, they affect
    the boss rush, instead, use the 0,x damage multipliers"). Nothing hurts the player unseen (on the fire: "right
    now I only noticed because I looked at my health bar").
  - Checkpoints are lanterns the player sees and lights, and nothing heals by magic (Aleix, 2026-12-05: "health
    magically restores to full and heals aswell. Let's make it no magic"). Lanterns are never F-interactable: once
    the player beats that zone's enemies and naturally goes to the lantern, a short animation and cutscene light it
    automatically (Aleix, 2026-12-06: "Make the lanterns not interactible with f, but an amination and cutscene
    auto-happens when the player beats that zones's enemies and he would naturally go to the lantern."), with the kneel
    happening during the cutscene itself so the player moves freely as soon as the cutscene ends (Aleix, 2026-12-06:
    "For the lamp animation, it is too long counting the kneel, the character should kneel while the cutscene is
    playing, and when it ends, the player moves freely again."). One always
    right before the boss ("On checkpoint before the boss always"); the rest where a death would cost too much
    walking, usually one mid-level, more on a big island (Aleix, 2026-12-05 vetting: as many as needed). Each on the
    path, seen from afar, hard to skip; the first one gets a short scene and an in-game lesson. A lantern refills
    health at a checkpoint. No manual flasks: in combat, health comes back by fighting ("a heal-by-fighting system
    would be good, not just waiting, breaking the flow"), with rally, takedowns, and boss stun openings keeping boss
    fights fair ("Bosses are too hard compared to everything else, I cannot keep up with only the passive heal, solve
    that", 2026-12-05 night); natural health regeneration drips health back very slowly even while enemies are targeting
    you, pausing only when you attack or take damage and resuming after a quiet spell without engaging (Aleix,
    2026-12-06: "We should make the auto-heal work even when on combat, but paused when attacking or taking damage, and
    it resumes after 6 seconds of not combat, but an enemy engaged should not matter. The heal should be much slower
    always, and we get this feeling of health dripping up even when enemies are targeting us as long as we don't
    engage.").
    Design: `docs/combat-freeflow.md`.
  - No end-of-level result/rank scorecard: beating a level's boss goes straight into the transition cinematic and next
    island (Aleix, 2026-12-07, replacing the old S-to-D rank card: "Remove the end level \"S\" or \"B\" score card,
    straight to the cinematic and next island").
  - Progression is the player's own skill and a very small set of hand-crafted permanent Story abilities, fewer than
    four, unlocked by playing the Story, apart from Boss Rush's run abilities. No levelling, no stat sheet.
  - Built for one player; friends can join from Story's own menu (simple, not bloated) as the player's crew, and
    nothing changes when they do, as in Boss Rush.
- **Boss Rush**, with friends, the lobby's default, and alone offline, with no server (Aleix, 2026-11-14). It is the
  only mode played together, with its Weekly run on the week's seed. It has to play well and be fun and challenging. An endless run of
  bosses, balanced for one player: every number is tuned for a player alone, and nothing changes when friends join;
  the lobby stays the default, and Boss Rush alone shows when the lobby can't be reached, or through a hidden button
  (Aleix, 2026-11-21). The first fights bring the easier bosses, then the whole roster opens up, and they get harder fight after
  fight, their modifiers shown on screen. Difficulty grows exponentially with the fights won, but subtly: fairly easy
  at first, slowly more challenging for a good while, until it becomes genuinely impossible. It depends only on how
  far the run has got, never on team size: no enemy or boss gets stronger because more players (or newer players)
  joined. Between fights, blessings: common ones are small; rare ones are exciting (skills,
  passives, things that change the fight, maybe a companion). Like a true roguelike, an ability offered again can be
  taken to upgrade it, level by level, so a run builds up. Upgrades happen inside the game, during the run, not in a
  menu between runs. It's multiplayer, so one player's abilities don't affect the other players too much: no
  slowing, moving, linking or taking over a teammate's fight. Players stack strong abilities, and the difficulty curve is
  balanced with that in mind. Playing earns levels; each level gives a crate, opened
  on the end-of-run screen, and each crate unlocks one ability you don't own yet (Aleix, 2026-11-20). A new player
  starts with a small starter set; the starter set's count per rarity is the minimum each player keeps active. From a
  panel in the lobby (and Boss Rush alone's start), without leaving it, each player picks which of their abilities are
  active; it locks while a run is on. No cosmetics, no collectibles, no money and no shop: menus are not where the game
  is played. Each boss fights in its own arena, the one from its Story level, its mechanics included (Aleix,
  2026-12-03).
- **The crates** must be addictive: players play again just to open the next one. Opening one is a roll, like the old
  CS case opening (a strip of rewards spinning past and slowing onto one). One ability per crate, never a duplicate, shown with its
  name, card and everything it does. The crates look great: cool animations, cool effects, all of it.
- **Practice**: one small, fast mode to fight any enemy or boss (one or several, or bosses against each other) or start
  any level. Aleix uses it to test.

## How it should feel

- **Anime action, not slow Souls action.** This is the feel of the whole game, not one feature. Fast and flashy:
  the player moves and strikes like an anime fighter (quick, sharp key poses, trails and afterimages, hits that land
  with weight), and abilities are a central part of the combat, each a technique with its own big moment. The target,
  in Aleix's words after a run: "I felt like an anime character directing abilities and coordinating to kill the
  boss, while the boss also tried to catch me off guard." The bosses are the other half of that duel: spectacular,
  fast and cunning, but always fair, their danger in combos rather than any single unreadable attack. The feel only,
  never a show's names, characters, symbols or looks.
- **Middle-earth: Shadow of War exact combat & keybinds** (Aleix, 2026-12-07: "Let's make this game's combat exactly
  like Middle Earth Shadow of War. Same keybinds, same attacks and special attacks, same mechanics."): our pirate world
  and weapons, running on Shadow of War's exact melee combat kit, keybinds, special attacks, and mechanics (PC KB+M
  defaults + matching SoW controller layout, keeping keyboard-only `J`/`L` aliases intact):
  - `LMB` (`X`/Square): Sword Strike — magnetic freeflow zip between foes, building Hitstreak and **Might** meter.
  - `RMB` (`Y`/Triangle): Counter — instant blue-sign counter (cancels mid-strike), multi-counter, timed perfect/fatal counter.
  - `Space` (`A`/Cross): Dodge / Vault-over — roll away or vault over a foe's back to flank/stagger; hold to sprint/climb.
  - `E` (`B`/Circle): Stun + Flurry — daze a foe and follow with rapid `LMB` flurry strikes ending in a knockdown.
  - `F` (`Y+B`): Execution — spends full Might for a cinematic heavy finisher (kills crowd foes, heavy chunk on bosses/minibosses).
  - `G` (`X+A`): AoE Might Blast (Elven Light equivalent) — spends full Might for an area shockwave stun/knockback around the player.
  - `Shift + LMB` (`RT+X`): Ground Execution — fast heavy finisher on a knocked-down foe.
  - One colour language: EVERY blue (counterable) and EVERY red (unblockable/dodge) attack — crowd foes, minibosses,
    AND every boss — shows the overhead indicator (Aleix, 2026-12-06). Tutorial island & HUD teach these exact SoW controls.
- **Manageable for friends playing for the first time, on a laptop.**
- **Controller first, built for a PC** (Aleix, 2026-12-08: "Make the game controller first, PS4 or XBOX, and built for a
  PC, with keyboard and mouse also working like in Shadow of War, drop every other thing (phone)"). A PS4 or Xbox pad
  plays everything with Shadow of War's layout, every word on screen names the buttons of the pad in use, and the menus
  work with it; keyboard and mouse play the same game as Shadow of War's PC keys. No phone version (it replaced
  "fully playable on the phone", 2026-11-21).
- **Fair but challenging.** Every attack, the fast ones included, shows clearly that it's coming and can be dodged on
  its tell. Nothing hits without warning. Each of a boss's attacks has its own wind-up, so players rarely mistake one
  attack for another.
- **The player is in control.** Nothing holds the player back for no reason (Aleix, 2026-12-04, on dashes that cut
  you short: "figure out how to give the player what it desires while still not being OP, this applies to the
  entire game, the player should not be locked by frustrating things"). There is no lock-on: the player pushes toward
  the foe he wants and the attack zips him there ("the tab key switches to pretty random enemies, the player never
  truly has the control"; on removing lock-on, 2026-12-05: "YES. Biggest change probably").
- **Keyboard alone, or keyboard and mouse, both always on** (Aleix, 2026-12-05: ""J" is LMB and "L" is RMB ... This
  also allows the player to move the camera, keep both systems working always"). The game is taught and fully playable
  with two hands on the keyboard (2026-12-04: "Keep these keybinds, 2 hands on the keyboard"), the camera turning
  itself; with a mouse, its buttons attack and counter and it turns the camera, the automatic camera easing back when
  it rests. Neither is ever required. A controller is as well supported, in the layout of the Batman and Shadow of War
  games ("controller should be very well supported, copy Batman and Shadow of War inputs").
- **A camera that never fights the player,** as in the Souls games: never cut off around corners, on stairs or in
  tight places (Aleix, 2026-12-04: "look at souls gameplay and see how the camera facilitates movement"). Every
  scene glides back to the play camera with no cut and leaves the player facing the objective ("smoothly
  transition the camera from the ship to the player's view, no cuts, smooth camera movement, same with all other
  animations"). Every camera move away from the player glides out from him and glides back to him, never a cut
  (Aleix, 2026-12-05: "All camera transitions should move from the player, smoothly, and return to the player,
  smoothly"). On the keyboard alone the player never turns the camera ("the player will never
  rotate the camera by themselves"): it turns itself, smoothly, to sit behind where he runs, straightens up when he
  runs sideways, frames the whole crowd in a fight and comes close for one foe, holds still on a quick sidestep ("I
  also don't like how the current camera always tends to turn as soon as you move left, even if you wanted to keep
  looking straight"), straightens to where he faces when he stops or turns ("it should straighten to where the character
  is looking as well", 2026-12-05), faces the way on after a fight, and never shakes ("the camera should be smooth
  remember").
- **Spectacular bosses.** Each boss is its own idea, with its own meaning and backstory, its own moveset, big effects
  and high-quality animation. No two bosses share attacks. Big effects on impacts, signature moments and phase
  changes; during a wind-up nothing covers the boss's body or weapon (Aleix, 2026-11-20).
- **One art style for the whole game:** cel-shaded anime (Aleix's pick, 2026-11-20), moving toward a
  bolder, more colourful look with more contrast, in the spirit of One Piece and never its look, its mood darkened
  island by island — dusk, storm-light, moonlight, ash (Aleix, 2026-12-09: "far more dark and obscure, not that
  family-friendy"; this retires the 2026-12-03 line "not everything dark and moody, without going too far"), while
  the look stays cel-shaded and readable, icons and glowing weapons never lost in it. The look is **Bright and Bold** (Aleix's pick from five
  style boards, 2026-12-03: "I am decided"): look C carried out to sea, noon sun, full colour, the game's own ink and
  light bands (`docs/style/board-1-boardc.jpg`). Bright means bold colour, never blown-out light (Aleix, 2026-12-03,
  on Corvel: "way way way too bright, overexposed"), nor so much contrast that icons, the UI or a foe's glowing
  weapon get lost (Aleix, 2026-12-04: "There was too much brightness all over the map, icons, UI, and enemy
  glowing weapons were not easily visible, the darker style from before worked well for that, I think the world
  has to get a bit less contrasty and overexposed, still maintaining its cool style").
- **Exceptional models,** the bosses most of all: the best art direction. Characters are simple to see and
  understand (Aleix, 2026-12-03: "all enemies tend to have a lot more important details that look wrong when the
  models are built. Let's make the characters simpler to see and understand so that it doesn't look bad"): a clear
  silhouette, a few big bold shapes and colour areas, one or two signature details that read at the game's camera,
  stylised hands and faces, nothing fiddly that can come out wrong. Simple, never crude: every figure looks sculpted
  and finished, concept sheets included, with smooth forms, never low-poly facets, flat slabs or perfect primitive
  shapes (Aleix, on a block-out: "low-poly shape, flat surfaces, perfectly round polygons, feels weird").
- **Smooth animation.** No hard edges: motion follows smooth curves with real-world acceleration and easing.
- **Weapons behave like weapons** (Aleix, 2026-12-03: "Weapons play a big role for enemies, make them behave
  correctly"): held with the right grip, swung by the arm, at the right angle through every attack, striking where
  they are seen.
- **The story is secondary, never forced** (Aleix, 2026-12-03). Short, epic, dynamic cutscenes are allowed: a
  villain's entrance, an ambush, a taunt; each skippable after its first viewing. Few, saved for moments that earn
  one (Aleix, 2026-12-05: "Don't spam cutscenes everywhere"): play is never stopped for a shot it doesn't need. No opening showcase: the game
  starts straight at the menu (Aleix, 2026-12-04: "the starting showcase animation can be removed, straight menu,
  super fast load").
- **Learn from the best.** Take what works and what is acclaimed in popular, praised games (the Batman Arkham
  games and Shadow of War for combat and camera; Dark Souls 1-3, Bloodborne, Sekiro, Lies of P, Elden Ring for
  bosses; and others): attack patterns, combos, boss and level design, UI. Build our
  own version of the core idea. Ideas and mechanics only (the Souls gameplay), never their names, characters, looks
  or story.
- **The UI** fits the game's tone, is easy to use and looks great. Plain English in menus, the HUD and end screens.
  The FPS counter shows by default, for everyone, existing saves included; Options can hide it (Aleix, 2026-12-05:
  "Always show the FPS counter by default").
  The menus are fresh and bright and show what the game is about, drawn live from the game's own models, so a new
  model shows there with no work on the menu (Aleix, 2026-12-03).
- **Personalized music for every level and every boss — ONLY 1 song per level** (Aleix, 2026-12-06: "1 ndividual
  epic/suspense/calm song for each level, then one more epic and with more rhythm boss music for each boss.
  Personalized, so 1 music per level, and 1 music per boss." + "Inside a level the music changed 4 times, this can't
  be. ONLY 1 SONG PER LEVEL. The boss has ITS OWN SONG. Maybe for the miniboss you can try with a more
  exciting/suspenseful rhythm, but keep it similar to the level's song, check all levels."): every built Story level
  plays its ONE bespoke level track continuously across the whole level (exploration and normal fights — never swapping
  tracks mid-level for zones or combat!), switching only to the boss's own bespoke, more epic, higher-rhythm boss track
  for the boss fight (optional subtle rhythm/intensity lift for minibosses that stays clearly the same level song,
  never a different song), lanterns/lamps never touch or reset the music (only a lamp sound effect; Aleix, 2026-12-07:
  "Error, the music is resetting on lamps? Lamps shouldn't affect music, nothing, music keeps playing normally, lamps
  can have a sound effect."), and all music transitions crossfade smoothly with zero abrupt cuts (Aleix, 2026-12-07:
  "Also make all music transitions way smoother.").
- **Smooth on integrated graphics:** at least 60 fps on the Normal preset, locked on the Fedora laptop, with no
  stutter anywhere and fast loads (Aleix, 2026-12-04: "Make things load fast, 0 stutters in the entire game, menus, etc, and locked 60 fps on the laptop."). One preset, Normal, for everyone (Aleix, 2026-12-05: "Make normal the only quality
  preset available, and it should run at a locked 60 fps on the laptop"); Ultra and the preset menu go. Models may be as detailed as they need to be within that. No preset ever renders below 100% render
  scale (CSS pixels; sharpness capped at 2x on phones, Aleix 2026-11-21) (it looks terrible): find the speed elsewhere. Normal keeps the best of Ultra's effects, tuned so
  they hold 60 fps on the laptop. Lighting is baked for everything: levels, boss arenas,
  Boss Rush. Normal must look very nice too, while being super cheap to run.

## Rules

- Every character is a real Blender model, with no stock-AI UI (Aleix's `~/.claude/CLAUDE.md`). Textures, concept art and animation may use free tools; the agent is responsible for the final result.
- A new model or boss is seen working in a preview, standing and through every attack, and judged on whether it will
  work in the game.
- Everything is original. The Elden Ring bosses and the Lands Between leave the game (Aleix, 2026-11-13).
- Story saves may be dropped when the story changes a lot, with a line in the changelog. Otherwise they keep working.
- Screen flashes stay under 3 a second.
