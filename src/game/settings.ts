import type { Choice, Menu } from '../ui/menu.ts'
import { store } from './store.ts'

export interface Settings {
  /** 0 to 10. */
  music: number
  effects: number
  /** How fast the camera turns by hand: 1 to 10, 5 is the game's own. */
  camera: number
  invert: boolean
  /** Weaker flashes of light. */
  soft: boolean
}

const USUAL: Settings = { music: 8, effects: 8, camera: 5, invert: false, soft: false }

/** Settings that came from outside this program; whatever is wrong or missing is as usual. */
export function asSettings(v: unknown): Settings {
  const s = (typeof v === 'object' && v !== null ? v : {}) as Record<string, unknown>
  const level = (key: 'music' | 'effects' | 'camera', least: number): number => { const n = s[key]; return Number.isInteger(n) && (n as number) >= least && (n as number) <= 10 ? n as number : USUAL[key] }
  return { music: level('music', 0), effects: level('effects', 0), camera: level('camera', 1), invert: s.invert === true, soft: s.soft === true }
}

export const loadSettings = (): Settings => {
  const kept = store.read('settings'), old = store.get('volume')
  // Until v8 there was one volume for everything.
  return asSettings(kept ?? (old === null ? {} : { music: Number(old), effects: Number(old) }))
}

/** The sheet where they are changed. `changed` is told at once, so what is heard and seen is what will be. */
export function settingsSheet(menu: Menu, s: Settings, changed: () => void, controls: () => void, back: () => void): void {
  const keep = (): void => { store.set('settings', JSON.stringify(s)); changed() }
  const level = (label: string, key: 'music' | 'effects' | 'camera', least: number): Choice => ({
    label, value: () => (s[key] ? String(s[key]) : 'off'),
    // A press goes round; left and right stop at the ends.
    turn: (by, press) => { const n = s[key] + by; s[key] = n > 10 ? (press ? least : 10) : Math.max(least, n); keep() },
  })
  const either = (label: string, key: 'invert' | 'soft'): Choice => ({ label, value: () => (s[key] ? 'on' : 'off'), turn: () => { s[key] = !s[key]; keep() } })
  const rows = [level('Music', 'music', 0), level('Effects', 'effects', 0), level('Camera speed', 'camera', 1), either('Invert up and down', 'invert'), either('Softer flashes', 'soft')]
  if (document.fullscreenEnabled) rows.push({
    label: 'Full screen', value: () => (document.fullscreenElement ? 'on' : 'off'),
    turn: () => { void (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen()).then(() => menu.refresh(), () => {}) },
  })
  menu.sheet('Settings', '', [...rows, { label: 'Controls', run: controls }, { label: 'Back', run: back }], { back, wide: true })
}
