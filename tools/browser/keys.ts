// Real key presses against the menus and the first steps of a run: tools/browser/keys.sh
import { openGame } from './page.ts'

const { page, errors, close } = await openGame()
const wrong: string[] = []
const check = (what: string, ok: boolean): void => { console.log(`${ok ? 'ok  ' : 'BAD '} ${what}`); if (!ok) wrong.push(what) }
const heading = (): Promise<string> => page.evaluate(() => document.querySelector('#menu h1, #menu h2')?.textContent ?? '')
const mode = (): Promise<string> => page.evaluate(() => (window as any).tolls.mode())
const wait = (ms = 150): Promise<void> => page.waitForTimeout(ms)

await page.keyboard.press('Tab')
const marked = (): Promise<string> => page.evaluate(() => document.querySelector('#menu .at')?.textContent ?? '')
const reach = async (label: string): Promise<void> => { for (let i = 0; i < 9 && !(await marked()).startsWith(label); i++) { await page.keyboard.press('ArrowDown'); await wait(60) } }
await reach('Settings')
await page.keyboard.press('Enter')
await wait()
check('the marked choice is the one Enter takes, after Tab', await heading() === 'Settings')
await reach('Music')
await page.keyboard.press('ArrowLeft')
await wait()
check(`left turns a setting down (${await marked()})`, await marked() === 'Music7')
for (let i = 0; i < 4; i++) { await page.keyboard.press('ArrowRight'); await wait(60) }
check('right stops at the end', await marked() === 'Music10')
await page.keyboard.press('Backspace')
await wait()
check('one press goes one menu back', await heading() === 'ThreeTolls' && await mode() === 'title')
await page.reload()
await page.waitForFunction(() => (window as any).tolls?.mode?.() === 'title')
check('a setting is still there after a reload', await page.evaluate(() => JSON.parse(localStorage.getItem('three-tolls:settings')!).music) === 10)

for (const key of ['Space', 'KeyJ']) {
  if (await mode() !== 'title') await page.reload()
  await page.waitForFunction(() => typeof (window as any).tolls?.mode === 'function' && (window as any).tolls.mode() === 'title')
  await wait(400)
  await page.evaluate(() => { const w = window as any; w.states = []; const f = (): void => { const s = w.tolls.game.world.players[0].state; if (w.tolls.mode() === 'play' && w.states.at(-1) !== s) w.states.push(s); requestAnimationFrame(f) }; f() })
  await page.keyboard.down(key)
  await wait(300)
  await page.keyboard.up(key)
  await wait()
  const states = await page.evaluate(() => (window as any).states as string[])
  check(`${key} starts the run and does nothing more (${states.join(' ')})`, await mode() === 'play' && states.join() === 'free')
  await page.keyboard.press(key)
  await wait()
  check(`${key} then acts`, (await page.evaluate(() => (window as any).states as string[])).length > 1)
}

await wait(700)
await page.evaluate(() => {
  const w = window as any, tap = (type: string): boolean => dispatchEvent(new KeyboardEvent(type, { code: 'Space' }))
  w.states = []
  tap('keydown')
  tap('keyup')
})
await wait(200)
check('a tap shorter than a frame still dashes', (await page.evaluate(() => (window as any).states as string[])).includes('dash'))

// The first run ever begins with the opening, and a press goes past it.
await page.evaluate(() => { localStorage.clear(); localStorage.setItem('three-tolls:opened', '') })
await page.reload()
await page.waitForFunction(() => (window as any).tolls?.mode?.() === 'title')
await wait(500)
await page.keyboard.press('Enter')
await wait(1500)
check('the first run ever begins with the opening', await mode() === 'tale')
await page.keyboard.press('Space')
await wait(300)
check('a press goes past it into the run', await mode() === 'play' && !await page.evaluate(() => document.getElementById('hud')!.classList.contains('tale')))
// A run that is left at the head of the second floor is there after a reload.
await page.evaluate(() => { const w = (window as any).tolls.game.world; w.stage = 'falling'; w.t = 9; w.offers = [['marrow', 'obol', 'echo']]; w.players[0].powers.push('blood', 'breath', 'mercy', 'obol'); w.offers = [] })
await wait(1500)
check('it falls to the second floor', await page.evaluate(() => (window as any).tolls.game.world.depth) === 1)
await page.reload()
await page.waitForFunction(() => (window as any).tolls?.mode?.() === 'title')
await wait(500)
check(`the title offers it (${await marked()})`, await marked() === 'Go on in The Loft')
await page.keyboard.press('Enter')
await wait(1500)
const back = await page.evaluate(() => { const t = (window as any).tolls, w = t.game.world; return `${t.mode()} ${w.depth} ${w.tolls} ${w.players[0].powers}` })
check(`and it goes on as it was (${back})`, back === 'play 1 0 blood,breath,mercy,obol')
console.log(errors.length ? `PAGE ERRORS\n${errors.join('\n')}` : 'no page errors')
await close()
process.exit(wrong.length || errors.length ? 1 : 0)
