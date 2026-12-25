# Three Tolls

`VISION.md` wins, then `PLAN.md`. The old game is the git tag `pirate-final`; copy nothing from it without a reason.

- `src/sim/`: the rules. Pure TypeScript, fixed 60 Hz step, seeded, no DOM and no three.js. It owns all game state and
  emits events. It must run unchanged in Node: the tests, the bots and the co-op server use it.
- `src/view/`: draws the sim and listens to its events. It never changes the sim.
- `src/ui/`: menus, HUD, input.
- `src/net/wire.ts`, `server/room.ts`, `src/game/team.ts`: co-op. The server moves the foes and the run; each machine moves
  its own player and judges every blow on it. Read the rules at the top of `server/room.ts` before touching them, and
  break the code on purpose to see `tests/team.test.ts` catch it. In a browser: `tools/browser/team.sh 3 100`.
- Attacks are data (`src/sim/content/foes/`): when a blow lands is one number. The sound and effects follow it; the
  animation has a key at that time, and a test holds the two together.
- Models: `tools/blender/*.py`, run on the laptop with `tools/blender/build.sh`, exported to `public/models/`.
- A long level is a list of rooms (`src/sim/content/ways.ts`): the rules, the model (`tools/blender/way.py`) and the pictures all come
  from it. Change a room and its model must be built again, or players walk on air.
- Tests: `remote-test npm test`. Bot fights: `remote-test npm run bot`.
