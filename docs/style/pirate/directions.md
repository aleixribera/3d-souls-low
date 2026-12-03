# Style boards for the pirate world: the directions

The boards (`docs/style/board-*.jpg`, `docs/style/compare.jpg`) are drawn by the game itself, in a harbour block-out
(`js/levels/style-harbour.js`, `tools/style-boards/harbour-dress.js`), on the Normal preset at 100% render scale:
`node tools/browser-lock.cjs run style-boards -- node tools/style-boards.cjs all`. Each direction's settings are data in
`tools/style-boards/directions.cjs`; its screens are `tools/style-boards/ui.cjs`. Nothing here ships to players.

Every direction keeps the rules in VISION.md: cel-shaded, baked light, simple shapes, 60 fps on Normal on integrated
graphics. References are for patterns only: no names, characters, symbols or looks are copied. Nothing is drawn from
One Piece (no wanted posters, no skull flags, no lettered sounds of its own).

## Nine candidates

| Candidate | What it would take, and from where | Kept? |
| --- | --- | --- |
| Bright and Bold | Today's look C (docs/story/looks.jpg) under a noon sun | Kept: the baseline |
| Trade Wind | The Wind Waker: a flat toon sea, big round clouds with coloured undersides, puff-star hits. Animal Crossing: sun-bleached island colours | Kept |
| Sakuga | Guilty Gear Xrd and Strive: hard two-tone shading, a rim light, coloured line art. Dragon Ball FighterZ: impact frames, speed lines | Kept |
| Ink and Tone | MadWorld: black and white with one spot colour. Manga page craft: screentone, focus lines, hand-lettered sounds, panel-cut scenes | Kept |
| Pop Print | Jet Set Radio: fat outlines, flat loud colour. Hi-Fi Rush: comic lettering in 3D. Into the Spider-Verse: halftone, offset-print shift | Kept |
| Clear Line | Ligne claire comics and Sable: flat colour, no shading, an even line | Dropped: too close to Trade Wind at a glance, and with no shading the wind-ups lose their form |
| Golden Hour | Late-afternoon warm light, long shadows | Dropped: Aleix passed on look B (golden hour) on 2026-11-20 |
| Painted Storybook | Painterly fills, brush texture | Dropped: Aleix chose cel over paint on 2026-11-20, and the brush filter costs too much on Normal |
| Toy Diorama | Tilt-shift, plastic toys | Dropped: not cel, and tilt-shift blur is a costly pass |

## What each board's engine changes are

All five use the game's own style system (`js/data/styles.js` fields: bands, body bands, ink, tint, saturation, exposure)
plus four fields added for the boards only, in the page's copy of `js/style-lab.js`
(`tools/style-boards/style-lab-patch.cjs`): `rimBody` (a hard rim light on bodies, in their own shader), `inkRgb` and
`inkSat` (coloured line art), `manga` (screentone, ink and spot colours), `hitFx` (speed lines, impact frame, print
shift: off until a hit). None adds a render pass: they are instructions in the passes the game already draws. By day
the bloom threshold is 2.2 (at 1.0 every sunlit wall bloomed); Ink and Tone turns bloom off (strength 0).
