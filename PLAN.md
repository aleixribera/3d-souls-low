# Plan

Order of work under `VISION.md`. An item is done when its check has been watched in the running game.

1. **The duel.** Done. `npm run bot`: who only attacks loses, a skilled player wins, and the player a
   floor is made for (new to the game on the first, learning after that) needs 60 to 120 s for its boss. Aleix found the
   first Sexton too long and too hard, and wants it more arcade: about seven in ten newcomers now get past him, a
   good player is done in 55 s, and the median of all fights is 62 s. Keep that climb: easy to enter, hard at the bottom.
2. **Level one, The Belfry.** Done. `tools/browser/run.sh skilled 3` plays it from the title to the choice of a power;
   `tools/browser/run.sh "'only attacks'" 5` hears the third toll.
3. **Its art.** Done. `tools/browser/look.sh` photographs every moment, foe and boss attack.
4. **Its speed.** Done. `tools/browser/measure.sh` in the laptop's Firefox at 1080p: 60 fps, 1% lows above 50.
5. **The code.** Done. Reviewed, and what the review found is fixed; `tools/browser/keys.sh` presses real keys.
6. **Live** at `/souls`. Done, v8.0.0. Merge to main, CI publishes the container, then on the server, from any folder:
   `/opt/homelab/bin/hl update combat-arena`. `GAME=https://aleix.tailfef0f7.ts.net/souls/ tools/browser/run.sh` plays it.
7. **Co-op for up to four.** Done, v8.1.0. The server (`server/room.ts`) moves the foes and the run; each player's machine
   moves its own player and judges every blow on it (`src/game/team.ts`), and tells the server what it did as deeds, each
   counted once. What must never happen is written at the top of `room.ts` and tested in `tests/team.test.ts`.
   `tools/browser/team.sh 3 100`: three browsers, 100 ms of lag, one line cut, one page reloaded.
8. **Levels two and three.** Done and live, v8.2.0. The Cistern and the Foundry pass checks 1 to 4. `FLOORS=3 tools/browser/team.sh 4 100`
   plays the whole tower. Killing the last boss wins the run: stage `won`, no powers, and the fall ends in "The bell is still".
9. **The fourth floor, The Lode.** `echo` on an attack lists its delays; the blows of an echo are data like any other
   (`echo: true`), and `src/view/echo.ts` draws it. An echo is judged from where the foe struck
   (`foe.struck`). `tools/browser/music.sh` hears every song. Whatever cannot be guarded stays red until it has landed (`uOmen`).
   `FLOORS=4 tools/browser/team.sh 4 100` plays the whole tower.

## The whole game (v9)

Goal (Aleix, 2026-12-25): the entire game, finished from start to end, fun, fast. What was missing after four floors, in
order. Each is done only when it was watched in the running game, and measured where it can be.

10. **The last floor and its boss.** The way down ends where the bell was meant to be heard: what it kept asleep. Three
    phases, one for each toll, and each asks for a rule the tower taught (hold and deflect; only there when it strikes; every
    blow twice). Passes checks 1 to 4 like every floor.
11. **A beginning and an ending**, played in the engine and skippable: the bell breaks loose; the tower goes quiet, and
    the way up. Then the credits.
12. **A run can be left and taken up again.** Solo, saved at the head of each floor: powers, tolls, time. A save that is
    damaged or from another version is ignored, never a crash.
13. **Settings that a finished game has:** music and effects apart, camera speed, inverted look, softer flashes, full screen.
14. **Reasons to go down again:** more powers that change how you play, what a run came to at its end (time, deflects,
    tolls), and the best of each kept. Stilling the bell opens a second peal of the same tower, and then a third: foes wait
    less, turn sooner and hit harder (`world.peal`; `node tests/bot-report.ts all 1`). Alone only, for now.

How it is made: a scene is a `Tale` (`src/game/tale.ts`: shots, cues, a skip), run by `Game` in place of the rules.
`src/game/saves.ts` holds the run that waits, and `tests/keep.test.ts` what it must never do. `look.sh opening ending
settings menus` photographs all of it.


## The long tower (v10)

Goal (Aleix, 2026-12-25): about three hours of competent play, entertaining throughout, gentler in its first minutes, longer
levels, more foes before each boss, a tutorial.

15. **Ten long levels**, laid out from a list of rooms by `src/sim/content/way.ts` (the lists are `ways.ts`) and built from
    the same data by `tools/blender/way.py`. After changing a room, build its model again. `look.sh way-spire` (or any other)
    photographs all of its fights.
16. **Eleven new foes, ten captains a floor's middle can call back in pairs, fifteen bosses of their own, arts, traps, bells to
    rest at, waves.**
17. **How long it is.** `npm run length` plays it as someone would the first time (slow hands, reads the lines, looks round,
    rests, walks back after a fall): about 195 minutes in v11, 117 in v10. Those pauses are guesses written at the top of
    `tests/first-time.ts`; one real evening is worth more than all of it. `npm run bot -- all 0 12` plays the whole tower as each kind of player and says what is off. Bots
    run straight, never read, never look round and never open a menu: a person needs a good deal more than their time.
18. **It is harder further down.** Powers add up faster than the foes used to: by the third act the bosses fell in half a
    minute. `might` on each level (`levels.ts`) is the answer, and the report's column of boss seconds is where to look.
19. **It stays fast and small.** `tools/blender/pack.ts` halves the models; a floor leaves the graphics card when it is left.

Next, when play shows it is wanted: peals for teams, more arts, and a boss's second look on a later peal.

## The floors

Five acts of four levels. The first three of an act are long ways down (about seventeen fights, four bells, captains in
the middle, a boss of its own at the end; the Spire, which teaches, is shorter); the fourth is the place the act is named for: two hard fights and the boss that breaks one
rule the last one taught.

| Act | Long ways, and their wardens | The place, and its boss |
| --- | --- | --- |
| 1. Storm | The Spire (the Doorward), The Loft (Matins and Lauds), The Carillon (the Carillonneur) | The Belfry: the Sexton |
| 2. Water | The Sluices (the Lockkeeper), The Drowned Crypts (the Abbess Below), The Black Landing (the Ferryman) | The Cistern: the Drowned Canon |
| 3. Fire | The Slag Yards (Clinker), The Moulds (the First Pour), The Hammer Hall (the Three Hammers) | The Foundry: Maudlin |
| 4. Ore | The Upper Seam (the Foreman), The Blind Galleries (the Nightjar), The Shotworks (the Shotfirer) | The Lode: Hush |
| 5. Ash | The Ash Fields (the Pyre), The Long Procession (the Marshal of the Dead), The Last Camp (the One Before You) | The Quiet: Knell |

The rabble (`foes/rabble.ts`) comes all the way down: Novice (weak, in numbers), Fowler (bolts, keeps away), Pavise
(a church door for a shield: heavy blows, a deflect, or a way round), Censer (runs at you and bursts), Cantor (heals the
rest: goes first), Penitent (a duellist who answers blows that go on too long). Each act's third level adds one of its own: Tumbler (vaults
over you), Bailer (throws water you can turn back), Striker (a hammer nothing stops), Digger (comes up under you), Fallen
(your own moves). The five bosses there: *the Carillonneur* plays the bells that hang in his arena; *the Ferryman* is
dangerous at his pole's end and slow inside it; *the Three Hammers* strike in turn, one, two, three; *the Shotfirer*'s
charges hurt him too; *the One Before You* fights as you do.

**The Belfry**, open to a night storm: ember red under blue. *The Sexton* rang the bell for a hundred years and is
deaf from it. Half of it is still on his back. He swings its clapper: slow, then in time, then too fast. **His rule:
hold your ground and deflect the string.** Foes: Ropehand (his sideways rhythm), Verger (his slam, and red means dash).

**The Cistern**, the tower's drowned vaults: one green light in black water. *The Drowned Canon*, a bishop as big as
a boat, up to the waist in the water with a lamp on his crozier. **His rule: he is only there when he strikes.** He
goes under, the lamp goes with him, and the light and the rings on the water say where he will come up. Deflect that
blow and he is stranded. Later the candles drown and his lamp is the only light. Foes: Eeler (goes under too, comes up
behind a rising gaff), Fontbearer (swings a stone font, drags red along the floor).

**The Foundry**, where the bell was cast and where it fell back: white-gold metal in black iron. *Maudlin* is the
bell itself, worn by the founder who made it: two huge arms through its torn sides, a sledge, and no face. **Its rule:
never strike the bell.** A blow on its bronze does nothing but ring it, and the third ring is answered with a red wave.
Only deflects open it: then its torn front swings wide, and the founder is inside. Foes: Raker (long, fast strings), Slagman (a cold
crust that must be cracked by a deflect: the bell's rule, small).

**The Lode**, the seam the bell's metal was dug from: cold violet ore in black rock. *Hush* is the founder's daughter,
whose name he poured into the bell so that she would sleep. She fights with a tuning fork taller than she is. **Her
rule: every blow comes twice.** Her echo stands where she struck and strikes again; only deflecting the last of
them opens her. Once she is angry the echo can strike first. Foes: Delver (one heavy pick, echoed), Canary (fast, with a red shriek).

**The Quiet**, what lay under everything and was kept asleep: black figures and blue fire on white ash, and the light
falls with every toll. *Knell* tolled for everyone who fell in the tower, and has a bell for a head. It has a life for
each toll. **Its rule: every string is rung first, and then struck in the same time** (`call`). The first part is held and
deflected; in the second it is under the ash, and there only when it strikes; in the third every blow comes twice. Foes:
Crier (rings, then strikes), Bearer (a coffin lid for a weapon; burrows, and drags red).
