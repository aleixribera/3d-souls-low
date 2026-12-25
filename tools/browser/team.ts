// Several browsers go down together over a line with added lag: tools/browser/team.sh [players] [lag in ms, there and back]
// One of them loses its line in the boss fight and comes back, and another reloads its page. Pictures go to out/team.
// STYLE='only attacks' has all of them lose, and then go down again. FLOORS=4 goes on to the end of the tower.
import { spawn } from 'node:child_process'
import { mkdirSync } from 'node:fs'
import { connect, createServer, type Socket } from 'node:net'
import { chromium, type Page } from 'playwright'
import { SIZE } from './page.ts'

const size = Number(process.argv[2] ?? 3), lag = Number(process.argv[3] ?? 100), floors = Number(process.env.FLOORS ?? 1), out = 'out/team', live = process.env.GAME || undefined
mkdirSync(out, { recursive: true })
const server = live ? undefined : spawn('node', ['server/main.ts'], { env: { ...process.env, PORT: '4180' }, stdio: 'inherit' })
// The added lag: every byte waits half of it on the way in and half on the way out. A line can also be cut, and kept cut.
const target = live ? undefined : { port: 4180, host: '127.0.0.1' }, lines = new Map<number, Set<Socket>>(), shut = new Set<number>()
const later = (from: Socket, to: Socket): void => {
  from.on('data', (d) => setTimeout(() => { if (!to.destroyed) to.write(d) }, lag / 2))
  from.on('close', () => setTimeout(() => to.destroy(), lag / 2))
  from.on('error', () => to.destroy())
}
if (target) for (let i = 0; i < size; i++) {
  const mine = new Set<Socket>()
  lines.set(i, mine)
  createServer((a) => {
    if (shut.has(i)) { a.destroy(); return }
    const b = connect(target)
    for (const s of [a, b]) { s.setNoDelay(true); mine.add(s) }
    later(a, b)
    later(b, a)
  }).listen(4200 + i)
}
for (let i = 0; server && i < 100 && !await fetch('http://127.0.0.1:4180/healthz').then((r) => r.ok, () => false); i++) await new Promise((r) => setTimeout(r, 200))
const browser = await chromium.launch({ headless: false, args: ['--ozone-platform=wayland', '--use-angle=gl', '--ignore-gpu-blocklist', '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows'] })
const pages: Page[] = [], errors: string[] = []
const fail = async (e: unknown): Promise<never> => {
  console.log(`FAILED: ${String(e).slice(0, 600)}\n${errors.join('\n')}`)
  for (const [i, page] of pages.entries()) await page.screenshot({ path: `${out}/failed-${i}.png`, timeout: 4000 }).catch(() => {})
  server?.kill()
  process.exit(1)
}
server?.on('exit', (code) => { if (code) void fail('the server stopped: is another one on its port?') })
process.on('uncaughtException', (e) => { void fail(e) })
process.on('unhandledRejection', (e) => { void fail(e) })
const watch = (page: Page, i: number, style: string): Promise<void> => page.evaluate(([n, name]) => {
  const w = window as any, t = w.tolls
  w.seen = { deflect: 0, evade: 0, hurt: 0, block: 0, frames: 0 }
  t.game.pilot = t.bot(name, n + 5)
  const after = t.game.after.bind(t.game)
  t.game.after = (events: any[]) => { for (const e of events) if (e.player === t.game.session.me && e.type in w.seen) w.seen[e.type]++; after(events) }
  const f = (): void => { w.seen.frames++; requestAnimationFrame(f) }
  f()
}, [i, style] as const)
const press = async (page: Page, label: RegExp): Promise<void> => {
  await page.waitForFunction((l) => [...document.querySelectorAll('#menu button')].some((b) => new RegExp(l).test(b.textContent!)), label.source, { timeout: 15000 })
  await page.locator('#menu button', { hasText: label }).first().click()
}
const open = async (i: number): Promise<void> => {
  const page = pages[i]!
  if (page.url().startsWith('http')) await page.reload()
  else await page.goto(`${live ?? `http://localhost:${4200 + i}/`}#dev`)
  await page.waitForFunction(() => 'tolls' in window && typeof (window as any).tolls.mode === 'function' && document.getElementById('veil')!.classList.contains('off'), undefined, { timeout: 30000 })
}
const joined = (page: Page): Promise<unknown> => page.waitForFunction(() => (window as any).tolls.mode() === 'play', undefined, { timeout: 20000 })
for (let i = 0; i < size; i++) {
  const page = await (await browser.newContext({ viewport: process.env.PHONE ? SIZE : { width: 960, height: 540 } })).newPage()
  pages.push(page)
  page.on('pageerror', (e) => errors.push(`${i}: ${e.message}\n${e.stack?.slice(0, 500)}`))
  page.on('console', (m) => { if (m.type() === 'error') errors.push(`${i}: ${m.text().slice(0, 300)}`) })
  await page.addInitScript(() => { Element.prototype.requestPointerLock = async () => {} })
  await open(i)
  await press(page, /Go down together/)
  if (i === 1) { await page.waitForTimeout(500); await page.screenshot({ path: `${out}/menu.png` }) }
  await press(page, i ? /^Join/ : /Open a new tower/)
  await joined(page)
}
const styles = process.env.STYLE ? Array<string>(4).fill(process.env.STYLE) : ['skilled', 'perfect', 'learning', 'skilled']
for (let i = 0; i < size; i++) await watch(pages[i]!, i, styles[i]!)
interface State { stage: string; last: number; depth: number; encounter: number; awake: boolean; tolls: number; boss: number; team: string; menu: boolean; seen: Record<string, number>; me: number; tick: number }
const state = (i: number): Promise<State> => pages[i]!.evaluate(() => {
  const w = window as any, t = w.tolls, world = t.game.world
  return { stage: world.stage, last: world.level.encounters.length - 1, depth: world.depth, encounter: world.encounter, awake: world.awake, tolls: world.tolls, boss: Math.round(world.foes.at(-1)?.hp ?? 0), me: t.game.session.me, tick: world.tick, menu: t.menu.open, seen: w.seen,
    team: world.players.map((p: any) => (p.away ? 'away' : `${p.state === 'down' ? 'down' : Math.round(p.hp)}`)).join(' ') }
})
const started = Date.now()
const say = (text: string): void => console.log(`${((Date.now() - started) / 1000).toFixed(1).padStart(6)} s  ${text}`)
let key = '', shot = 0, cut = 0, reloaded = false
for (; Date.now() - started < 600_000 * floors + 100_000;) {
  await pages[0]!.waitForTimeout(400)
  const s = await state(0), now = `floor ${s.depth + 1} fight ${s.encounter} ${s.awake ? 'on' : 'off'} ${s.stage} tolls ${s.tolls}`
  if (now !== key) { key = now; say(`${now}  team: ${s.team}`) }
  if (shot++ % 50 === 0) for (let i = 0; i < Math.min(size, 2); i++) await pages[i]!.screenshot({ path: `${out}/${String(shot).padStart(4, '0')}-${i}.jpg`, type: 'jpeg', quality: 80 })
  if (target && size > 1 && !cut && s.encounter === s.last && s.awake) {
    await pages[0]!.waitForTimeout(6000)
    const last = size - 1, was = await state(last)
    shut.add(last)
    for (const line of lines.get(last)!) line.destroy()
    cut = 1
    await pages[0]!.waitForTimeout(3000)
    say(`player ${last + 1} lost its line with ${was.team.split(' ')[last]} health; the others see: ${(await state(0)).team}`)
    await pages[last]!.screenshot({ path: `${out}/lost.png` })
    await pages[0]!.screenshot({ path: `${out}/lost-seen.png` })
    shut.delete(last)
    await pages[0]!.waitForTimeout(3000)
    say(`player ${last + 1} is back as player ${(await state(last)).me + 1}; the others see: ${(await state(0)).team}`)
  } else if (target && size > 2 && cut && !reloaded && s.encounter === s.last && s.stage === 'play') {
    reloaded = true
    const before = await state(1)
    await open(1)
    await press(pages[1]!, /Go down together/)
    await press(pages[1]!, /Back to your team/)
    await joined(pages[1]!)
    await watch(pages[1]!, 1, styles[1]!)
    await pages[0]!.waitForTimeout(1500)
    say(`player 2 reloaded the page with ${before.team.split(' ')[1]} health and is back as player ${(await state(1)).me + 1}; the others see: ${(await state(0)).team}`)
  }
  if (s.stage === 'rest' && s.menu) {
    await pages[0]!.waitForTimeout(800)
    await pages[0]!.screenshot({ path: `${out}/rest-${s.depth + 1}-${s.encounter}.png` })
    for (const page of pages) if (await page.evaluate(() => (window as any).tolls.menu.open)) await page.keyboard.press('Enter')
    await pages[0]!.waitForTimeout(800)
  }
  if (s.stage === 'falling' && s.menu) {
    for (let i = 0; i < size; i++) await pages[i]!.screenshot({ path: `${out}/fall-${i}.png` })
    for (const page of pages) if (await page.evaluate(() => (window as any).tolls.menu.open)) { await page.keyboard.press('Enter'); await page.waitForTimeout(500) }
    await pages[0]!.waitForTimeout(2000)
    for (let i = 0; i < size; i++) await pages[i]!.screenshot({ path: `${out}/landed-${s.depth + 2}-${i}.png` })
    if (s.depth + 1 >= floors) break
  }
  if (s.stage === 'over' || s.stage === 'won') {
    // The ending plays by itself; one of them watches a little of it, and all skip the rest.
    if (s.stage === 'won') {
      await pages[0]!.waitForTimeout(9000)
      for (let i = 0; i < size; i++) await pages[i]!.screenshot({ path: `${out}/ending-${i}.png` })
      for (const page of pages) await page.keyboard.press('Enter')
    }
    for (const page of pages) await page.waitForFunction(() => (window as any).tolls.menu.open)
    await pages[0]!.waitForTimeout(1500)
    for (let i = 0; i < size; i++) await pages[i]!.screenshot({ path: `${out}/${s.stage}-${i}.png` })
    // Someone who reloads now still gets to see how it ended.
    if (size > 1) {
      await open(1)
      await press(pages[1]!, /Go down together/)
      await press(pages[1]!, /Back to your team/)
      await pages[1]!.waitForFunction(() => (window as any).tolls.mode() === 'over', undefined, { timeout: 20000 })
      say('player 2 reloaded after the end and sees it')
      await watch(pages[1]!, 1, styles[1]!)
    }
    await press(pages[0]!, /Go down again/)
    for (const page of pages) await joined(page)
    await pages[0]!.waitForTimeout(1000)
    say(`one pressed "Go down again"; now each has: ${(await Promise.all(pages.map(async (_, i) => { const s = await state(i); return `${s.stage}, tolls ${s.tolls}, menu ${s.menu ? 'open' : 'closed'}` }))).join(' | ')}`)
    break
  }
}
for (let i = 0; i < size; i++) {
  const s = await state(i)
  say(`player ${i + 1}: floor ${s.depth + 1}, ${s.stage}, tolls ${s.tolls}, tick ${s.tick}; ${JSON.stringify(s.seen)}`)
}
console.log(errors.length ? `PAGE ERRORS\n${[...new Set(errors)].slice(0, 8).join('\n---\n')}` : 'no page errors')
await browser.close()
server?.kill()
process.exit(0)
