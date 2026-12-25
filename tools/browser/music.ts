// Hears every floor's two songs in the running game: tools/browser/music.sh
import { openGame } from './page.ts'

const { page, errors, close } = await openGame()
const wrong: string[] = [], bosses = new Set(['sexton', 'canon', 'maudlin', 'hush', 'knell'])
await page.waitForTimeout(500)
await page.keyboard.press('Space')
await page.waitForFunction(() => (window as any).tolls.mode() === 'play')
for (let depth = 0; depth < 5; depth++) for (const boss of [false, true]) {
  const { song, level } = await page.evaluate(async ([depth, boss]) => {
    const g = (window as any).tolls.game, sleep = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms))
    if (!boss) g.restart(1, depth)
    await sleep(2500)
    if (boss) { const e = g.world.level.encounters.at(-1); g.world.encounter = 2; g.world.awake = false; Object.assign(g.world.players[0], { x: e.x, y: 0, z: e.z }) } else g.parts.sound.play(g.theme.music)
    await sleep(3500)
    const { sound } = g.parts, ear = sound.ctx.createAnalyser(), heard = new Float32Array(2048)
    sound.songs.get(sound.song).gain.connect(ear)
    let sum = 0
    for (let i = 0; i < 40; i++) { await sleep(40); ear.getFloatTimeDomainData(heard); for (const v of heard) sum += v * v }
    return { song: sound.song as string, level: Math.sqrt(sum / 40 / 2048) }
  }, [depth, boss] as const)
  console.log(`floor ${depth + 1} ${boss ? 'boss' : 'way down'}: ${song}, ${(20 * Math.log10(level)).toFixed(1)} dB`)
  if (level < 0.02 || boss !== bosses.has(song)) wrong.push(song)
}
console.log(errors.length ? `PAGE ERRORS\n${errors.join('\n')}` : 'no page errors')
await close()
if (wrong.length) console.log(`WRONG: ${wrong.join(', ')}`)
process.exit(wrong.length || errors.length ? 1 : 0)
