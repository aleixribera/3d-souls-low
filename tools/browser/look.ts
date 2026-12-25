// Takes pictures of chosen moments of the built game: tools/browser/look.sh [moment…]   (no names: all of them)
import { mkdirSync } from 'node:fs'
import { FOES } from '../../src/sim/content/foes.ts'
import { LEVELS } from '../../src/sim/content/levels.ts'
import { createWorld, goTo } from '../../src/sim/world.ts'
import { openGame } from './page.ts'

const wanted = process.argv.slice(2), out = 'out/shots'
mkdirSync(out, { recursive: true })
const { page, errors, close } = await openGame()
await page.evaluate(() => {
  const w = window as any, t = w.tolls, g = t.game
  const none = { mx: 0, mz: 0, light: false, heavy: false, guard: false, dash: false }
  w.run = (seconds: number, input = {}) => {
    g.pilot = () => ({ ...none, ...input })
    for (let n = Math.round(seconds * 60); n > 0; n--) g.frame(1 / 60, true)
  }
  /** A fresh run at an encounter, the player where the picture needs them, facing its first foe. */
  w.depth = 0
  w.at = (encounter: number, px: number, pz: number, awake = true) => {
    g.restart(7, w.depth)
    const { level } = g.world, world = Object.assign(g.world, structuredClone(w.worlds[encounter]), { level })
    g.resume(world)
    const p = world.players[0], f = world.foes.find((o: any) => o.of === encounter)
    p.x = px; p.z = pz
    p.hp = 9999
    p.y = f.y
    p.yaw = Math.atan2(f.x - px, f.z - pz)
    if (awake) w.run(0.1)
    // The picture is of this one.
    for (const o of world.foes) if (o !== f && o.state === 'stalk') o.state = 'wait'
    g.camera.reset(p.yaw)
    w.run(0.05)
    return f
  }
  /** Puts a foe in the middle of one of its attacks. */
  w.attack = (f: any, id: string, until: number) => {
    const p = g.world.players[0]
    f.yaw = Math.atan2(p.x - f.x, p.z - f.z)
    f.state = 'attack'; f.attack = id; f.t = 0
    // A blow that lands holds everything still for a moment, so it is the foe's own time that counts.
    for (let n = 0; n < 400 && f.state === 'attack' && f.t < until; n++) w.run(1 / 60)
  }
})
type Run = () => Promise<void>
const depthOf = (id: string): number => LEVELS.findIndex((l) => l.id === id)
/** Goes to a floor, and waits until its models are here. */
const floor = async (id: string): Promise<void> => {
  const depth = depthOf(id), worlds = LEVELS[depth]!.encounters.map((_, i) => { const world = createWorld(7, 1, depth); if (i) goTo(world, i); const { level: _level, ...rest } = world; return rest })
  await page.evaluate(([d, all]) => { const w = window as any; w.depth = d; w.worlds = all; w.tolls.game.restart(7, d) }, [depth, worlds] as const)
  await page.waitForFunction(() => { const g = (window as any).tolls.game; g.frame(0, true); return !g.waiting }, undefined, { timeout: 60000 })
}
const shots: Record<string, Run> = {}
const snap = async (name: string, wait = 60): Promise<void> => { await page.waitForTimeout(wait); await page.screenshot({ path: `${out}/${name}.png` }) }
const hold = (): Promise<void> => page.evaluate(() => { const t = (window as any).tolls; t.menu.close(); if (t.mode() !== 'play') t.play(); t.held = true; document.getElementById('place')!.style.visibility = 'hidden' })

shots.title = () => snap('title', 900)
/** The picture for the Arcade's card: the title without its words. */
shots.card = async () => { await page.evaluate(() => { document.getElementById('menu')!.style.visibility = 'hidden' }); await snap('card', 900); await page.evaluate(() => { document.getElementById('menu')!.style.visibility = '' }) }
shots.start = async () => { await hold(); await page.evaluate(() => (window as any).run(0.6)); await snap('start', 700) }
shots.stair = async () => { await hold(); await floor('belfry'); await page.evaluate(() => { const w = window as any; w.at(0, -18.3, -16, false) }); await snap('stair') }
/** Where the player stands for each foe's pictures, by floor. */
const stands: Record<string, [id: string, encounter: number, x: number, z: number]> = {
  ropehand: ['belfry', 0, -18.2, -8.4], verger: ['belfry', 1, -16.2, 9], sexton: ['belfry', 2, 10.6, 20.4],
  eeler: ['cistern', 0, 21, -4.4], fontbearer: ['cistern', 1, 5.4, -1.2], canon: ['cistern', 2, 0.8, 19],
  slagman: ['foundry', 0, -5.6, -8.8], raker: ['foundry', 1, 6.6, -9.4], maudlin: ['foundry', 2, 5.6, 18],
  delver: ['lode', 0, 7.6, -9.4], canary: ['lode', 1, -4.2, -10.4],
  hush: ['lode', 2, -3, 17],
  crier: ['quiet', 0, -2, -13], bearer: ['quiet', 1, 5.4, -8], knell: ['quiet', 2, 0, 19],
}
for (const [kind, [id, encounter, x, z]] of Object.entries(stands)) {
  shots[kind] = async () => {
    await hold()
    await floor(id)
    await page.evaluate(([e, px, pz]) => { const w = window as any; const f = w.at(e, px, pz); f.x = px + (e === 2 ? 4.4 : 1.4); f.z = pz + (w.depth !== 2 ? 2.4 : -1.6); f.y = w.tolls.game.world.players[0].y; w.run(0.25) }, [encounter, x, z] as const)
    await snap(kind)
  }
  for (const a of FOES[kind]!.attacks) {
    shots[`${kind}-${a.id}`] = async () => {
      await hold()
      await floor(id)
      for (const [part, at] of [
        ['a', a.blows[0]!.t * (a.under ? 0.93 : 0.8)], ['b', a.blows[a.blows.length - 1]!.t + (a.blows[0]!.shape.type === 'wave' ? 0.5 : 0.02)],
        // One with an echo: its own first blow too, and the echo winding up.
        ...(a.echo ? [['c', a.blows[0]!.t + 0.03], ['d', a.blows.find((b, i) => b.echo !== a.blows[0]!.echo && i)!.t - 0.17]] as const : []),
      ] as const) {
        await page.evaluate(([e, px, pz, id, until, far]) => {
          const w = window as any, f = w.at(e, px, pz)
          f.x = px + far; f.z = pz + (w.depth !== 2 ? 2.6 : -1); f.y = w.tolls.game.world.players[0].y
          w.attack(f, id, until)
        }, [encounter, x, z, a.id, at, FOES[kind]!.boss ? (id === 'belfry' ? 4.6 : 3.4) : 2] as const)
        await snap(`${kind}-${a.id}-${part}`)
      }
    }
  }
}
/** `act-<kind>`: any foe at each of its blows, where it is first met. */
for (const kind of Object.keys(FOES)) {
  const depth = LEVELS.findIndex((l) => l.encounters.some((e) => e.foes.some((f) => f.kind === kind)))
  if (depth < 0) continue
  const encounter = LEVELS[depth]!.encounters.findIndex((e) => e.foes.some((f) => f.kind === kind))
  shots[`act-${kind}`] = async () => {
    await hold()
    await floor(LEVELS[depth]!.id)
    for (const a of FOES[kind]!.attacks) {
      await page.evaluate(([e, kind, id, until, far]) => {
        const w = window as any, g = w.tolls.game
        w.at(e, 0, 0, false)
        const p = g.world.players[0], f = g.world.foes.find((o: any) => o.of === e && o.kind === kind)
        for (const o of g.world.foes) if (o !== f) { o.state = 'wait'; o.x += o.of === e ? 60 : 0 }
        p.x = f.x; p.z = f.z - far * 0.8; f.x += far * 0.6; p.y = f.y
        p.yaw = Math.atan2(f.x - p.x, f.z - p.z)
        g.camera.reset(p.yaw)
        w.run(0.1)
        w.attack(f, id, until)
      }, [encounter, kind, a.id, a.blows[0]!.t + 0.02, FOES[kind]!.boss ? 3.6 : 2.4] as const)
      await snap(`act-${kind}-${a.id}`)
    }
  }
}
const die = (until: number): Promise<void> => page.evaluate((t) => {
  const w = window as any, f = w.at(2, 10.6, 20.4)
  f.x = 15; f.hp = 1
  w.run(0.3)
  f.hp = 0
  w.run(t)
}, until)
shots.rage = async () => {
  await hold()
  await floor('belfry')
  await page.evaluate(() => { const w = window as any, f = w.at(2, 10.6, 20.4); f.x = 15.4; f.z = 19; f.hp = 700; w.run(1.1) })
  await snap('rage')
}
shots.cistern = async () => {
  await hold()
  await floor('cistern')
  await page.evaluate(() => (window as any).run(0.6)); await snap('cistern-start', 700)
  await page.evaluate(() => (window as any).at(1, 12, -2.4, false)); await snap('cistern-basin')
  await page.evaluate(() => (window as any).at(2, 1.4, 6, false)); await snap('cistern-nave')
  await page.evaluate(() => { const w = window as any, f = w.at(2, 0.8, 19); f.x = 1.4; f.z = 25; f.t = 1; f.rest = 9; w.run(0.6) }); await snap('canon-under')
  await page.evaluate(() => { const w = window as any, f = w.at(2, 0.8, 19); f.x = 1.4; f.z = 24; f.state = 'broken'; f.t = 1; f.breaks = 1; w.run(0.2) }); await snap('canon-broken')
  await page.evaluate(() => { const w = window as any, f = w.at(2, 0.8, 19); f.hp = 700; f.t = 1; w.run(2.5); f.x = 2.6; f.z = 23; f.phase = 1; w.attack(f, 'crook', 1.0) }); await snap('canon-dark')
  for (const [name, t] of [['cistern-fall-a', 1.2], ['cistern-fall-b', 2.7], ['cistern-fall-c', 4.6]] as const) {
    await page.evaluate((t) => { const w = window as any, f = w.at(2, 0.8, 19); f.x = 2; f.z = 24; f.state = 'recoil'; f.openFor = 9; f.hp = 1; w.run(0.3); f.hp = 0; w.run(t) }, t)
    await snap(name)
  }
}
shots.foundry = async () => {
  await hold()
  await floor('foundry')
  await page.evaluate(() => (window as any).run(0.6)); await snap('foundry-start', 700)
  await page.evaluate(() => (window as any).at(1, -5.6, -8.4, false)); await snap('foundry-floor')
  await page.evaluate(() => (window as any).at(2, 6.6, 5, false)); await snap('foundry-pit')
  const boss = (code: string): Promise<void> => page.evaluate((c) => { const w = window as any, f = w.at(2, 5.6, 18); f.x = 6; f.z = 22.6; new Function('f', 'w', c)(f, w) }, code)
  await boss("f.rest = 9; w.run(0.1, { light: true }); w.run(0.32)"); await snap('maudlin-ring')
  await boss("f.state = 'recoil'; f.openFor = 9; f.t = 0; w.run(0.9)"); await snap('maudlin-recoil')
  await boss("f.state = 'broken'; f.breaks = 1; f.t = 0; w.run(1.4)"); await snap('maudlin-broken')
  await boss("f.hp = 700; f.t = 1; w.run(2.6); f.x = 7; f.z = 23; w.attack(f, 'forge', 0.8)"); await snap('maudlin-rage')
  for (const [name, t] of [['foundry-end-a', 1.4], ['foundry-end-b', 2.8], ['foundry-end-c', 5]] as const) {
    await boss(`f.state = 'recoil'; f.openFor = 9; f.hp = 1; w.run(0.3); f.hp = 0; w.run(${t})`)
    await snap(name)
  }
}
shots.lode = async () => {
  await hold()
  await floor('lode')
  await page.evaluate(() => (window as any).run(0.6)); await snap('lode-start', 700)
  /** The view from a place on the floor; the camera cuts there only once the player has arrived. */
  const view = (name: string, e: number, x: number, z: number, yaw: number): Promise<void> => page.evaluate(([e, x, z, yaw]) => { const w = window as any, g = w.tolls.game; w.at(e, x, z, false); for (const f of g.world.foes) f.state = f.t > 50 ? 'dead' : 'wait'; g.world.awake = true; w.run(0.1); g.camera.reset(yaw); w.run(0.1) }, [e, x, z, yaw] as const).then(() => snap(name))
  await view('lode-steps', 0, 17, -8.6, -1.57)
  await view('lode-gallery', 1, 8.8, -8.6, -1.57)
  await view('lode-slide', 1, -3.5, -3.4, 0)
  await view('lode-hollow', 2, -3, 11, 0)
  await view('lode-back', 2, 6, 29, 3.5)
  const boss = (code: string): Promise<void> => page.evaluate((c) => { const w = window as any, f = w.at(2, -3, 17); f.x = -2.6; f.z = 21.6; new Function('f', 'w', c)(f, w) }, code)
  for (const [name, t] of [['lode-rise', 0.2], ['lode-broken', 2.6]] as const) {
    await boss(`f.hp = 700; f.t = 1; f.rest = 9; w.run(0.1); w.run(${t})`)
    await snap(name)
  }
  await boss("f.hp = 700; f.t = 1; f.rest = 9; w.run(1); const p = w.tolls.game.world.players[0]; p.x = 2; p.z = 24; f.x = 5; f.z = 18.6; w.tolls.game.camera.reset(2.6); w.run(0.4)"); await snap('lode-broken-b')
  for (const [name, t] of [['lode-end-a', 1.4], ['lode-end-b', 2.8]] as const) {
    await boss(`f.phase = 1; w.tolls.game.world.phase = 1; f.state = 'recoil'; f.openFor = 9; f.hp = 1; w.run(0.8); f.hp = 0; w.run(${t})`)
    await snap(name)
  }
}
shots.quiet = async () => {
  await hold()
  await floor('quiet')
  await page.evaluate(() => (window as any).run(0.6)); await snap('quiet-start', 700)
  const view = (name: string, e: number, x: number, z: number, yaw: number, phase = 0): Promise<void> => page.evaluate(([e, x, z, yaw, phase]) => { const w = window as any, g = w.tolls.game; w.at(e, x, z, false); for (const f of g.world.foes) f.state = f.t > 50 ? 'dead' : 'wait'; g.world.awake = true; g.world.phase = phase; w.run(phase ? 3 : 0.1); g.camera.reset(yaw); w.run(0.1) }, [e, x, z, yaw, phase] as const).then(() => snap(name))
  await view('quiet-slope', 0, 0, -26, 0)
  await view('quiet-field', 0, -8, -15, 0.7)
  await view('quiet-field-b', 1, 11, -9, -1.2)
  await view('quiet-down', 1, 0.4, -0.4, 0)
  await view('quiet-round', 2, 0, 11, 0)
  await view('quiet-round-b', 2, 0, 13, 0, 1)
  await view('quiet-round-c', 2, 0, 13, 0, 2)
  await view('quiet-back', 2, 8, 32, 3.5)
  const boss = (code: string): Promise<void> => page.evaluate((c) => { const w = window as any, f = w.at(2, 0, 19); f.x = 0.6; f.z = 24.4; new Function('f', 'w', c)(f, w) }, code)
  await boss('f.rest = 9; w.run(0.6)'); await snap('knell')
  await boss("w.attack(f, 'late', 0.66)"); await snap('knell-call')
  await boss("f.state = 'recoil'; f.openFor = 9; f.t = 0; w.run(0.9)"); await snap('knell-recoil')
  await boss("f.state = 'broken'; f.breaks = 1; f.t = 0; w.run(1.4)"); await snap('knell-broken')
  await boss("f.hp = 1400; f.t = 1; f.rest = 9; w.run(2.6)"); await snap('knell-second')
  await boss("f.hp = 700; f.phase = 1; w.tolls.game.world.phase = 1; f.t = 1; f.rest = 9; w.run(3); f.x = 0; f.z = 23; w.attack(f, 'answered', 2.0)"); await snap('knell-third')
  for (const [name, t] of [['quiet-end-a', 1.4], ['quiet-end-b', 2.8], ['quiet-end-c', 6]] as const) {
    await boss(`f.phase = 2; w.tolls.game.world.phase = 2; f.state = 'recoil'; f.openFor = 9; f.hp = 1; w.run(0.8); f.hp = 0; w.run(${t})`)
    await snap(name)
  }
}
shots.hush = async () => {
  await hold()
  await floor('lode')
  const boss = (code: string): Promise<void> => page.evaluate((c) => { const w = window as any, f = w.at(2, -3, 17); f.x = -2.6; f.z = 22.6; new Function('f', 'w', c)(f, w) }, code)
  await boss('f.rest = 9; w.run(0.6)'); await snap('hush')
  await boss("f.state = 'recoil'; f.openFor = 9; f.t = 0; w.run(0.9)"); await snap('hush-recoil')
  await boss("f.state = 'broken'; f.breaks = 1; f.t = 0; w.run(1.4)"); await snap('hush-broken')
  await boss("f.hp = 700; f.t = 1; w.run(2.6); f.x = -2; f.z = 23; w.attack(f, 'round', 1.7)"); await snap('hush-rage')
}
shots.fall = async () => { await hold(); await floor('belfry'); for (const [name, t] of [['fall-a', 1.4], ['fall-b', 2.8]] as const) { await die(t); await snap(name) } }
shots.powers = async () => { await hold(); await floor('belfry'); await die(5.2); await snap('powers-a'); await page.evaluate(() => (window as any).run(2.5)); await snap('powers-b') }
/** The long ways: how each looks from its start, from the way into some of its rooms, and in its last. */
for (const level of LEVELS) if (level.rooms) {
  shots[`way-${level.id}`] = async () => {
    await hold()
    await floor(level.id)
    await page.evaluate(() => (window as any).run(0.6)); await snap(`way-${level.id}-00`, 700)
    const trapped = level.traps?.map((t) => t.encounter) ?? [], last = level.encounters.length - 1
    for (const e of [...new Set([2, 5, ...trapped.slice(0, 1), ...trapped.slice(-1), 9, 12, last])].sort((a, b) => a - b)) {
      const { back } = level.encounters[e]!, room = level.rooms!.find((r) => r.encounter === e)!
      await page.evaluate(([e, x, z]) => { const w = window as any; w.at(e, x, z, false); w.run(0.9) }, [e, back.x + Math.sin(back.yaw) * 2, back.z + Math.cos(back.yaw) * 2] as const)
      await snap(`way-${level.id}-${String(e).padStart(2, '0')}`)
      // And back the way it came, from the middle of the room.
      if (e === 5 || e === last) {
        await page.evaluate(([e, x, z, yaw]) => { const w = window as any, g = w.tolls.game; w.at(e, x, z, false); for (const f of g.world.foes) { f.state = 'dead'; f.t = 99; f.y = -60 } g.world.players[0].yaw = yaw; g.camera.reset(yaw); w.run(0.2) }, [e, room.x, room.z, room.yaw + 2.6] as const)
        await snap(`way-${level.id}-${String(e).padStart(2, '0')}-back`)
      }
    }
  }
}
/** A move as a strip of frames, close up: `press` at the start, then a picture every `every` seconds. */
const strip = (name: string, press: string, every: number, count = 12, setup = ''): void => {
  shots[name] = async () => {
    await hold()
    await floor('belfry')
    await page.evaluate((code) => {
      const w = window as any, f = w.at(2, 10.6, 20.4)
      f.x = 13.4; f.z = 20
      w.run(0.3)
      f.state = 'stalk'
      if (code) new Function('f', 'w', code)(f, w)
    }, setup)
    for (let i = 0; i < count; i++) {
      await page.evaluate(([p, s, first]) => { const w = window as any; const input = p === 'light' ? { light: w.odd++ % 2 === 0 } : first ? JSON.parse(p) : {}; w.run(s, input) }, [press, every, i === 0] as const)
      await page.waitForTimeout(40)
      await page.screenshot({ path: `${out}/${name}-${String(i).padStart(2, '0')}.png`, clip: { x: 480, y: 260, width: 640, height: 560 } })
    }
  }
}
await page.evaluate(() => { (window as any).odd = 0 })
strip('strip-light', 'light', 0.1)
strip('strip-heavy', '{"heavy":true}', 0.08)
strip('strip-dash', '{"dash":true,"mx":0.3,"mz":1}', 0.05)
strip('strip-finish', '{"light":true}', 0.12, 12, "f.state = 'broken'; f.breaks = 1; f.t = 0.3")
/** A scene, from its start, at the seconds asked for. */
const scene = async (name: string, start: string, times: number[]): Promise<void> => {
  await hold()
  await page.evaluate((code) => { document.getElementById('place')!.style.visibility = ''; new Function('t', code)((window as any).tolls) }, start)
  let now = 0
  for (const t of times) {
    await page.evaluate((s) => { for (let n = Math.round(s * 60); n > 0; n--) (window as any).tolls.game.frame(1 / 60, false) }, t - now)
    now = t
    await snap(`${name}-${String(t).padStart(4, '0')}`, 250)
  }
}
shots.opening = () => scene('opening', 't.game.restart(7); t.game.open(() => {})', [1.6, 4.4, 6.6, 8.3, 8.9, 9.3, 10.4, 12.6, 14.8, 16.6, 18.3])
shots.ending = async () => {
  await hold()
  await floor('quiet')
  await scene('ending', "t.game.world.foes.at(-1).state = 'dead'; t.game.world.stage = 'won'; t.game.close(false, () => t.end(true))", [2, 5, 6.4, 8, 10.4, 13.6, 16, 20, 24, 33])
}
shots.settings = async () => {
  await page.reload()
  await page.waitForFunction(() => (window as any).tolls?.mode?.() === 'title')
  await page.locator('#menu button', { hasText: 'Settings' }).click()
  await snap('settings', 300)
  await page.keyboard.press('ArrowLeft')
  await page.locator('#menu button', { hasText: 'Controls' }).click()
  await snap('controls', 300)
}
shots.menus = async () => {
  await page.evaluate(() => { localStorage.setItem('three-tolls:peals', '1'); localStorage.setItem('three-tolls:run', JSON.stringify({ v: 3, seed: 7, peal: 1, depth: 2, encounter: 0, powers: ['marrow', 'obol', 'edge', 'edge', 'edge', 'blood', 'blood', 'blood'], tolls: 1, rung: 1, tally: { ticks: 22000, deflects: 112, hurts: 13 } })); localStorage.setItem('three-tolls:bests-1', JSON.stringify({ ticks: 52000, deflects: 312, hurts: 53, tolls: 1 })) })
  await page.reload()
  await page.waitForFunction(() => (window as any).tolls?.mode?.() === 'title')
  await snap('title-saved', 1200)
  await page.locator('#menu button', { hasText: 'from the top' }).click()
  await snap('peals', 300)
  await page.keyboard.press('Backspace')
  await page.waitForTimeout(200)
  await page.locator('#menu button', { hasText: 'Go on in' }).click()
  await snap('resumed', 900)
  await page.evaluate(() => { const g = (window as any).tolls.game, w = g.world; w.tolls = 3; w.stage = 'over' })
  await snap('over', 500)
  // The same run, won: beside the best one.
  await page.evaluate(() => { const t = (window as any).tolls, w = t.game.world; w.tolls = 1; w.stage = 'won'; t.end(true) })
  await snap('won', 4000)
}
// `knell-` is everything whose name starts so.
for (const name of wanted.length ? wanted.flatMap((w) => (w.endsWith('-') ? Object.keys(shots).filter((s) => s.startsWith(w)) : w)) : Object.keys(shots)) {
  const run = shots[name]
  if (run) await run()
  else console.log(`no moment called ${name}; there are: ${Object.keys(shots).join(' ')}`)
}
console.log(errors.length ? `PAGE ERRORS\n${[...new Set(errors)].slice(0, 12).join('\n---\n')}` : 'no page errors')
await close()
