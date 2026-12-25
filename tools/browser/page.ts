import { spawn } from 'node:child_process'
import { chromium, type Browser, type Page } from 'playwright'

export const SIZE = process.env.PHONE ? { width: 844, height: 390 } : { width: 1600, height: 900 }

/** Serves the built game, on a port of its own so that no other checkout's is taken for it, and opens it in a Chromium that draws on the real GPU. PHONE=1 is a phone held sideways; GAME=url plays that one instead, the public page for example. */
export async function openGame(port = 4300 + (process.pid % 700)): Promise<{ page: Page; browser: Browser; errors: string[]; close: () => Promise<void> }> {
  const live = process.env.GAME || undefined
  const server = live ? undefined : spawn('node', ['node_modules/vite/bin/vite.js', 'preview', '--port', String(port), '--strictPort'], { stdio: 'ignore' })
  // A script that fails must not leave it running: the next one would find it in its way.
  process.once('exit', () => server?.kill())
  const url = `${live ?? `http://localhost:${port}/`}#dev`
  for (let i = 0; i < 60; i++) {
    if (await fetch(url).then((r) => r.ok, () => false)) break
    await new Promise((r) => setTimeout(r, 150))
  }
  const browser = await chromium.launch({ headless: false, args: ['--ozone-platform=wayland', '--use-angle=gl', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] })
  const page = await browser.newPage({ viewport: SIZE })
  const errors: string[] = []
  page.on('console', (m) => { if (m.type() === "error" || m.type() === "warning") errors.push(m.text().slice(0, 900)) })
  page.on('pageerror', (e) => errors.push(`${e.message}\n${e.stack?.slice(0, 700)}`))
  // Asking for the pointer crashes Chromium on the headless display.
  await page.addInitScript(() => { Element.prototype.requestPointerLock = async () => {}; try { if (localStorage.getItem('three-tolls:opened') === null) localStorage.setItem('three-tolls:opened', '1') } catch { /* about:blank */ } })
  await page.goto(url)
  await page.waitForFunction(() => 'tolls' in window && document.getElementById('veil')!.classList.contains('off'), undefined, { timeout: 30000 }).catch(() => errors.push('the game never opened'))
  return { page, browser, errors, close: async () => { await browser.close(); server?.kill() } }
}
