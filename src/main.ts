import '@fontsource-variable/grenze-gotisch'
import '@fontsource/grenze/500.css'
import '@fontsource/grenze/600.css'
import './ui/style.css'
import { Controls } from './game/input.ts'
import { Game } from './game/game.ts'
import { lastSeat, Link, openTowers, type Tower } from './game/link.ts'
import { Sound } from './game/sound.ts'
import { Hud } from './ui/hud.ts'
import { Menu } from './ui/menu.ts'
import { Assets } from './view/assets.ts'
import { Stage } from './view/stage.ts'
import { idle } from './sim/world.ts'

const canvas = document.getElementById('view') as HTMLCanvasElement
const veil = document.getElementById('veil')!
const store = {
  get(key: string): string | null { try { return localStorage.getItem(`three-tolls:${key}`) } catch { return null } },
  set(key: string, value: string): void { try { localStorage.setItem(`three-tolls:${key}`, value) } catch { /* Storage may be off. */ } },
}

/** How often the bell can have rung for a team that stilled it. */
const TIMES = ['never tolled', 'tolled once', 'tolled twice']
type Mode = 'title' | 'joining' | 'play' | 'pause' | 'over'

async function start(): Promise<void> {
  veil.innerHTML = '<div class="load"><b></b></div>'
  const bar = veil.querySelector('b')!
  const assets = new Assets()
  const stage = new Stage(canvas)
  await Promise.all([assets.load(['player', 'ropehand', 'verger', 'sexton', 'belfry', 'shaft'], (k) => { bar.style.transform = `scaleX(${k})` }), document.fonts.load('600 40px "Grenze Gotisch Variable"'), document.fonts.load('500 20px Grenze')])
  const controls = new Controls(canvas), hud = new Hud(), menu = new Menu(), sound = new Sound()
  const game = new Game({ stage, assets, controls, hud, menu, sound })
  /** The line to a shared run, and which of its runs is on the screen. */
  let link: Link | undefined, run = 0
  let mode: Mode = 'title', volume = Number(store.get('volume') ?? 8)
  sound.setVolume(volume / 10)
  menu.onMove = () => sound.move()

  const grab = (): void => { if (controls.device === 'keys') void Promise.resolve(canvas.requestPointerLock?.()).catch(() => {}) }
  const soundLabel = (): string => `Sound ${volume * 10}%`
  const louder = (again: () => void) => (): void => {
    volume = volume >= 10 ? 0 : volume + 2
    store.set('volume', String(volume))
    sound.setVolume(volume / 10)
    sound.choose()
    again()
  }

  function play(): void {
    game.restart()
    begin()
  }
  function begin(): void {
    mode = 'play'
    menu.close()
    sound.wake()
    sound.play(game.music)
    hud.show(true)
    hud.herald(game.world.level.name)
    grab()
  }
  /** The towers others are in, or a new one. */
  async function together(): Promise<void> {
    menu.sheet('Go down together', '<p>Looking for open towers.</p>', [{ label: 'Back', run: title }], { back: title })
    const here = menu.shown
    let towers: Tower[]
    try { towers = await openTowers() } catch { towers = []; if (menu.shown === here) return gone('The towers do not answer') }
    if (menu.shown !== here) return
    const seat = lastSeat()
    menu.sheet('Go down together', '<p>Up to four in one tower. The three tolls are for all of you.</p>', [
      ...(seat ? [{ label: 'Back to your team', run: () => join(seat.tower, seat) }] : []),
      ...towers.filter((t) => t.tower !== seat?.tower && t.players < t.seats).map((t) => ({ label: `Join ${['', 'one player', 'two players', 'three players'][t.players]} on floor ${t.floor}`, run: () => join(t.tower) })),
      { label: 'Open a new tower', run: () => join('') },
      { label: 'Back', run: title },
    ], { back: title })
  }
  function join(tower: string, seat?: { tower: string; token: string }): void {
    mode = 'joining'
    run = 0
    sound.wake()
    link = new Link(tower, seat, (why) => { link = undefined; gone(why) })
    menu.sheet('Go down together', '<p>Going in.</p>', [{ label: 'Back', run: title }], { back: title })
  }
  /** There is no way (back) into the shared run. */
  function gone(why: string): void {
    if (mode !== 'title' && mode !== 'joining') { game.restart(); sound.play('belfry') }
    title()
    menu.sheet(why, '', [{ label: 'Other towers', run: () => void together() }, { label: 'Back', run: title }], { back: title })
  }
  function leave(): void {
    title()
    game.restart()
    sound.play('belfry')
  }
  /** Follows the shared run: its first state, a new run, a line that breaks and comes back. */
  function follow(): void {
    if (!link?.session.ready || (mode === 'title')) return
    const { session } = link
    if (run !== session.run && session.world.players[session.me]) {
      const first = run === 0
      run = session.run
      if (first) game.play(session)
      else game.renew()
      begin()
    }
    hud.warn(session.lost ? 'The line broke. Finding the way back.' : '')
  }

  function title(): void {
    mode = 'title'
    link?.close()
    link = undefined
    hud.warn('')
    hud.show(false)
    document.exitPointerLock?.()
    const best = Number(store.get('best') ?? 0), stilled = store.get('stilled')
    menu.sheet('Three<br>Tolls', stilled ? `<p>You stilled the bell. It ${TIMES[Number(stilled)]}.</p>` : best > 0 ? `<p>Deepest floor: ${best}</p>` : '', [
      { label: 'Go down', run: play },
      { label: 'Go down together', run: () => void together() },
      { label: 'Controls', run: () => menu.controls(title) },
      { label: soundLabel(), run: louder(title) },
    ], { title: true })
  }
  function resume(): void {
    mode = 'play'
    menu.close()
    grab()
  }
  function pause(): void {
    mode = 'pause'
    document.exitPointerLock?.()
    menu.sheet(link ? 'The others go on' : 'Paused', '', [
      { label: link ? 'Back to them' : 'Go on', run: resume },
      { label: 'Controls', run: () => menu.controls(pause) },
      { label: soundLabel(), run: louder(pause) },
      { label: 'Leave the tower', run: leave },
    ], { back: resume })
  }
  /** The run is over, one way or the other. Seen from the run itself, so that someone who comes back late sees it too. */
  function end(): void {
    const { depth, tolls, stage: at } = game.world, won = at === 'won'
    mode = 'over'
    hud.show(false)
    const best = Math.max(depth + 1, Number(store.get('best') ?? 0))
    store.set('best', String(best))
    document.exitPointerLock?.()
    if (won) store.set('stilled', String(Math.min(tolls, Number(store.get('stilled') ?? tolls))))
    const heading = won ? 'The bell<br>is still' : 'The bell<br>has rung'
    menu.sheet(heading, `<p>${won ? `It ${TIMES[tolls]} on your way down.` : `${link ? 'All of you' : 'You'} fell on floor ${depth + 1}.${best > depth + 1 ? ` Your deepest is ${best}.` : ''}`}</p>`, [
      { label: 'Go down again', run: link ? () => link?.session.again() : play },
      { label: 'Leave the tower', run: leave },
    ])
  }

  canvas.addEventListener('click', () => { if (mode === 'play' && !menu.open) grab() })
  document.addEventListener('pointerlockchange', () => { if (!document.pointerLockElement && mode === 'play' && !menu.open && controls.device === 'keys') pause() })
  addEventListener('blur', () => { if (mode === 'play' && !menu.open && !game.pilot) pause() })

  // `#dev` hands the running game to the scripts in tools/browser; `held` lets them move time themselves.
  const dev = { game, link: () => link, stage, hud, sound, menu, play, held: false, mode: () => mode }
  if (location.hash.includes('dev')) {
    const { createBot, STYLES } = await import('./dev/bot.ts')
    Object.assign(window, { tolls: Object.assign(dev, { bot: (style: string, seed: number) => createBot(STYLES[style]!, seed) }) })
  }

  title()
  let last = performance.now()
  stage.renderer.setAnimationLoop((now) => {
    const real = Math.max(0, now - last) / 1000, dt = Math.min(0.05, real)
    last = now
    if (dev.held) return stage.render()
    const input = controls.menu(menu.open)
    if (menu.open) menu.update(input)
    else if (input.pause && mode === 'play') pause()
    if (mode === 'title' || (mode === 'joining' && run === 0)) {
      // The line is listened to before there is anything of it to show.
      if (mode === 'joining') link?.session.advance(dt, idle(), () => {})
      game.titleFrame(dt)
    }
    else game.frame(dt, mode === 'play')
    if ((mode === 'play' || mode === 'pause') && (game.world.stage === 'over' || game.world.stage === 'won')) end()
    follow()
    stage.render()
    stage.pace(real)
  })
  requestAnimationFrame(() => veil.classList.add('off'))
}

start().catch((error: unknown) => {
  console.error(error)
  veil.innerHTML = '<p style="position:absolute;left:7vw;bottom:9vh;max-width:30em">The tower would not open. This game needs WebGL 2: try an up-to-date Firefox, Chrome or Edge, then reload the page.</p>'
})
