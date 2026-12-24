import { attackOf } from '../src/sim/blows.ts'
import { choosePower, createWorld, step } from '../src/sim/world.ts'
import { createBot, type Style } from '../src/dev/bot.ts'

/** How each kind of player does over many runs of the first floor. Run it after any change to a number. */
const STYLES: Record<string, Style> = {
  'only attacks': { mash: true },
  'new player': { error: 0.16, nerve: 0.7 },
  'learning': { error: 0.11, nerve: 0.9 },
  'skilled': { error: 0.06, nerve: 0.97 },
  'perfect': { error: 0 },
  'only dashes': { error: 0.08, nerve: 0.95, dashOnly: true },
}
const RUNS = 60
const started = performance.now()
let steps = 0
for (const [name, style] of Object.entries(STYLES)) {
  let won = 0, tolls = 0, stuck = 0
  const boss: number[] = [], level: number[] = [], hurt: Record<string, number> = {}
  for (let run = 0; run < RUNS; run++) {
    const world = createWorld(run + 1), bot = createBot(style, run * 7 + 3)
    let bossFrom = 0
    for (; world.tick < 60 * 900 && world.stage !== 'over' && world.stage !== 'falling'; steps++) {
      step(world, [bot(world)])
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
      choosePower(world, 0, world.offers[0]![0]!)
    } else if (world.stage !== 'over') stuck++
  }
  boss.sort((a, b) => a - b)
  const mid = (xs: number[]): string => (xs.length ? xs[xs.length >> 1]!.toFixed(0) : '-')
  console.log(`${name.padEnd(13)} wins ${((won / RUNS) * 100).toFixed(0).padStart(3)}%  tolls ${(tolls / RUNS).toFixed(2)}  boss ${mid(boss)} s  to boss ${mid(level.filter(Boolean).sort((a, b) => a - b))} s  stuck ${stuck}  hurt by ${JSON.stringify(hurt)}`)
}
const ms = performance.now() - started
console.log(`${steps} steps in ${(ms / 1000).toFixed(1)} s: ${((ms * 1000) / steps).toFixed(2)} us a step`)
