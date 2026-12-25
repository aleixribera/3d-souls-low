import { attackOf } from '../src/sim/blows.ts'
import { LEVELS } from '../src/sim/content/levels.ts'
import { createWorld, mend, step, threeFor } from '../src/sim/world.ts'
import { createBot, STYLES } from '../src/dev/bot.ts'

/** How each kind of player does over many runs of each floor, with a power for every floor before it. Run it after any change to a number. */
const RUNS = 60
const started = performance.now()
let steps = 0
const wrong: string[] = []
/** What the duel promises, by style: the share of runs won, at least and at most. */
const WINS: Record<string, [least: number, most: number]> = { 'only attacks': [0, 0], 'only dashes': [0, 0.1], learning: [0.7, 1], '2 learning': [0.7, 1], '4 learning': [0.7, 1], skilled: [0.95, 1], perfect: [1, 1] }
/** By floor: who it is made for, and how often someone new to the game gets through it. The first one lets most of them down the stairs. */
const FLOORS: { made: string; fresh: [least: number, most: number] }[] = [{ made: 'new player', fresh: [0.45, 0.8] }, { made: 'learning', fresh: [0.02, 0.4] }, { made: 'learning', fresh: [0, 0.3] }, { made: 'learning', fresh: [0, 0.2] }, { made: 'learning', fresh: [0, 0.2] }]
/** Every boss fight that was won, by floor, whoever won it. */
const fights: number[][] = LEVELS.map(() => [])
const TEAMS = [...Object.entries(STYLES).map(([name, style]) => ({ name, style, size: 1 })), ...[2, 4].map((size) => ({ name: `${size} learning`, style: STYLES.learning!, size }))]
/** A floor's name, or nothing for all of them; and which peal, from 0. Only the first is held to what is promised. */
const only = process.argv[2], peal = Number(process.argv[3] ?? 0)
for (const [depth, floor] of LEVELS.entries()) for (const { name, style, size } of TEAMS) {
  if (only && only !== 'all' && only !== floor.id) continue
  if (name === 'only attacks') console.log(`\n${floor.name}`)
  let won = 0, tolls = 0, stuck = 0
  const boss: number[] = [], level: number[] = [], hurt: Record<string, number> = {}
  for (let run = 0; run < RUNS; run++) {
    const world = createWorld(run + 1, size, depth, peal), bots = world.players.map((_, i) => createBot(style, run * 7 + 3 + i))
    for (const p of world.players) { for (let i = 0; i < depth; i++) p.powers.push(threeFor(world, p)[0]!); mend(p) }
    let bossFrom = 0
    for (; world.tick < 60 * 900 && world.stage !== 'over' && world.stage !== 'falling' && world.stage !== 'won'; steps++) {
      step(world, bots.map((bot, i) => bot(world, i)))
      for (const e of world.events) {
        if (e.type === 'wake' && e.encounter === world.level.encounters.length - 1) { bossFrom = world.tick; if (!level[run]) level[run] = world.tick / 60 }
        if (e.type === 'hurt') hurt[e.attack] = (hurt[e.attack] ?? 0) + 1
      }
      for (const f of world.foes) if (f.state === 'attack' && !attackOf(f)) throw new Error('attack without data')
    }
    tolls += world.tolls
    if (world.stage === 'falling' || world.stage === 'won') {
      won++
      boss.push((world.tick - bossFrom) / 60 - 3.4)
    } else if (world.stage !== 'over') stuck++
  }
  boss.sort((a, b) => a - b)
  fights[depth]!.push(...boss)
  const [least, most] = WINS[name] ?? FLOORS[depth]!.fresh, middle = boss[boss.length >> 1]
  if (won / RUNS < least || won / RUNS > most) wrong.push(`${floor.name}: ${name} wins ${won} of ${RUNS}`)
  if (stuck) wrong.push(`${floor.name}: ${name} gets stuck ${stuck} times`)
  if (name === FLOORS[depth]!.made && !(middle! >= 60 && middle! <= 120)) wrong.push(`${floor.name}: ${name} needs ${middle?.toFixed(0)} s for the boss`)
  const mid = (xs: number[]): string => (xs.length ? xs[xs.length >> 1]!.toFixed(0) : '-')
  console.log(`${name.padEnd(13)} wins ${((won / RUNS) * 100).toFixed(0).padStart(3)}%  tolls ${(tolls / RUNS).toFixed(2)}  boss ${mid(boss)} s  to boss ${mid(level.filter(Boolean).sort((a, b) => a - b))} s  stuck ${stuck}  hurt by ${JSON.stringify(hurt)}`)
}
for (const [depth, all] of fights.entries()) {
  if (!all.length) continue
  const middle = all.sort((a, b) => a - b)[all.length >> 1]!
  console.log(`${LEVELS[depth]!.name}: the median of all ${all.length} boss fights won is ${middle.toFixed(1)} s`)
  if (middle < 60 || middle > 120) wrong.push(`${LEVELS[depth]!.name}: the median boss fight takes ${middle.toFixed(1)} s`)
}
const ms = performance.now() - started
console.log(`${steps} steps in ${(ms / 1000).toFixed(1)} s: ${((ms * 1000) / steps).toFixed(2)} us a step`)
if (wrong.length && !peal) { console.error(`NOT AS PROMISED: ${wrong.join('; ')}`); process.exitCode = 1 }
