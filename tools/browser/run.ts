// A bot plays the built game in real time, from the title to the choice of a power (or the third toll, or the end of the last floor):
// tools/browser/run.sh [style] [seed] [floor]. Floor 0 is someone's first run ever, from the opening on. Pictures every few seconds go to out/run.
import { mkdirSync } from 'node:fs'
import { createWorld, equip } from '../../src/sim/world.ts'
import { openGame } from './page.ts'

const [style = 'skilled', seed = '3', floor = '1'] = process.argv.slice(2), out = 'out/run'
mkdirSync(out, { recursive: true })
const { page, errors, close } = await openGame()
const first = floor === '0'
if (first) {
  await page.evaluate(() => { localStorage.clear(); localStorage.setItem('three-tolls:opened', '') })
  await page.reload()
  await page.waitForFunction(() => (window as any).tolls?.mode?.() === 'title')
  await page.waitForTimeout(500)
}
await page.keyboard.press('Enter')
if (first) for (let i = 0; i < 40 && await page.evaluate(() => (window as any).tolls.mode()) !== 'play'; i++) { await page.screenshot({ path: `${out}/opening-${String(i).padStart(2, '0')}.jpg`, type: 'jpeg', quality: 80 }); await page.waitForTimeout(1500) }
// Whoever begins further down has the powers that a run would have by then.
const had = createWorld(Number(seed), 1, Math.max(0, Number(floor) - 1))
equip(had, had.players[0]!, had.depth, 0)
await page.evaluate(([name, n, floor, powers]) => {
  const w = window as any, t = w.tolls
  if (floor !== '0') t.game.restart(Number(n), Number(floor) - 1)
  t.game.world.players[0].powers = powers
  t.game.pilot = t.bot(name, Number(n))
  w.log = []
  w.frames = []
  let last = performance.now(), key = ''
  const tick = (now: number): void => {
    w.frames.push(now - last)
    last = now
    const world = t.game.world, boss = world.foes.at(-1), next = `${world.stage} floor ${world.depth + 1} encounter ${world.encounter} tolls ${world.tolls} phase ${world.phase} ${world.awake ? 'awake' : ''}`
    if (next !== key) { key = next; w.log.push(`${(world.tick / 60).toFixed(1)} s  ${next}  hp ${Math.round(world.players[0].hp)}  last foe ${Math.round(boss?.hp ?? 0)}`) }
    requestAnimationFrame(tick)
  }
  requestAnimationFrame(tick)
}, [style, seed, floor, had.players[0]!.powers] as const)
const state = (): Promise<{ stage: string; menu: boolean; depth: number; mode: string }> => page.evaluate(() => { const t = (window as any).tolls; return { stage: t.game.world.stage, menu: t.menu.open, depth: t.game.world.depth, mode: t.mode() } })
let shot = 0
const snap = (name = ''): Promise<unknown> => page.screenshot({ path: `${out}/${String(shot++).padStart(3, '0')}${name}.jpg`, type: 'jpeg', quality: 80 })
for (let i = 0; i < 600; i++) {
  await page.waitForTimeout(1900)
  const s = await state()
  if (s.stage === 'fallen' || s.stage === 'falling' || s.stage === 'over' || s.stage === 'won') {
    for (let j = 0; j < 9; j++) { await snap(`-${(await state()).stage}`); await page.waitForTimeout(700) }
    break
  }
  // A bell on the way offers something small: take the second.
  if (s.stage === 'rest' && s.menu) { await snap('-rest'); await page.keyboard.press('ArrowRight'); await page.waitForTimeout(300); await snap('-rest'); await page.keyboard.press('Enter'); continue }
  if (i % (first ? 2 : 5) === 0) await snap()
}
const end = await state()
if (end.stage === 'falling' && end.menu) {
  await page.keyboard.press('ArrowRight')
  await page.waitForTimeout(200)
  await snap('-chosen')
  await page.keyboard.press('Enter')
  await page.waitForTimeout(2600)
  await snap('-landed')
}
const { log, frames, last } = await page.evaluate(() => { const w = window as any, p = w.tolls.game.world.players[0]; return { log: w.log as string[], frames: w.frames as number[], last: `floor ${w.tolls.game.world.depth + 1}, powers ${JSON.stringify(p.powers)}, stage ${w.tolls.game.world.stage}` } })
frames.sort((a, b) => b - a)
const worst = frames.slice(0, Math.max(1, Math.floor(frames.length / 100)))
console.log(log.join('\n'))
console.log(`ended on: ${last}`)
console.log(`${frames.length} frames, average ${(1000 * frames.length / frames.reduce((a, b) => a + b, 0)).toFixed(1)} fps, 1% low ${(1000 * worst.length / worst.reduce((a, b) => a + b, 0)).toFixed(1)}`)
console.log(errors.length ? `PAGE ERRORS\n${[...new Set(errors)].slice(0, 12).join('\n---\n')}` : 'no page errors')
await close()
