import { LEVELS } from '../src/sim/content/levels.ts'
import { choosePower, createWorld, retake, step } from '../src/sim/world.ts'
import { createBot, STYLES } from '../src/dev/bot.ts'

/**
 * How long the whole tower takes someone who is good with games and sees it for the first time: one bot goes all the way
 * down, learning each blow by meeting it, and stops where a person does. The stops are guesses, printed apart from what
 * is played: npm run length [runs]
 */
const RUNS = Number(process.argv[2] ?? 8), STOPS = {
  /** The opening and the ending. */
  tales: 60,
  /** Getting one's breath and bearings after every won fight. */
  fight: 4,
  /** Reading three choices, at a bell and during a fall, and pressing on after the third toll. */
  rest: 7, fall: 10, over: 4,
}
const middle = (xs: number[]): number => xs.toSorted((a, b) => a - b)[xs.length >> 1]!
const played: number[][] = LEVELS.map(() => []), stopped: number[][] = LEVELS.map(() => []), tolls: number[][] = LEVELS.map(() => []), whole: number[] = []
for (let run = 0; run < RUNS; run++) {
  const world = createWorld(run + 1), bot = createBot(STYLES['first time']!, run * 7 + 3)
  const play = LEVELS.map(() => 0), stop = LEVELS.map(() => 0), toll = LEVELS.map(() => 0)
  while (world.stage !== 'won' && world.tick < 60 * 3600 * 12) {
    const at = world.depth
    step(world, [bot(world)])
    play[at]!++
    for (const e of world.events) {
      if (e.type === 'cleared') stop[at]! += STOPS.fight
      if (e.type === 'toll') toll[at]!++
    }
    if (world.stage === 'rest') stop[at]! += STOPS.rest
    if (world.stage === 'over') { stop[at]! += STOPS.over; retake(world) }
    if (world.stage === 'rest' || world.stage === 'falling') {
      const [first] = world.offers[0] ?? []
      if (first) { if (world.stage === 'falling') stop[at]! += STOPS.fall; choosePower(world, 0, first) }
    }
  }
  LEVELS.forEach((_, i) => { played[i]!.push(play[i]! / 3600); stopped[i]!.push(stop[i]! / 60); tolls[i]!.push(toll[i]!) })
  whole.push(play.reduce((a, b) => a + b) / 3600 + (stop.reduce((a, b) => a + b) + STOPS.tales) / 60)
}
LEVELS.forEach(({ name }, i) => console.log(`${String(i + 1).padStart(2)} ${name.padEnd(20)} ${middle(played[i]!).toFixed(1).padStart(5)} min played, ${middle(stopped[i]!).toFixed(1)} stopped, falls ${middle(tolls[i]!)}`))
console.log(`the whole tower: ${middle(whole).toFixed(0)} minutes, from ${Math.min(...whole).toFixed(0)} to ${Math.max(...whole).toFixed(0)}`)
