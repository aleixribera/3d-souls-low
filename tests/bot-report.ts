import { attackOf } from '../src/sim/blows.ts'
import { LEVELS } from '../src/sim/content/levels.ts'
import { choosePower, createWorld, equip, mend, present, retake, step } from '../src/sim/world.ts'
import { createBot, STYLES } from '../src/dev/bot.ts'

/**
 * How each kind of player does on each floor, with what they would have been given by then, going on from the last bell
 * after every third toll. Run it after any change to a number: npm run bot [floor|all] [peal] [runs]
 */
const only = process.argv[2], peal = Number(process.argv[3] ?? 0), RUNS = Number(process.argv[4] ?? 12)
/** Nobody should need longer than this for one floor. */
const LIMIT = 60 * 60 * 45
/** Minutes for the whole tower, at least and at most, and the longest a player of this kind may take for one floor. */
const HOURS: Record<string, [least: number, most: number, floor: number]> = { skilled: [90, 150, 14], learning: [105, 190, 20] }
/** The median boss fight that is won, in seconds; the first two are short on purpose. */
const BOSS = (depth: number): [least: number, most: number] => [depth < 2 ? 20 : 38, 130]
const TEAMS = [...Object.entries(STYLES).filter(([name]) => name !== 'only attacks').map(([name, style]) => ({ name, style, size: 1 })), { name: '3 learning', style: STYLES.learning!, size: 3 }]
const wrong: string[] = [], whole = new Map<string, number>(), started = performance.now()
let steps = 0
const middle = (xs: number[]): number => xs.sort((a, b) => a - b)[xs.length >> 1] ?? 0

for (const [depth, floor] of LEVELS.entries()) {
  if (only && only !== 'all' && only !== floor.id) continue
  console.log(`\n${depth + 1} ${floor.name}`)
  for (const { name, style, size } of TEAMS) {
    const minutes: number[] = [], bosses: number[] = [], tolls: number[] = [], lost: number[] = [], hurt: Record<string, number> = {}, where: Record<number, number> = {}
    let stuck = 0
    for (let run = 0; run < RUNS; run++) {
      const world = createWorld(run + 1, size, depth, peal), bots = world.players.map((_, i) => createBot(style, run * 7 + 3 + i))
      for (const p of world.players) { equip(world, p, depth, 0); mend(p) }
      let bossFrom = 0, retakes = 0
      while (world.tick < LIMIT && world.depth === depth && world.stage !== 'falling' && world.stage !== 'won') {
        step(world, bots.map((bot, i) => bot(world, i)))
        steps++
        if (world.stage === 'rest') for (const p of present(world)) { const [first] = world.offers[p.id] ?? []; if (first) choosePower(world, p.id, first) }
        if (world.stage === 'over') { retakes++; retake(world) }
        for (const e of world.events) {
          if (e.type === 'wake' && e.encounter === world.level.encounters.length - 1) bossFrom = world.tick
          if (e.type === 'hurt') hurt[e.attack] = (hurt[e.attack] ?? 0) + 1
          if (e.type === 'toll') where[world.encounter] = (where[world.encounter] ?? 0) + 1
        }
        for (const f of world.foes) if (f.state === 'attack' && !attackOf(f)) throw new Error('attack without data')
      }
      if (world.tick >= LIMIT) { stuck++; continue }
      minutes.push(world.tick / 3600)
      bosses.push((world.tick - bossFrom) / 60 - 3.4)
      tolls.push(world.rung)
      lost.push(retakes)
    }
    const m = middle(minutes), worst = Object.entries(hurt).sort((a, b) => b[1] - a[1]).slice(0, 5).map(([k, n]) => `${k} ${n}`).join(', ')
    whole.set(name, (whole.get(name) ?? 0) + (minutes.length ? m : LIMIT / 3600))
    const limits = HOURS[name]
    if (limits && (stuck || m > limits[2])) wrong.push(`${floor.name}: ${name} needs ${m.toFixed(1)} minutes, and ${stuck} of ${RUNS} get stuck`)
    if (name === 'skilled' && (middle(bosses) < BOSS(depth)[0] || middle(bosses) > BOSS(depth)[1])) wrong.push(`${floor.name}: its boss takes a skilled player ${middle(bosses).toFixed(0)} s`)
    console.log(`${name.padEnd(12)} ${m.toFixed(1).padStart(5)} min  boss ${middle(bosses).toFixed(0).padStart(3)} s  tolls ${middle(tolls)}  back to a bell ${middle(lost)}  stuck ${stuck}  tolls at ${JSON.stringify(where)}  hurt by ${worst}`)
  }
}
console.log('')
for (const [name, m] of whole) {
  console.log(`${name.padEnd(12)} ${m.toFixed(0)} minutes for ${only && only !== 'all' ? 'this' : 'the whole tower'}`)
  const limits = HOURS[name]
  if (limits && (!only || only === 'all') && (m < limits[0] || m > limits[1])) wrong.push(`the whole tower takes someone ${name} ${m.toFixed(0)} minutes`)
}
const ms = performance.now() - started
console.log(`${steps} steps in ${(ms / 1000).toFixed(1)} s: ${((ms * 1000) / steps).toFixed(2)} us a step`)
if (wrong.length && !peal) { console.error(`NOT AS PROMISED:\n  ${wrong.join('\n  ')}`); process.exitCode = 1 }
