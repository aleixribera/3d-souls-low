'use strict';
// Rebuild guard: four seeded 40 s fights (a bot against hollows, the Pillager Captain, a mixed crew, Corvel's officers), every foe's and
// the bot's state each half-second, hashed. A slice moved into src/sim must leave the hash unchanged: run it here and on
// the commit before (a git worktree with node_modules linked) and compare.
// node tools/sim-replay-hash.cjs [repo root] [out file]
const path = require('path'), crypto = require('crypto');
const { createSimulation } = require(path.join(process.argv[2] || path.join(__dirname, '..'), 'server/headless.cjs'));
const out = [];
for (const [boss, kin] of [['hollow', Array(4).fill('hollow')], ['pillagerCaptain', []], ['hollow', ['rogue', 'rogue', 'hollow']], ['harpooner', ['doorBrute', 'firstMate', 'powderMonkey']]]) {
  const sim = createSimulation({ seed: 11 }); sim.addBot('quill'); sim.start('arena', boss, kin); sim.setPlayers([]);
  const { Game, bot, bots } = sim.inspect(), b = [...bots.values()][0];
  let seed = 17; b.brain = bot.create(b.profile, () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; }); b.body.ctl = b.brain.hands;
  for (let t = 0; t < 60 * 40; t++) {
    sim.tick(1 / 60);
    if (t % 30 === 0) {
      const s = Game.enemies.map(e => [e.state, e.x.toFixed(4), e.z.toFixed(4), e.hp.toFixed(3), e.attack && e.attack.id]).concat([...sim.inspect().bots.values()].map(b => [b.body.state, b.body.x.toFixed(4), b.body.hp.toFixed(3)]));
      out.push(JSON.stringify(s));
    }
  }
}
console.log(out.length, crypto.createHash('sha1').update(out.join('\n')).digest('hex'));
if (process.argv[3]) require('fs').writeFileSync(process.argv[3], out.join('\n'));
