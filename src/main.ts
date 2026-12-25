import '@fontsource-variable/grenze-gotisch'
import '@fontsource/grenze/500.css'
import '@fontsource/grenze/600.css'
import './ui/style.css'
import { Controls } from './game/input.ts'
import { Game } from './game/game.ts'
import { lastSeat, Link, openTowers, type Tower } from './game/link.ts'
import { SavedRun, worldOf, type Save } from './game/saves.ts'
import { loadSettings, settingsSheet } from './game/settings.ts'
import { Sound } from './game/sound.ts'
import { store } from './game/store.ts'
import { asBest, better, clock, type Best } from './game/tally.ts'
import { Hud } from './ui/hud.ts'
import { Menu } from './ui/menu.ts'
import { Assets } from './view/assets.ts'
import { Stage } from './view/stage.ts'
import { inkUniforms } from './view/ink.ts'
import { LEVELS } from './sim/content/levels.ts'
import { idle, PEALS } from './sim/world.ts'

const canvas = document.getElementById('view') as HTMLCanvasElement
const veil = document.getElementById('veil')!

const times = (n: number): string => ['never tolled', 'tolled once', 'tolled twice'][n] ?? `tolled ${n} times`
const PEAL = ['The first peal', 'The second peal', 'The third peal']
type Mode = 'title' | 'joining' | 'tale' | 'play' | 'pause' | 'over'

async function start(): Promise<void> {
  veil.innerHTML = '<div class="load"><b></b></div>'
  const bar = veil.querySelector('b')!
  const assets = new Assets()
  const stage = new Stage(canvas)
  await Promise.all([assets.load(['player', 'sexton', 'belfry', 'shaft'], (k) => { bar.style.transform = `scaleX(${k})` }), document.fonts.load('600 40px "Grenze Gotisch Variable"'), document.fonts.load('500 20px Grenze')])
  const controls = new Controls(canvas), hud = new Hud(), menu = new Menu(), sound = new Sound()
  const game = new Game({ stage, assets, controls, hud, menu, sound })
  /** The line to a shared run, and which of its runs is on the screen. */
  let link: Link | undefined, run = 0
  /** The shared run was already over when this player came to it. */
  let late = false
  let mode: Mode = 'title'
  const saved = new SavedRun(), settings = loadSettings()
  const apply = (): void => {
    sound.setVolume(settings.music / 10, settings.effects / 10)
    controls.turning = 0.3 + 0.14 * settings.camera
    controls.upright = settings.invert ? -1 : 1
    inkUniforms.uFlashing.value = settings.soft ? 0.35 : 1
  }
  apply()
  game.onTurn = (what) => {
    if (link) return
    if (what === 'toll') saved.toll(game.world)
    else saved.land(game.world, game.tally)
  }
  menu.onMove = () => sound.move()

  const grab = (): void => { if (controls.device === 'keys') void Promise.resolve(canvas.requestPointerLock?.()).catch(() => {}) }
  const options = (back: () => void) => (): void => {
    const here = options(back)
    settingsSheet(menu, settings, apply, () => menu.controls(here), back)
  }

  /** How many times over the tower is open to this player: one more for every one they stilled. */
  const open = (): number => Math.min(PEALS, 1 + (Number(store.get('peals')) || 0))
  function play(peal = 0): void {
    saved.follow(undefined)
    game.restart(undefined, 0, peal)
    begin()
  }
  function fromTheTop(): void {
    if (open() === 1) return goDown()
    menu.sheet('Go down', '<p>Each peal they wait less, turn sooner and hit harder.</p>', [
      ...PEAL.slice(0, open()).map((label, i) => ({ label, run: () => play(i) })), { label: 'Back', run: title },
    ], { back: title })
  }
  /** A new run. The first one ever begins with how it all began. */
  function goDown(): void {
    if (store.get('opened')) return play()
    saved.follow(undefined)
    game.restart()
    mode = 'tale'
    menu.close()
    sound.wake()
    sound.play('')
    grab()
    game.open(() => {
      store.set('opened', '1')
      game.handOver()
      begin()
    })
  }
  function goOn(save: Save): void {
    saved.follow(save)
    game.resume(worldOf(save), { ...save.tally })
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
    menu.sheet('Go down together', '<p>Up to four in one tower. You share three lives, and every bell you rest at gives them back.</p>', [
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
      if (first) { game.play(session); late = session.world.stage === 'won' }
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
    const save = saved.waiting
    menu.sheet('Three<br>Tolls', stilled ? `<p>You stilled the bell. It ${times(Number(stilled))}.</p>` : best > 0 ? `<p>Deepest floor: ${best} of ${LEVELS.length}</p>` : '', [
      ...(save ? [{ label: `Go on in ${LEVELS[save.depth]!.name}${save.peal ? `, ${PEAL[save.peal]!.toLowerCase()}` : ''}`, run: () => goOn(save) }] : []),
      { label: save ? 'Start again from the top' : 'Go down', run: fromTheTop },
      { label: 'Go down together', run: () => void together() },
      { label: 'Settings', run: options(title) },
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
      { label: 'Settings', run: options(pause) },
      { label: 'Leave the tower', run: leave },
    ], { back: resume })
  }
  const reach = (): number => {
    const deepest = Math.max(game.world.depth + 1, Number(store.get('best') ?? 0))
    store.set('best', String(deepest))
    return deepest
  }
  /** The third toll: from the last bell again. Seen from the run itself, so that someone who comes back late sees it too. */
  function fell(): void {
    const { world } = game
    mode = 'over'
    hud.show(false)
    document.exitPointerLock?.()
    reach()
    const from = !world.head ? `the top of ${world.level.name}` : world.level.encounters[world.head]!.rest ? 'the last bell' : 'here'
    menu.sheet('The bell<br>has rung', `<p>${link ? 'All of you fell' : 'You fell'} on floor ${world.depth + 1} of ${LEVELS.length}.</p>`, [
      { label: `Go on from ${from}`, run: () => {
        if (link) link.session.again()
        else { game.retake(); again() }
      } },
      { label: 'Leave the tower', run: leave },
    ])
  }
  /** Back on their feet after the third toll. */
  function again(): void {
    mode = 'play'
    menu.close()
    hud.show(true)
    grab()
  }
  /** The bottom of the tower. */
  function end(): void {
    const { rung: tolls, stage: at } = game.world, won = at === 'won', { tally } = game
    mode = 'over'
    hud.show(false)
    document.exitPointerLock?.()
    reach()
    const { peal } = game.world, bests = `bests-${peal}`, had = open()
    let rows = ''
    if (won && !link && peal === had - 1) store.set('peals', String(had))
    if (!link) {
      saved.end()
      const now: Best = { ...tally, tolls }, old = asBest(store.read(bests)), best = better(old, now)
      // The best is of runs that got to the bottom, and is set beside those only.
      const beside = won && old
      if (won) store.set(bests, JSON.stringify(best))
      const row = (what: string, key: keyof Best, show: (n: number) => string = String): string =>
        `<tr><td>${what}</td><td${beside && best[key] !== beside[key] ? ' class="won"' : ''}>${show(now[key])}</td>${beside ? `<td>${show(best[key])}</td>` : ''}</tr>`
      rows = `<table class="run">${beside ? '<tr><th></th><th>This time</th><th>Your best</th></tr>' : ''}${row('Time', 'ticks', clock)}${row('Blows deflected', 'deflects')}${row('Blows taken', 'hurts')}</table>`
    }
    if (won) store.set('stilled', String(Math.min(tolls, Number(store.get('stilled') ?? tolls))))
    menu.sheet('The bell<br>is still', `<p>It ${times(tolls)} on your way down.</p>${rows}`, [
      ...(open() > had ? [{ label: `Go down into the ${['', 'second', 'third'][had]} peal`, run: () => play(had) }] : []),
      { label: 'Go down again', run: link ? () => link?.session.again() : () => play(peal) },
      { label: 'Leave the tower', run: leave },
    ], { clear: true })
  }
  /** The tower is behind them. `seen` for someone who comes back to a team that has already watched it. */
  function finale(seen: boolean): void {
    mode = 'tale'
    menu.close()
    game.close(seen, end)
  }

  canvas.addEventListener('click', () => { if (mode === 'tale') game.skip(); else if (mode === 'play' && !menu.open) grab() })
  document.addEventListener('pointerlockchange', () => { if (!document.pointerLockElement && mode === 'play' && !menu.open && controls.device === 'keys') pause() })
  addEventListener('blur', () => { if (mode === 'play' && !menu.open && !game.pilot) pause() })

  // `#dev` hands the running game to the scripts in tools/browser; `held` lets them move time themselves.
  const dev = { game, link: () => link, stage, hud, sound, menu, play: () => play(), goDown, end: finale, held: false, mode: () => mode }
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
    else if (mode === 'tale') { if (input.ok || input.pause) game.skip() }
    else if (input.pause && mode === 'play') pause()
    if (mode === 'title' || (mode === 'joining' && run === 0)) {
      // The line is listened to before there is anything of it to show.
      if (mode === 'joining') link?.session.advance(dt, idle(), () => {})
      game.titleFrame(dt)
    }
    else game.frame(dt, mode === 'play')
    if ((mode === 'play' || mode === 'pause') && game.world.stage === 'over') fell()
    // Someone else in the team has already said yes.
    if (mode === 'over' && link && game.world.stage === 'play') again()
    if ((mode === 'play' || mode === 'pause') && game.world.stage === 'won') finale(late)
    late = false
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
