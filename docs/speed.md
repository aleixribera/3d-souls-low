# Speed: PLAN P1 on the Fedora laptop

## Straight to the title (pass 301)

Aleix, 2026-12-04: "the starting showcase animation can be removed, straight menu, super fast load". A launch on a new
version used to show "Press any key", wait for the whole page to load, then play the 30 s showcase before the title.
Now the page opens on the title; the title's Tutorial still plays the showcase.

Page open to a usable title (`node tools/menu-time.cjs --runs 3`: not #dev, not taken for an automated browser, so a
real launch's showcase and gate count; the gate is pressed at once). Median of 3, ms, headless Chromium on the laptop
(`remote-test`, load 6-11 from other passes):

| open | main 0d04ea37 | showcase off |
|---|---|---|
| first visit (empty storage) | 36850 | 5687 |
| second open | 3480 | 5239 |

The second open is the same before and after (no showcase on a version already seen); its spread is the laptop's load.
What is left before the title is script loading, one file after another on main; PR #15 downloads them all at once.
