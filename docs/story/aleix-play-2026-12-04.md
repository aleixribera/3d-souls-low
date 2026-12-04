# Aleix's second play of the Captain's island (2026-12-04)

One full play of Corvel on v7.290.0. His words are quoted as he wrote them; the check under each says how a pass
proves it met. PLAN S4 puts this list first: "All of this is from a single level play session, imagine how many
more things can be fixed, no more levels get built until we fix all of this."

Boss Rush shares the player's combat, the camera, lock-on and the bosses' stats: a fix there reaches Rush too, and
Rush's balance stays where `tools/rush-curve.cjs` has it.

## The difficulty curve

1. "Yes, officially, the difference in difficulty for the first level is completely abismal. From one-shnotting 2
   small minions, to a boss with infinite hp, burning ground, a one-shot hit when you heal, super frequent attacks,
   this cannot be." The whole curve, from the first foe to the boss, is one smooth climb.
   Check: `tools/story-curve.cjs` for Corvel and Gull Rock reports health lost per fight rising steadily to the boss,
   with no fight under a tenth of the boss's toll; a fresh reader playing as a new player names no jump.
2. "First level has to be a bit easier." Check: the new player's tries at the Captain drop to 1-3 (`story-curve`).
3. "The player is just too op for the poor starter minions ... don't nerf the player, give the normal enemies a way
   higher minimum hp number. It is too easy to just spam attack and kill everyone." The player's numbers stay;
   foes get a higher health floor and stop being spammed down. Check: no Story foe dies to fewer than 4 light hits;
   a bot that only mashes light attack loses real health in every fight.
4. "HOLY SHIT THE FIRST LEVEL BOSS DOES TOO MUCH DAMAGE. Don't change the boss stats, they affect the boss rush,
   instead, use the 0,x damage multipliers. The first boss should be able to land 2-3 hits and leave the player at 1
   strike health. I also think it has too much health." Check: his boss definition unchanged (Rush shares it);
   Story's own multipliers for him: 4-5 of his blows leave a full-health player one blow from death (later the
   same day: "Actually the first boss should do less damage, not 2-3 hits, more like 4-5"), his health lower,
   shown by `story-curve`.
5. "The boss attacks WAAAAY too frequently to be the first level, and the fire feels super unfair. I say remove the
   fire entirely or make it way slower damage and clear visual indicators, right now I only noticed because I looked
   at my health bar." Check: his pause between attacks longer in Story (a Story pace multiplier, not his stats); the
   burning ground gone from the first boss, or slow and plainly marked before it hurts. Nothing anywhere hurts the
   player without showing first.
6. "One particular forward thrust from the boss when I heal is super unfair, and does more than half my health."
   Check: no single blow of his takes more than a third of a full-health player's health in Story; a heal stays
   punishable only by an attack whose tell the player can see while drinking.

## Foes and fights with several

7. "Let's revise how multiple enemy combats work, they overwhelm the player quick, and the tab key switches to
   pretty random enemies, the player never truly has the control, because when it is locked into 1 enemy, tab moves
   onto the closest enemy to the middle, and back and forth. I think the game should have less enemies but more
   powerful, more health, and difficult. (or have an auto-target switch to closest or some sort of thing that
   facilitates the multi enemy combat, figure it out)." Check: fewer foes per fight, each tougher; switching the lock
   goes in a fixed, predictable order (never back and forth between two), and a dead target's lock moves to the next
   threat on its own; three judges on a 3-foe fight clip at the game camera agree the player stays in control.
8. "Enable lock-on to the archers aswell, same Y level as the player, not lock-on to balcony archers, but if the
   player walks to the balcony, it should lock-on. (not super strict y level, close angle)." Check: an archer on
   the player's level locks; one on a balcony above does not; climb to the balcony and it does.
9. "Brutes appearing animation is blocked by walls, and activates through walls, bad." Check: a Brute's entrance is
   seen in the open, and starts only when the player can see where it comes from, never through a wall.

## Moving through a level

10. "Dashes to move faster to the next zone feel frustrating and underwhelming, it is the natural response to wanting
    to go faster, but they cut you short, figure out how to give the player what it desires while still not being
    OP, this applies to the entire game, the player should not be locked by frustrating things." Check: a player who
    keeps pressing or holding dash to travel keeps going fast, never stopped short; in a fight it gives no edge over
    today's dodge; a sweep of the controls for other places the player is held back for no reason, each fixed or
    listed.
11. "Yeah the walks are too long, figure out a way to either make them faster, shorter, or distracting." Check: no
    stretch between fights over about 15 s at travel speed without something on it (a small fight, a find, a view,
    an event).
12. "It can be confusing to know which way to go, streets don't really make 100% sense, and the player can get lost
    easily. DON'T JUST PLACE A GIANT ARROW. Investigate how games solve these issues, but the city itself feels nice
    to navigate, good job." Research first (how acclaimed games lead the eye: landmarks seen from afar, light and
    colour on the way on, the way on wider and busier than dead ends, foes and sounds ahead, each place's first
    view framed toward its exit), written up in `docs/story/way-finding.md`, then applied. Check: a fresh reader
    playing as a new player never stops to ask where to go; each zone's way on is in view from where the player
    enters it.
13. "The ship after the boss is good, but make it easier and simple to understand for the player where he is
    supposed to go. Also, why is everything locked behind a gate, with "the gate opens" or "the barricade falls"??
    Most of them don't make sense really, the enemies are the roadblocks, and after defeating a boss, the ship
    animation should pop up, and smoothly transition the camera from the ship to the player's view, no cuts, smooth
    camera movement, same with all other animations. And the player's orientation should be orientated to the
    important thing, the objective, and a small glowing marker doesn't hurt." Check: no gate or barricade that the
    place doesn't explain, no "the gate opens" lines; the boss's fall leads into the ship scene, and every scene's
    camera glides back to the play camera with no cut; the player then faces the objective, marked by a small glow.

## The camera

14. "Camera around corners gets cut and blocks visibility." and 15. "Downward stairs glitch the camera, a lot of
    places also glitch the camera, look at souls gameplay and see how the camera facilitates movement." Research how
    the Souls games' camera handles walls, corners, stairs and tight spaces, then a scripted walk through every
    corner, stair and doorway of Corvel and Gull Rock. Check: no frame where a wall hides the player or cuts the
    view, no camera jump between frames, smooth going down stairs.

## Teaching and controls

16. "Why tf do you tell the player to use the mouse to look around, when the intended way is to have both hands on
    the keyboard because of the "l" key which is "block/parrry"? Keep these keybinds, 2 hands on the keyboard."
    Check: no text in the game asks for the mouse to look; every lesson shows the keyboard way; the binds unchanged.
17. "The tutorial doesn't show mechanics properly. It doesn't teach the player what it needs to know for the later
    game, and the player probably never figures it out on its own. Avoid information overload." Check: a list of what
    the later game needs (block and parry on L, dodge, heavy, the Finishing Blow, lock-on and switching, heals),
    each taught alone and practised once; a fresh reader who plays only the tutorial then uses each in the first
    level.

## Feel and bugs

18. "The combat feels more janky now than what it used to feel, back when we had stamina, investigate why the combat
    feels worse to play today." Play the same fight on the last version with stamina and today's, at the game camera;
    name what changed (input buffer, recovery, cancels, hit-stop, the camera) in `docs/combat-feel-2026-12-04.md`,
    then fix it. Check: three judges on the two clips, unlabelled, prefer today's or can't tell them apart.
19. "These things (screenshot 1) get left on the arena, these are the boss breaking visual effects, which are meant to
    be on his body, but they get separated at one point and stay there forever." (`aleix-play-2026-12-04-fx.png`:
    orange crack lines lying on the floor tiles.) Check: after a whole fight, no break effect is left anywhere but on
    his body, and none outlives the fight.
