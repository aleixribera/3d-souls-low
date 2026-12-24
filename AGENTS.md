# Three Tolls

`VISION.md` wins, then `PLAN.md`. The old game is the git tag `pirate-final`; copy nothing from it without a reason.

- `src/sim/`: the rules. Pure TypeScript, fixed 60 Hz step, seeded, no DOM and no three.js. It owns all game state and
  emits events. It must run unchanged in Node: the tests, the bots and the co-op server use it.
- `src/view/`: draws the sim and listens to its events. It never changes the sim.
- `src/ui/`: menus, HUD, input.
- Attacks are data (`src/sim/content/foes.ts`): when a blow lands is one number. The sound and effects follow it; the
  animation has a key at that time, and a test holds the two together.
- Models: `tools/blender/*.py`, run on the laptop with `tools/blender/build.sh`, exported to `public/models/`.
- Tests: `remote-test npm test`. Bot fights: `remote-test npm run bot`.
