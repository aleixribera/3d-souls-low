# The Darkening — an implementation plan

Aleix, 2026-12-09, verbatim (this is the brief; it binds like any VISION entry and is the authority for every "Call:"
line in this plan):

> "I want you to look at the story mode and figure out how we can make the story and combat far more dark and
> obscure, not that family-friendy, while still keeping it making sense. Right now the game feels like it was made
> for children. Don't start yet, write everything into an implementation plan ready to be followed by a fresh session."

Read first, in this order: `VISION.md` (wins over everything; the tone lines it holds today are listed below and are
**changed by this pass** with the quote above as the record), `STORY.md` (the story draft this pass rewrites),
`AGENTS.md` (the rules that keep it working — every one of them still holds; none is tone).

---

## 1. What "dark and obscure" means here (the design)

The mode stays mechanically identical. This pass changes **text, tone, atmosphere and presentation**, not systems.
The four words that steer every decision:

- **Dread over silliness.** The comic register (comic arsonists whose trousers catch fire, a marching band that plays
  its own entrance, clerks with rubber stamps) is the "family-friendy" part Aleix felt. It doesn't get darkened —
  it goes, replaced by foes who are a genuine threat and villains whose personalities have weight. Keep the big
  personalities (VISION keeps them); make them menacing, not absurd.
- **Implication over explanation ("obscure").** The story stops telling and starts hinting: a villain's line names
  what they want, never why; the island's set dressing answers questions the scenes don't ask. The one question the
  story keeps ("why did Gemini do it?") is answered darker than before (see §3). Fewer scenes explain; more scenes
  chill.
- **Stakes that cost.** Corvel isn't "burning", people die in it and the player saw it. Brann's star isn't a trophy,
  it is *burning in his bill* and the town's bell tower is dark because of it. Every villain is a person who wanted
  something and **paid with something human** — the star doesn't crown them, it spends them. This is the coherence
  the brief demands: one rule ("the star takes the holder") makes all fourteen villains coherent and darker at once.
- **Weight over brightness (presentation only).** The look stays cel-shaded and readable; what changes is the mood
  per island: dusk, storm-light, moonlight, ash-light. Bright-and-Bold's "bold colour, never blown-out" survives;
  its "not everything dark and moody" line is retired by this brief (see §7 for the VISION edits).

Hard invariants — **not touched by this pass**, they are fairness rules, not tone rules:

- Every attack still shows its blue/red sign and its wind-up; nothing hits unseen (VISION "Fair but challenging").
- Screen flashes stay under 3 Hz and follow `reducedMotion()`.
- The camera never shakes; HUD, icons and glowing weapons stay visible against the darker scenes (readability was an
  explicit past complaint, 2026-12-04: "icons, UI, and enemy glowing weapons were not easily visible").
- The sim is deterministic; **ids never change, only display strings**. `node tools/sim-replay-hash.cjs` must print the
  same hash as the commit before unless a fight's numbers genuinely change (they shouldn't; a rename is not a
  rebalance).
- One song per level still; music files are NOT re-made in this pass (expensive, and tone lives in the scenes, not
  the score — noted in §6 as an option for later).

---

## 2. Ground rules for the session that follows this plan

1. Work phase by phase; each phase ends with its check green before the next starts.
2. Every data change is a data change: text lives in the files named below, never hardcoded in engine code
   (`AGENTS.md` rule 1). `src/game/validate.js` runs at load — if a new text field is added, it gets a check.
3. Story saves may be dropped when the story changes a lot, with a line in the players' changelog
   (`AGENTS.md` rule 5 / VISION "Story saves"). This pass changes a lot: bump `CONFIG.storyRun.saveVersion`
   (currently 4, `src/game/config.js`) and add the changelog entry (`src/game/data/changelog.js`).
4. Names of foes, bosses and attacks are referenced **by id** everywhere (saves, network frames, bots). Renaming a
   display `name:` is safe; renaming an `id:` is not this pass.
5. Where this plan gives a line of text, it is a *reference, not an order* (VISION): a better line that keeps the tone
   wins; say why in the commit.

---

## 3. Phase 1 — the story itself (`STORY.md`)

Rewrite `STORY.md` in place. The skeleton stays (it is good structure and other tools read it): the premise, the
player, fourteen villains one island each, met-early beats, the six tiers. What changes is the tone of every entry.

### 3.1 The premise

Current: Gemini "pulled the stars down … gave thirteen away, each to someone who wanted something badly enough to
rule an island for it". Bright, generous, gamey.

New premise (canonical for this pass; a better one may replace it with a `Call:` line):

> One night the sky went out. Gemini, the Lightkeeper of Starspire, took the stars down herself — thirteen of them —
> and gave each to someone who wanted it badly enough to pay for it. That is the trick nobody says out loud: the star
> does not grant the wanting. It spends the holder. Every villain on every island is what happens after the payment:
> Brann's greed burning him out from inside, Ostrey's town paying in something worse than coin, Aldric stitched
> together with the light he refused to let die. The sea between islands is dark because the stars are gone, but the
> dark between them is also *held* — Gemini keeps the fourteenth, the last, and it is the one that would light the
> way home. Why she did it is the one question the story keeps. She answers it in her fight.

Consequences that fall out and are used everywhere:
- The chart/sky framing stays ("the sky is the map") but the returned stars read as *reclaimed*, not "restored":
  each victory dims a prism, and the lamp Gemini wants burns lower with every island cleared. The final fight is
  played in a sky that is coming back — and the last line of the story is what the returning sky costs.
- "Obscure": no scene ever states the payment rule in words. It is shown: per island, one detail of what the star
  took from its villain (Brann's laugh that catches; Hollis bowing while the gold leaf finishes his face; the gaoler's cage kept empty because there is nothing left inside the prisoners to collect). The player who never reads a
  word still feels it.

### 3.2 The player

Current: "A kid with a cutlass … Few words, big grin". The grin is the family-friendy part.

New: the young pirate keeps the coat, the cutlass and the few words. The grin goes. He is not on a hero's errand:
his home rock burned in the opening scene and the star Brann took still hangs over Corvel's bell tower; the run is a
debt, island by island, ending at whoever ordered the dark. Home is still "a fishing rock in sight of Corvel"; the
game still starts the night Corvel burns across the water (level 0). Directions to pick from in the session
(pick one, mark Picked): *the debt* / *the last of the rock* / *witness*.

### 3.3 The fourteen villains

Rewrite each entry's **Who** and **Crew** to the rule above; the **Island**, **Fight kept** and **Picked** lines stay
as they are (they are build facts and reach the bots). Per-villain tone direction — the session picks the final words,
these are the shape:

| # | Villain | Dark/obscure direction |
|---|---|---|
| 1 | Brann, the Pillager | The burning is real and it is his fault: the scene shows smoke from the player's own rock, not Corvel's. His laughter becomes a chant he can't stop — the star is burning him and he calls it winning. Crew: the comic torchboys become his kindling — the same arsonists, now the ones who don't come back. |
| 2 | The Antlered Hunger | Keep "silent and curious" — it is already the scariest idea in the file. Emphasise: the clearing's bones and hats are crews that came for the star; its learning is shown to the player as it *repeats their own move back at them* in phase 2 (a tell, not a mechanic change — it already learns; the scene language around it darkens). |
| 3 | Big Bertil, the Gaoler | Keep the cage on his left hand. Darker: his childlike pride becomes possessive gentleness — he talks to the prisoners like children. One cage holds someone from the player's rock (the scene before the arena; skippable). |
| 4 | The Bell Warden | Keep the silence. The wrapping on every bell gets a reason nobody says: something answered the ringing once. The monks' mime-threats stay (they are eerie, not comic). |
| 5 | The King's Blade | The rival barely changes — a duel of equals is the one bright thing and it earns its place. Darker edge: his navy harvests prisms; his "Not yet." becomes a warning — he has beaten the ones before, and he says so. |
| 6 | Old Ostrey | The toll town pays in more than coin: at half health, when he opens the lantern, the fire inside is the town's own star and the town's own years. His clerks stop being comic; the ledger is a list of debts in years. |
| 7 | Hollis, the Gilded Governor | Keep the gold-leaf cuts. Darker: the courtyard's statues are his courtiers, gilded mid-gesture, hollow inside — the gold leaf is the last of them. He bows while it falls because he believes it is grace. |
| 8 | Aldric, the Wreck King | He is "terrified of dying" already — make it visible: the mending is the star stitching him with light and wreckage; the crew around him are old and *stitched*, one of them walking on a frame that is part of the throne. |
| 9 | The Kindling Tree | The fire-walkers worship it because it keeps the crater's thing asleep. At 60% it does not "come for you on fire": it uproots *hungry*, and the village watches from the terraces without helping. |
| 10 | Oswin, the Carnival King | The carnival never ends because no one is allowed to leave while the parade rolls — the masks are the town's, worn since. "Long live the king!" becomes a chant with no king left in it; he crowned himself because the island would riot otherwise. |
| 11 | Mother Agathe | The flensing deck's timber is what the storm took. Her sons are enormous and well-mannered because the storm took the others first. At half, the storm at her back is the sea collecting. |
| 12 | The Ringer | The chain "broke long ago and she hasn't noticed" stays — it is the darkest line in the file. Sharpen: the circle is a cage she *keeps*, not one she lost; stepping over the ropes at half is her choosing the world outside for the first time, and it does not go well for it. |
| 13 | Hale and Harrow | When one falls the other puts on the whole suit — keep. Darker reading shown in the scene: they share one star between them; the survivor wears the other's half too. |
| 14 | Gemini, the Lightkeeper | The one question, answered darker. Canonical answer for this pass (a better one may replace it, `Call:` line): the stars are not lights — they are the marker-buoys of something that sails the dark between worlds, and Gemini scattered them so nothing could ever light the beacon home. Her fight is played as the sky beginning to come back *and her fighting the returning anyway*. After her fall, the last scene is one short shot: the sea, lit at last, and the player's boat small on it. |

### 3.4 Met-early beats and the order

Unchanged in structure (Gemini after Brann; the King's Blade at the second island; Brann in level 0). Rewrite the
one-liners to the new voice: "One down. Twelve to go, and then me." becomes something colder — e.g. *"Thirteen paid.
The last one is mine. Don't spend it carrying my light."* (reference only; pick better). The tiers table stays.

---

## 4. Phase 2 — the text the player actually reads

All of this is display strings; ids and mechanics untouched.

### 4.1 Cutscene and scene lines — `src/game/levels/*.js`
~123 `line:` entries (grep `line:` in `src/game/levels/`). Rewrite each to the new voice. Rules for the rewrite:
- A villain says one or two lines in their own voice; the line names what they want or what they paid, never the lore.
- No line explains a mechanic. Lessons (§4.2) do that.
- The Gemini line in `corvel.js:416` is replaced per §3.4.
- Every line stays skippable-after-first-viewing like today; no new scenes are added except the four the story
  stands on per island already allowed by `STORY.md` "How it is told" (opening, voyage, boss appearance, boss fall).
  If a phase wants a new scene type (e.g. Bertil's cage reveal), it replaces an existing minor scene's slot, so the
  scene budget in `STORY.md` holds and `tests/way-finding.cjs` stays green.

### 4.2 Tutorial cards — `src/game/data/lessons.js`
The cards teach; teaching stays plain. What changes is flavour inside the plainness, and two specific cards:
- `rest` card title `BONFIRE` and text: this is the old mode's vocabulary; align it to the lantern language the
  rest of the game uses ("You wake here if you fall" stays — it is clear; drop nothing else).
- Every card's text gets one tone pass: no exclamation-mark cheer; declarative, quiet, like a sea-ch Artist's log.
  Example: `roll` — "Dash out of harm." stays (it is already right). The pass is mostly a check that no card reads
  chipper, not a rewrite.
- `MARK_LINES` copy gets the same pass; content unchanged.

### 4.3 Menus and lobby — `src/game/data/lobby-intros.js`, title/menu strings
- Boss Rush / Weekly goal lines: quiet them ("Answer every boss that comes, until the last of you falls." is fine —
  keep; the pass is a read-through of *all* menu/goal strings for chipper ones, not a rewrite).
- Story's menu card and any "adventure!"-register copy goes; the title stays "Story".
- Search `grep -rn "!" src/game/data src/game/game-menus.js` for cheer marks and judge each: an exclamation on a
  battle cry in a boss's own line is allowed; on menu copy, it goes.

### 4.4 Changelog and save
- `CONFIG.storyRun.saveVersion` 4 → 5 in `src/game/config.js` (story text dropped with the rewrite).
- New entry in `src/game/data/changelog.js` in the players' voice: the story darkened, saves dropped.

---

## 5. Phase 3 — combat tone (data and feel)

Combat *rules* do not change. What changes is how fights read.

### 5.1 Attack names — `src/game/data/bosses/*.js` (239 `name:` strings) and `src/game/data/*-kinds.js`,
`corvel-officers.js`, and everywhere else a foe attack carries a display name
(`grep -rn "name:" src/game/data/` is the full list).
- The playful pirate-shout register ("Cut the Rigging", "Drop Anchor!", "No Drinking on Deck!", "String Him Up!")
  is the family-friendy part. Two-tone pass:
  - **Keep the nautical flavour** (it is the world) but shift the register from jolly to barked/threatened:
    "Drop Anchor!" → *"Anchor."* (the word alone, as a command); "Reel In" → *"Come down."*; "Hard to Port!" →
    *"Hard a-port."* Cold, not comic. Reference only — the session picks, `Call:` line per boss is fine.
  - Names shown on a boss's health bar or in a scene get the most care; names only ever seen in a debug read may stay.
- **Ids are never touched.** After the pass: `node tools/sim-replay-hash.cjs` unchanged; update the tests that match
  on the old strings — `tests/corvel-kinds.cjs`, `tests/captain-reskin.cjs`, `tools/corvel-kinds-frames.cjs` (the
  three files that reference "Cut the Rigging"/"Drop Anchor!"/"Reel In" today; re-grep for whatever the new names
  are) — they check ids and mechanics; point them at the new display strings or at ids only.

### 5.2 Foe presentation — `src/game/data/*-kinds.js` + the enemy view
- Idle posture and tint pass on the enemy view (`enemy-view.js`, the legacy `js/` enemy drawing): slouches go,
  ready-stances stay; the "comic" reaction tints (bright pops on hit) go for ash/dark-ink pops.
- Death: foes fall and stay fallen or fade to ash — no comic pop/vanish sparkle. Check the shared fx code the
  legacy enemy death uses (`foe-fade.js` exists; darkening its tint is a colour-constant change, not a rewrite).
- Nothing changes about reach, timing, signals or damage. This is presentation only; the bot and `sim-enemy` tests
  must stay green untouched.

### 5.3 Hit and impact feel
- Impact VFX: darker ink/ash particles, less saturated spark; the hit *flash* on the target stays (readability)
  but shifts from white pop to ember/dark. Constraint from §1: flashes < 3 Hz, `reducedMotion()` respected —
  the existing flash governor owns this, the pass only changes colour and particle texture.
- Executions and the Finishing Blow: the finisher already exists (`src/sim/combat/finisher.ts`, `js/finisher.js`);
  its *presentation* gets the darkening pass (longer shadow, quieter screen treatment). Timing untouched.

### 5.4 Atmosphere per island (the "dark" in presentation)
- Each level's sky/fog/light in the level files (`src/game/levels/*.js` and their looks in
  `src/game/data/look.js` / per-island `looks`): shift every island toward dusk/storm/moon/ash. Rules:
  - The lantern and the objective glow must read against the new skies (they are the way on — VISION: the way on
    reads from the place itself, and past feedback demands visible UI/light).
  - Blue/red signs unchanged in colour — they are the fairness language.
  - No island becomes unreadable dark: the bar is "played at 40% brightness on a laptop screen and every sign, the
    player and the goal still read". `tools/camera-walk.cjs` and the existing frame checks judge this; keep them.
- The Open World is out of scope by default (its moods are a separate plan, `docs/open-world/PLAN.md`); a note in
  the commit says the darkening may inform its ring moods later.

---

## 6. Phase 4 — audio (small, optional)

- SFX (`src/game/data/audio.js` + the Web Audio players): a tone pass on the *comic* sounds only (boings, bright
  pops) — replace with low/impactful variants. Everything fairness-critical (the wind-up tell sound, the sign cue)
  stays exactly as loud and clear as today.
- Music: **not re-made in this pass.** The per-level songs stay (one song per level is an aleix-hard rule and the
  files are expensive to make). If after playing the darker build the score feels wrong, that is a separate pass
  with `tools/music/make-music.py` and Aleix's OK.
- Check: `node tests/music-one-song.cjs` stays green untouched.

---

## 7. Phase 5 — the record (VISION/AGENTS updates)

`VISION.md` changes only with Aleix's OK — this brief is the OK, and the edits below are exactly its scope. Make
these edits in the same commit as Phase 1, each with the quote dated 2026-12-09:

1. VISION "One art style" bullet: retire "not everything dark and moody, without going too far" → the look stays
   cel-shaded and readable, but each island's mood is darkened per Aleix 2026-12-09 ("far more dark and obscure,
   not that family-friendy").
2. VISION foes bullet: "many absurd and comic to break the seriousness" → foes have big personalities, few are comic;
   the tone is dark (same quote).
3. `STORY.md` header note: record the brief so future agents don't restore the comic register.
4. `AGENTS.md`: no change needed — it holds no tone rules. (Check: it doesn't.)

---

## 8. Checks, in order

Run only what each phase touches (`AGENTS.md` bench budget); CI runs the rest.

**After Phase 1 (story text):**
- `node tests/way-finding.cjs` (scenes/way-on budget) — green.
- Manual read: every rewritten line names want-or-price, never lore.

**After Phase 2 (in-game text):**
- `node tests/run-all.cjs` for anything matching lessons/menu text (grep the test names); at minimum:
  `node tests/solo-browser.cjs "lesson"` if such tests exist — check `tests/` first (`ls tests | grep -i lesson`).
- Play level 0 and Corvel start-to-finish once (`npm run dev`) and read every card and line on screen.

**After Phase 3 (combat data/feel):**
- `node tools/sim-replay-hash.cjs` — **same hash as before the pass** (ids and numbers untouched). If it moves,
  a number moved that shouldn't have: fix, don't re-baseline.
- `node tests/corvel-kinds.cjs`, `node tests/captain-reskin.cjs` — green after the name-string updates.
- `node tests/sim-enemy.cjs`, `node tests/sim-combat.cjs` — untouched green (no rule changed).
- Frames: `node tools/corvel-kinds-frames.cjs` (or its current name after grep) — the boss's new name reads on its bar.

**After Phase 5 / the whole pass:**
- `npm run typecheck`.
- `node tests/run-all.cjs --group node` once (the text pass touched shared data validators:
  `src/game/validate.js` caps card text — any renamed string must still fit its caps).
- `node tools/finish-line.cjs --fast` once.
- One played pass of level 0 + Corvel on keyboard alone, judged on: does it still feel made for children anywhere?
  Fix what reads chipper before calling the pass done.

---

## 9. Order of work and rough shape

1. Phase 1 (STORY.md rewrite + VISION tone edits + saveVersion bump + changelog) — one commit.
2. Phase 2 (levels' lines, lessons, menus) — one commit.
3. Phase 3a (attack-name pass + the three tests) — one commit; hash check here.
4. Phase 3b (foe presentation, hit fx, island atmospheres) — one commit per island group if it helps review.
5. Phase 4 (SFX) — optional, small.
6. Final: the checks in §8, then Aleix plays.

What a fresh session must NOT do: change ids; change fight numbers; add cutscenes beyond the allowed slots;
re-make music; touch the Open World's mood system; "improve" fairness rules while darkening; restore any comic line
that was removed ("clean everything that can influence" applies to tone too — a removed silly line stays removed).