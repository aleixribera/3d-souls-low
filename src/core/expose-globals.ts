// Developer pages and test drivers only: every game name (src/game/late.js) on window as a live getter/setter, so the
// in-page suites (tests/suite*.js, classic scripts) and Playwright's page.evaluate reach `Game`, `CONFIG`, `world`...
// as they did when the game was classic scripts. The game itself never reads these.
import { late } from '../game/late.js';

export function exposeGlobals(target: object = window): string[] {
  const skipped: string[] = [];
  for (const name of Object.getOwnPropertyNames(late)) {
    if (name === 'register') continue;
    const own = Object.getOwnPropertyDescriptor(target, name);
    if (own && !own.configurable) { skipped.push(name); continue; }
    Object.defineProperty(target, name, { configurable: true, enumerable: false, get: () => late[name], set: v => { late[name] = v; } });
  }
  if (skipped.length) console.warn(`Game names hidden by the page's own (not on window): ${skipped.join(', ')}`);
  return skipped;
}
