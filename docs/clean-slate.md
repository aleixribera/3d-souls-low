# The clean slate (PLAN S5, pass 373)

Aleix (VISION, 2026-12-05): "clean everything that can influence future islands, all references, old levels, old
enemies, etc". This is the map: every old thing, what still referenced it when the pass started, and whether it goes.
Rule for keeping: Gull Rock, Corvel, the new islands' work (`docs/islands/`), Boss Rush (each boss till its new model,
its arena `js/levels/arena.js`, its tests), online play and the Weekly Run, engine code still used, kept levels' music.

## Goes

| What | Referenced by (before) | Why it goes |
|---|---|---|
| The Ashmere road: `js/levels/{long-hall, sunken-keep, burning-town, the-tower, final-castle, the-church, windward-moor, saltgrave, night-gaol, aurel, aurel-in-ash, torn-abbey, ember-root, still-mere}.js` (`LEVEL_1`..`LEVEL_14`, `LEVELS`) | `GAME_FILES`, `js/data/levels.js`, `js/data/story.js`, `js/data/bonfire-guidance.js`, `js/data/lore.js`, `js/data/showcase.js` (3 grounds), Practice's "Play a level", the Test Grounds' jumps, `tests/suite.js` and the level suites, `tests/{story-placements, performance, high-quality, polish-browser, experience-browser, security-server}.cjs`, `tools/{perf-bench, now-frames, corvel-frames, corvel-plan, story-looks, story-audit, story-audit-page, story-curve}` | The gothic road: the old Story, a failed draft (VISION "Story"); off the title since pass 262 and still copyable. |
| The road's campaign: `STORY`/`STORIES` (`js/data/story.js`), its runner `js/story.js`, `CONFIG.story`'s road (`road`, `find`, `saveKeys`) | `js/game-menus.js` (Practice, pause's Quit), `js/game-level.js` (the road's climb, flasks and gifts), `js/game.js`, `js/finale.js` (road's ending), `js/validate.js` | Only the road used it. The new Story is `js/story-run.js` with its own save (`CONFIG.storyRun`). The old save key `combatArena.story` is simply never read again: nothing to migrate. |
| The road's lore: `js/lore.js`, `js/data/lore.js`, `CONFIG.lore` (Ysolde, inscriptions, flask finds) | `js/game.js`, `js/game-menus.js`, `js/hud.js`, `js/finale.js`, `js/validate.js`, `tests/suite.js`, `tests/suite-saltgrave.js` | Road-only text and NPCs (Thrale, the Seven, Ysolde). |
| The road's bonfire guidance: `js/bonfire-guidance.js`, `js/data/bonfire-guidance.js` | `GAME_FILES`, `tests/suite-lighting.js` | Routes for the road's levels only; the new Story has no bonfires. |
| The level suites `tests/suite-{church, moor, saltgrave, night-gaol, aurel, aurel-in-ash, torn-abbey, ember-root, still-mere}.js`, and every `tests/suite.js` test that plays a removed level or foe; `tests/story-placements.cjs` | `combat-arena-3d.html` (suite loader), `tests/run-all.cjs` | Tests of removed content go with it (brief, step 4). |
| Old foes no new level uses: `knight`, `warden`, `lancer`, `executioner`, `duelist`, `bowman` (+ `castleBowman`), `shover`, `gargoyle`, `sentinel`, `wisp`, and the road's re-skins `lanternThrall`, `lanternBearer`, `saltKnight`, `keyless`, `gildedThrall`, `cinderfolk`, `drowned` | the road's levels, the Test Grounds rooms, `tests/suite.js`, a few tools | Gothic foes (VISION: "no gothic castles, undead or gloom"); Practice listed them as "foes of the story". |
| Their figures: `js/baked/{knight, warden, lancer, duelist, bowman, shover, gargoyle, sentinel, wisp}.js`, their `MODEL_DEFS` and `tools/blender/{knight, warden, lancer, duelist, bowman, shover, gargoyle, sentinel, wisp}.py` | `GAME_FILES`, `js/data/models-enemies.js`, `tools/pack-baked.cjs` | Models of removed foes. (`ashExecutioner`, `hollowSoldier` and `rogue` figures stay: Corvel's Door Brute, the Rootbound and the Rending Brothers build on them.) |
| Old drafts in `docs/`: `docs/story/world/` (the old simple cards) with `tools/blender/toon_figures.py` and `tools/world_cards.py`; `docs/story/{README.md, looks/, looks.jpg, board/, storyboard.jpg, storyboard.md, audit/, audit.md}` | `STORY.md`, `docs/story/island-recipe.md`, comments in boss and Blender files, `tests/story-world.cjs` (the cards half), `tools/story-looks.cjs`, `tools/story-frames.cjs` | Old looks, the road's audit and the burning-town storyboard: they would steer an island (the recipe already said "never the old simple sheet"). `docs/story/islands-sheet.jpg` is not in git (an untracked file in the main checkout, left alone by the brief). |

## Kept

| What | Why |
|---|---|
| Gull Rock, Corvel (`js/levels/{gull-rock, corvel, corvel-foes}.js`), their foes (`js/data/corvel-crew.js`, `js/data/corvel-officers.js`), `js/levels/crew-yard.js` | The new world. |
| Every boss in `js/data/bosses/`, `js/levels/arena.js`, `js/data/rush.js`, their models and tests | Boss Rush keeps each boss until its new model lands. Their boss-only adds stay (`rendingBrother`, `rootbound`). |
| `hollow` and `rogue` (defs, figures) | The engine's test foes: some 60 in-page tests and tools (`guard-frames`, `anim-strip`, replays) fight a Hollow; the greybox frame uses both. Next: swap them for a Corvel foe and drop them (BACKLOG). |
| The Test Grounds rooms `js/levels/test-{crowd, heights, courtyard, mixed, town, training}.js` | Flat grey rigs that dozens of engine tests stand in (render, HUD, lock-on, Ultra); `test-town` keeps the Burning Town's air inline. Their gothic foes swap for kept ones when those foes go. |
| `js/levels/story-greybox.js` | The Story frame's own test rooms (`tests/suite-story-run.js`, `tools/story-together.cjs`); grey boxes, nothing to copy. |
| `js/levels/{kit-rooms, kit-shifts, test-abilities, sparring}.js` | The arena kit's tests, Practice's "Try abilities" and the sparring scene: systems, not places. |
| `js/finale.js`, `js/realms.js`, `js/scenery.js`, `js/fog-gate.js`, `js/town.js` | Engine still used: bosses' `ignite`, `marks` and embers (finale), kept levels' sets. Road-only branches go where they are plain dead code. |
| Story's four abilities (`given` rarity, `js/story-fx.js`) | Kept this pass (abilities are shared code with Rush; their road gifts go, so they are given nowhere). Next: S6 replaces them (BACKLOG). |
| Music for kept levels | `js/data/music.js` names only tracks; a removed level's line goes. |

## Done (pass 373)

1. Map (this file).
2. Drafts: `docs/story/{world, README, looks, board, storyboard, audit}`, `tools/blender/toon_figures.py`,
   `tools/world_cards.py`; STORY.md and the island recipe point at the reworked models.
3. The road: its 14 levels, `STORY`, `js/story.js`, lore, bonfire guidance, the road's climb, flask finds and gifts
   (`flaskFinds`, `giveAbility`, `ending` are now refused level fields); Corvel keeps the four values it took from the
   Burning Town inline (its look checked identical); 9 level suites, `story-placements`, `story-checkpoints`, 94
   in-page tests of the road; 28 engine tests moved off the road onto `test-crowd`, `test-town` and `corvel`; road-only
   tools (`story-audit*`, `story-looks`) gone, others pointed at Gull Rock and Corvel.

Lost coverage, on purpose: the dodge event test (it stood on the Long Hall's lesson dummy), the realm lightning tests
(only road levels had lightning), the bonfire checkpoint tests (the new Story's checkpoints have their own).

## Done (pass 385)

1. Old foes: the ten defs, eight `MODEL_DEFS`, `js/baked/*.js`, `tools/blender/*.py`, their scorecard frames; the test
   rooms, `tests/suite.js`, `suite-audit.js` and tools fight the Harpooner, the Brutes, the Roof Rat and the Torchboy;
   Mosshorn's Capman stand-in is the Roof Rat. `undeadKnight`, `ashExecutioner`, `hollowSoldier`, `rogue` stay.
2. Dead engine: `js/finale.js`'s ending and credits (`CONFIG.finale.death`, `.ending`); `js/companions.js` and
   `CONFIG.companion`. 2,966 lines and 1.28 MB of files out over the two commits.
3. Kept, on purpose: the bonfire rest (the test rooms and Boss Rush's arena have bonfires); Story's four abilities
   (shared ability code with Rush; S6 replaces them) and `hollow`/`rogue` as the engine's test foes: `Cut (pass 385)`
   in `BACKLOG.md`.

## Next (pass 2 of the item, as planned before pass 385)

- Old foes and their figures (the "Goes" rows above): swap the test rooms' and `tests/suite.js`'s gothic foes for kept
  ones, then drop the defs, `MODEL_DEFS`, `js/baked/*.js` and `tools/blender/*.py`. Keep `undeadKnight` (the sparring
  partner's figure), `ashExecutioner`, `hollowSoldier`, `rogue` (figures kept foes build on).
- Dead engine left by the road: `js/finale.js`'s ending and credits, `js/companions.js`, Ysolde's model, Story's four
  (`given` rarity, `js/story-fx.js`; S6 replaces them), the bonfire rest itself if no kept level has a bonfire.
