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
for (let i = 0; i < 3 && await marked() !== 'Controls'; i++) { await page.keyboard.press('ArrowDown'); await wait() }
await page.keyboard.press('Enter')
await wait()
check('the marked choice is the one Enter takes, after Tab', await heading() === 'Controls')
await page.keyboard.press('Enter')
await wait()
check('one press goes one menu back', await heading() === 'ThreeTolls' && await mode() === 'title')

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

console.log(errors.length ? `PAGE ERRORS\n${errors.join('\n')}` : 'no page errors')
await close()
process.exit(wrong.length || errors.length ? 1 : 0)
