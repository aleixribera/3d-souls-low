import { attackOf } from '../src/sim/blows.ts'
import { createWorld, step } from '../src/sim/world.ts'
import { createBot, STYLES } from '../src/dev/bot.ts'

/** How each kind of player does over many runs of the first floor. Run it after any change to a number. */
const RUNS = 60
const started = performance.now()
let steps = 0
const wrong: string[] = []
/** What the duel promises, by style: the share of runs won, at least and at most. */
const WINS: Record<string, [least: number, most: number]> = { 'only attacks': [0, 0], 'only dashes': [0, 0.05], 'new player': [0, 0.3], learning: [0.7, 1], '2 learning': [0.7, 1], '4 learning': [0.7, 1], skilled: [0.95, 1], perfect: [1, 1] }
const TEAMS = [...Object.entries(STYLES).map(([name, style]) => ({ name, style, size: 1 })), ...[2, 4].map((size) => ({ name: `${size} learning`, style: STYLES.learning!, size }))]
for (const { name, style, size } of TEAMS) {
  let won = 0, tolls = 0, stuck = 0
  const boss: number[] = [], level: number[] = [], hurt: Record<string, number> = {}
  for (let run = 0; run < RUNS; run++) {
    const world = createWorld(run + 1, size), bots = world.players.map((_, i) => createBot(style, run * 7 + 3 + i))
    let bossFrom = 0
    for (; world.tick < 60 * 900 && world.stage !== 'over' && world.stage !== 'falling'; steps++) {
      step(world, bots.map((bot, i) => bot(world, i)))
      for (const e of world.events) {
        if (e.type === 'wake' && e.encounter === world.level.encounters.length - 1) { bossFrom = world.tick; if (!level[run]) level[run] = world.tick / 60 }
        if (e.type === 'hurt') hurt[e.attack] = (hurt[e.attack] ?? 0) + 1
      }
      for (const f of world.foes) if (f.state === 'attack' && !attackOf(f)) throw new Error('attack without data')
    }
    tolls += world.tolls
    if (world.stage === 'falling') {
      won++
      boss.push((world.tick - bossFrom) / 60 - 3.4)
    } else if (world.stage !== 'over') stuck++
  }
  boss.sort((a, b) => a - b)
  const [least, most] = WINS[name]!, middle = boss[boss.length >> 1]
  if (won / RUNS < least || won / RUNS > most) wrong.push(`${name} wins ${won} of ${RUNS}`)
  if (stuck) wrong.push(`${name} gets stuck ${stuck} times`)
  if (least > 0.5 && middle && (middle < 60 || middle > 120)) wrong.push(`${name} needs ${middle.toFixed(0)} s for the boss`)
  const mid = (xs: number[]): string => (xs.length ? xs[xs.length >> 1]!.toFixed(0) : '-')
  console.log(`${name.padEnd(13)} wins ${((won / RUNS) * 100).toFixed(0).padStart(3)}%  tolls ${(tolls / RUNS).toFixed(2)}  boss ${mid(boss)} s  to boss ${mid(level.filter(Boolean).sort((a, b) => a - b))} s  stuck ${stuck}  hurt by ${JSON.stringify(hurt)}`)
}
const ms = performance.now() - started
console.log(`${steps} steps in ${(ms / 1000).toFixed(1)} s: ${((ms * 1000) / steps).toFixed(2)} us a step`)
if (wrong.length) { console.error(`NOT AS PROMISED: ${wrong.join('; ')}`); process.exitCode = 1 }
