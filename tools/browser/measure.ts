// Measures a whole floor, the way down and the boss fight, in the laptop's own Firefox at 1080p: tools/browser/measure.sh [floor] [fight to begin at]
// EACH=8 plays only that many seconds of every fight, which is enough to find a slow room; `all` does so on every floor.
// The page is the built game with one script added that lets a bot play and reports every frame's time.
import { spawn } from 'node:child_process'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { createServer } from 'node:http'
import { tmpdir } from 'node:os'
import { extname, join, normalize } from 'node:path'
import { LEVELS } from '../../src/sim/content/levels.ts'
import { createWorld, equip, goTo } from '../../src/sim/world.ts'

const TYPES: Record<string, string> = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.glb': 'model/gltf-binary', '.woff2': 'font/woff2', '.woff': 'font/woff', '.mp3': 'audio/mpeg' }
const level = Number(process.argv[2] ?? 0), from = Number(process.argv[3] ?? 0), each = Number(process.env.EACH || 0)
const at = (fight: number): object => {
  const world = createWorld(3, 1, level)
  equip(world, world.players[0]!, level, 0)
  if (fight) goTo(world, fight)
  return { ...world, level: undefined }
}
const worlds = each ? LEVELS[level]!.encounters.map((_, i) => at(i)) : [at(from)]
const probe = `<script type="module">
  const wait = (f) => new Promise((r) => { const i = setInterval(() => { if (f()) { clearInterval(i); r() } }, 100) })
  addEventListener('error', (e) => fetch('/done', { method: 'POST', body: JSON.stringify({ error: e.message }) }))
  await wait(() => window.tolls && document.getElementById('veil').classList.contains('off'))
  const t = window.tolls
  t.play()
  t.game.restart(3, ${level})
  const worlds = ${JSON.stringify(worlds)}, each = ${each * 1000}
  let next = 0, since = 0
  const begin = () => { const { level } = t.game.world; t.game.resume(Object.assign(worlds[next++], { level })); since = performance.now(); on = false }
  t.game.pilot = t.bot('perfect', 3)
  const frames = [[], []]
  let last = performance.now(), on = false
  begin()
  const gl = document.createElement('canvas').getContext('webgl2'), info = gl.getExtension('WEBGL_debug_renderer_info')
  const tick = (now) => {
    const w = t.game.world, fight = Number(w.awake && w.encounter === w.level.encounters.length - 1), still = each ? next < worlds.length || now - since < each : w.stage === 'play' || w.stage === 'rest'
    if (now - since > 2000 && on) frames[fight].push([now - last, w.encounter])
    on = w.stage === 'play'
    last = now
    if (each && next < worlds.length && now - since > each) begin()
    if (w.stage === 'rest') { const [first] = w.offers[0] ?? []; if (first) t.game.session.choose(first) }
    if (still) requestAnimationFrame(tick)
    else fetch('/done', { method: 'POST', body: JSON.stringify({ frames, level: w.level.name, stage: w.stage, size: innerWidth + 'x' + innerHeight + ' drawn at ' + t.stage.resolution, agent: navigator.userAgent, gpu: gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER), calls: t.stage.renderer.info.render.calls, triangles: t.stage.renderer.info.render.triangles }) })
  }
  requestAnimationFrame(tick)
</script>`
const profile = mkdtempSync(join(tmpdir(), 'tolls-'))
writeFileSync(join(profile, 'user.js'), ['browser.shell.checkDefaultBrowser", false', 'datareporting.policy.dataSubmissionEnabled", false', 'browser.aboutwelcome.enabled", false', 'media.autoplay.default", 0', 'full-screen-api.warning.timeout", 0'].map((p) => `user_pref("${p});`).join('\n'))
let done: (body: string) => void
const result = new Promise<string>((r) => { done = r })
const server = createServer((req, res) => {
  const path = req.url!.split(/[?#]/)[0]!
  if (process.env.WAIT) console.log(req.method, path)
  if (path === '/done') {
    let body = ''
    req.on('data', (d) => { body += d }).on('end', () => { res.end(); done(body) })
    return
  }
  try {
    const file = path === '/' ? '/index.html' : path
    let data: Buffer | string = readFileSync(join('dist', normalize(file)))
    if (path === '/') data = data.toString().replace('</body>', `${probe}</body>`)
    res.writeHead(200, { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream' }).end(data)
  } catch { res.writeHead(404).end() }
}).listen(4321, '127.0.0.1')
const firefox = spawn('firefox', ['--no-remote', '--profile', profile, '--kiosk', 'http://127.0.0.1:4321/#dev'], { stdio: process.env.WAIT ? 'inherit' : 'ignore', env: { ...process.env, MOZ_ENABLE_WAYLAND: '1' } })
const r = JSON.parse(await Promise.race([result, new Promise<string>((f) => setTimeout(() => f('{"error":"nothing came back in 12 minutes"}'), Number(process.env.WAIT ?? 720) * 1000))]))
firefox.kill()
server.close()
setTimeout(() => { rmSync(profile, { recursive: true, force: true }); process.exit(r.error ? 1 : 0) }, 1500)
if (r.error) console.log(`FAILED: ${r.error}`)
else {
  const sum = (l: number[]): number => l.reduce((a, b) => a + b, 0), tell = (what: string, all: [number, number][]): void => {
    const f = all.toSorted((a, b) => b[0] - a[0]), worst = f.slice(0, Math.max(1, Math.floor(f.length / 100))), time = (l: typeof f): number => sum(l.map((x) => x[0]))
    console.log(`  ${what}, ${(time(f) / 1000).toFixed(0)} s: ${(1000 * f.length / time(f)).toFixed(1)} fps average, 1% low ${(1000 * worst.length / time(worst)).toFixed(1)}, worst frames ${f.slice(0, 5).map(([ms, at]) => `${ms.toFixed(0)} ms in fight ${at}`).join(', ')}`)
  }
  console.log(`${r.agent}\n${r.gpu}\n${r.size}, ${r.calls} draw calls, ${r.triangles} triangles`)
  console.log(`${r.level}, ended ${r.stage}`)
  tell('the way down', r.frames[0])
  tell('the boss', r.frames[1])
}
