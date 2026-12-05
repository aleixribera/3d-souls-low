# Aleix's third play of the Captain's island (2026-12-05)

One full play of the playable island 1. His words are quoted as he wrote them ("Honestly, good job!"); the check
under each says how a pass proves it met. PLAN S4 puts this list first, with the second play's open notes. Camera,
combat and player fixes reach Boss Rush too, its balance held (`tools/rush-curve.cjs`).

## The camera (first: it blocks play)

1. "Why does the camera not rotate now? I keep walking in the opposite direction of the camera and it doesn't move."
   "Yes, I am running laterally, and the camera doesn't straighten up." "The mouse is meant to never be used, so the
   player will never rotate the camera by themselves." The camera turns itself to sit behind where the player runs,
   smoothly, at any heading. Check: a scripted run that walks back toward the camera, then sideways, for 3 s each:
   the camera ends within 30 degrees of behind the player both times; a video of it.
2. "After clearing a zone, it always gets stuck looking backwards, and doesn't let me advance." Check: after each
   cleared group in Corvel, within 2 s the camera faces the way on (`tools/camera-walk.cjs` extended), and the
   player can walk on with no input but forward.
3. "Both the movement and camera when running straight and moving left/right a bit shouldn't cause this whole
   shaking, the camera should be smooth." Check: a scripted run straight with small left-right taps: camera yaw and
   position have no reversal faster than the player's own turn (no jitter), shown on a video.

13. After v7.307.0 (2026-12-05), first of all: "One last camera tweak, it should straighten to where the character is
    looking as well, and on the tutorial area, I am having trouble completing the missions because of the camera as
    well." The camera settles behind where the player faces, not only where he runs, when he stops or turns on the
    spot. Check: a scripted turn on the spot and a stop after a sideways run: within 1.5 s the camera sits within 20
    degrees of behind his facing, smoothly; and a fresh reader plays every tutorial task on the keyboard alone and
    names no task the camera made hard (each task's target in view while doing it, a frame per task).

## Teaching and reading

4. "The ship is not intuitive, although it has the camera showing it, we have to add something that makes the player
   know it must go there and interact." And: "I really like the end of the level's ship camera with the ship's wheel
   glowing, do that for the tutorial and even more clear." Check: the tutorial's ship gets the glowing-wheel shot,
   clearer than the level's end; a fresh reader playing as a new player reaches the ship and uses it with no help.
5. "Teach the dash-attack, it is key for this game, and make sure the player knows it well, because if not, combat
   can be frustrating." Check: the tutorial has a step that is passed only by landing dash-attacks (3 of them), and
   a fresh new-player reader uses it unprompted in the first fight after.
6. "What is the door's enemy 3 icons above his head? I got confused playing it." Each mark over a foe is explained
   where it first shows, or cut. Check: a fresh reader names what every mark over every Corvel foe means.

## Foes and placement

7. "Be careful where you spawn your enemies, right now, there are some weird placements, and some cinematics are a
   bit weird because one might stand in front of the other." Check: every foe stands where the place explains it;
   in every intro or scene shot, the subject is not hidden by another figure (a frame per shot).
8. "Be careful with the ship arena, there are bugs." Check: a glitch sweep (`tools/glitch-sweep.cjs`) and a full
   fight in the ship arena, falls, clipping and stuck spots found and fixed, frames.
9. Foes and bosses wildly varied (now a VISION rule): "Enemies should not just be the static tougher with more hp and
   attacks like bosses. Some should have crazy movement, fast, side to side, etc ... innovate, think outside the box,
   try cool shit out." For this island: at least one Corvel foe whose threat is its movement, not its health.
10. "I really like the idea of the miniboss in each level. Future levels can even have 2! ... I liked the boosting
    this miniboss does, keep exploring new ideas." (A VISION rule; Corvel's miniboss stays.)
12. "I don't like how some enemies just walk slightly back and then you can't hit them, they should push you back
    through attacks, danger, them parrying, blocking, not by moving centimeters out." No foe backs off a few steps
    to dodge the player's reach. Check: a scripted fight against every Corvel foe type: no foe steps back out of the
    player's reach more than once per 10 s unless it is a ranged foe keeping its distance or a dash on its tell;
    foes answer pressure with attacks, blocks and parries (each seen in the log).

## The player

11. "Remove the shield from the player, refine its animations." Check: no shield on the player in Story, Rush or the
    menus; block and parry still read (a frame of each); a judge on the player's idle, run, attacks and block at the
    game camera.

## Kept

- "I really like Berthil!" Big Bertil's look stays (pass 358, cut at 5/10 by the judges, liked by Aleix).
