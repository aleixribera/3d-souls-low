# The camera in tight places and in fights (pass 278)

Aleix's notes (`aleix-play-2026-12-04.md` 14 and 15, `.claude/feedback.md` 2026-12-04):

- "Camera around corners gets cut and blocks visibility."
- "Downward stairs glitch the camera ... look at souls gameplay and see how the camera facilitates movement."
- "Most of the streets are too small, and the camera gets awkward in tight spaces ... or build a really good camera."
- "The camera must keep showing the player and enemies clearly, even when tight, visual proof, videos."
- Sekiro as the model for combat.

## The rules and where each comes from

| # | Rule | Taken from |
|---|------|------------|
| 1 | **A boom from a pivot.** The pivot trails the player's head with a little lag, and the camera always sits on the boom's own line. It never takes a short cut through a corner that the boom goes round. | Dark Souls 1-3, Elden Ring, Sekiro: the standard third-person spring arm |
| 2 | **Snap in only at the lens, ease back out.** The boom shortens fast when something comes between (10/s). Only a wall at the lens (0.2 m) moves it at once. It grows back slowly (2.5/s, about half a second), so passing a pillar doesn't pump the view. | Souls and Sekiro corridor behaviour; the common "snap in, ease out" damping (StraySpark) |
| 3 | **Look ahead round corners.** The boom is also fitted from where the player will be in 0.35 s, so a corner coming up pulls it in before it cuts the view. | "Whisker" probes (third-person camera design notes) |
| 4 | **Rise over clutter.** Where a boom 1.6 m higher fits clearly further (a rack, a cart, a stall behind the player), the camera rises over it and looks down, eased, instead of closing on his back. Low props (`low`) never count. | Arkham and God of War (2018): the camera lifts over waist-high cover |
| 5 | **Stairs: height eased, never stepped.** The camera's height above the floor beneath it eases toward its margins (6/s). Only 0.25 m from a floor or roof stops it at once. A stair edge, a rail or the stair head behind the player going down no longer jolts it. The ground reference's lag leaves the camera a little high going down, so you see the flight below you. | Dark Souls and Elden Ring stair descents |
| 6 | **Tight spaces: closer and higher**, together and smoothly. As the boom shortens, the camera rises by up to 1.6 m (`closeRaise`), so in a narrow street it looks down past the player's shoulder at the foes. | Dark Souls corridors; God of War's close camera |
| 7 | **A duel is Sekiro's lock-on.** Locked on one foe, the camera stays behind the player, aimed between him and the target, resting a little to one side so both silhouettes stand apart. Unchanged here (pass 188). | Sekiro |
| 8 | **A group is framed, not just the lock.** With two or more foes fighting within 10 m, the boom pulls back as they spread (0.45 m per m beyond 3 m, at most 3 m). | God of War (2018), Arkham: the camera widens to the group. Sekiro is weak here (Aleix's reference is for duels) |
| 9 | **The foe whose turn it is gets turned into view.** The foe holding the attack turn (`crowd.turnHolder`, pass 273) is turned into view while it winds up, whenever it stands past 75% of the half width. Unlocked, the camera turns toward it. Locked, the lock's resting side moves toward it, at most 0.9 rad, then eases back. The edge mark (pass 273) warns, and the camera shows. | Arkham's "attacker on screen before the blow" and God of War's framing of the next attacker |

Boss Rush's arenas get rules 7-9, which is all a flat arena needs. Their walls keep the old clamp.

## What ours did before

The camera's position was smoothed as a free point, then pulled back whenever its line to the player crossed
something. When the player walked past a corner, the trailing point's line cut it and the camera **snapped from
5 m to 0.2 m in one frame**, into the player's hat. The worst case was the beach rack on Gull Rock at (37, -10.8).
Its height was clamped to the floor under it after smoothing, so stair edges and rims stepped it.

## Numbers (`node tools/camera-walk.cjs --level=<id>`: the player walks the level for real, every fight's ground, each stair down and back up)

| Gull Rock (55 s walk) | before | after (pass 278) |
|---|---|---|
| steps with the player hidden behind a wall | 13 | 0 |
| steps with the near plane cutting a wall | 1 | 0 |
| worst camera snap in one step (m/step change of speed) | 4.9 (into the hat) | 0.93 |
| steps over the jump bar (0.06 m/step) off stairs / on stairs | 30 / 23 | 34 / 15 |

| Corvel (118 s walk) | before | after (pass 278) |
|---|---|---|
| steps with the player hidden behind a wall | 677 | 106 |
| steps with the near plane cutting a wall | 85 | 59 |
| camera snaps: p99 / worst (m/step) | 0.79 / 5.9 | 0.06 / 1.0 |
| steps over the jump bar off stairs / on stairs | 141 / 36 | 63 / 14 |

Corvel still has steps with the player hidden or the view cut. These come from **drawn house
geometry that sticks out past the houses' collision boxes**: merged house-front meshes, balconies and trim at the
market steps (79, 22-31), the church square (77, 12, 92) and the harbour stair (144, 7, 27). The camera can't
avoid what it doesn't know is there. That is the first thing for the next pass (BACKLOG). The remaining small
"jumps" (0.1-0.6) are the hard wall clamp trimming the eased boom at a prop's corner.

## Where the camera struggles even at its best (for the level pass)

From the walk's tight spots, where the boom fits under 60% of its length. Width is the free space across the walk
at chest height. A boom of 4.6 m that clears the player's shoulders needs about 7 m.

| Place | Now | Needs |
|---|---|---|
| Corvel, market steps up to the rope walk (79, 23-37), between house sides | 5.0-5.5 m | 7 m, or house fronts without overhangs |
| Corvel, church stair B (81.5, 80-92), between its outer walls | 5 m | 7 m |
| Corvel, the alley steps (38-41, 64-74), between house sides | 5 m | 7 m |
| Corvel, the harbour stair (144, 18-40) | 6 m, rails | 7 m, or lower rails |
| Gull Rock, cliff path's turn (76.9, 24.5) | 4.3-5 m | 7 m |
| Gull Rock, headland edge by the cannon (82-84, 36) | 2.5 m beside the cannon | the cannon 1.5 m further from the path |

## Sources

- [StraySpark: third person and de-occlusion](https://www.strayspark.studio/docs/godot-camera-system/third-person-and-deocclusion) (snap in, ease out)
- [Third-person camera design notes](https://sites.google.com/site/doreturnend/design/design_perspective/design_perspective_third-person) (whiskers: fade, pull in or swing)
- [Unity: a literal edge case for SphereCast](https://discussions.unity.com/t/a-literal-edge-case-for-spherecast/519352) (casts with a radius see obstacles earlier)
