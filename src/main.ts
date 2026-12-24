import '@fontsource-variable/grenze-gotisch'
import '@fontsource/grenze/500.css'
import '@fontsource/grenze/600.css'
import './ui/style.css'
import { Controls } from './game/input.ts'
import { Game } from './game/game.ts'
import { Sound } from './game/sound.ts'
import { Hud } from './ui/hud.ts'
import { Menu } from './ui/menu.ts'
import { Assets } from './view/assets.ts'
import { Stage } from './view/stage.ts'

const canvas = document.getElementById('view') as HTMLCanvasElement
const veil = document.getElementById('veil')!
const store = {
  get(key: string): string | null { try { return localStorage.getItem(`three-tolls:${key}`) } catch { return null } },
  set(key: string, value: string): void { try { localStorage.setItem(`three-tolls:${key}`, value) } catch { /* Storage may be off. */ } },
}

type Mode = 'title' | 'play' | 'pause' | 'over'

async function start(): Promise<void> {
  veil.innerHTML = '<div class="load"><b></b></div>'
  const bar = veil.querySelector('b')!
  const assets = new Assets()
  const stage = new Stage(canvas)
  await Promise.all([assets.load(['player', 'ropehand', 'verger', 'sexton', 'belfry', 'shaft'], (k) => { bar.style.transform = `scaleX(${k})` }), document.fonts.load('600 40px "Grenze Gotisch Variable"'), document.fonts.load('500 20px Grenze')])
  const controls = new Controls(canvas), hud = new Hud(), menu = new Menu(), sound = new Sound()
  const game = new Game({ stage, assets, controls, hud, menu, sound })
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
    mode = 'play'
    menu.close()
    sound.wake()
    game.restart()
    sound.play('belfry')
    hud.show(true)
    hud.herald(game.world.level.name)
    grab()
  }
  function title(): void {
    mode = 'title'
    hud.show(false)
    document.exitPointerLock?.()
    const best = Number(store.get('best') ?? 0)
    menu.sheet('Three<br>Tolls', best > 0 ? `<p>Deepest floor: ${best}</p>` : '', [
      { label: 'Go down', run: play },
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
    menu.sheet('Paused', '', [
      { label: 'Go on', run: resume },
      { label: 'Controls', run: () => menu.controls(pause) },
      { label: soundLabel(), run: louder(pause) },
      { label: 'Leave the tower', run: () => { game.restart(); sound.play('belfry'); title() } },
    ], { back: resume })
  }
  game.onOver = (depth) => {
    mode = 'over'
    hud.show(false)
    const best = Math.max(depth + 1, Number(store.get('best') ?? 0))
    store.set('best', String(best))
    document.exitPointerLock?.()
    menu.sheet('The bell<br>has rung', `<p>You fell on floor ${depth + 1}.${best > depth + 1 ? ` Your deepest is ${best}.` : ''}</p>`, [
      { label: 'Go down again', run: play },
      { label: 'Leave the tower', run: () => { game.restart(); title() } },
    ])
  }

  canvas.addEventListener('click', () => { if (mode === 'play' && !menu.open) grab() })
  document.addEventListener('pointerlockchange', () => { if (!document.pointerLockElement && mode === 'play' && !menu.open && controls.device === 'keys') pause() })
  addEventListener('blur', () => { if (mode === 'play' && !menu.open && !game.pilot) pause() })

  // `#dev` hands the running game to the scripts in tools/browser; `held` lets them move time themselves.
  const dev = { game, stage, hud, sound, menu, play, held: false, mode: () => mode }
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
    if (mode === 'title') game.titleFrame(dt)
    else game.frame(dt, mode === 'play')
    stage.render()
    stage.pace(real)
  })
  requestAnimationFrame(() => veil.classList.add('off'))
}

start().catch((error: unknown) => {
  console.error(error)
  veil.innerHTML = '<p style="position:absolute;left:7vw;bottom:9vh;max-width:30em">The tower would not open. This game needs WebGL 2: try an up-to-date Firefox, Chrome or Edge, then reload the page.</p>'
})
