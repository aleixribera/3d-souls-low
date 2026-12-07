// The page's entry: the new core's systems; the baked models' binary packs (fetched first, while the browser already
// downloads the game's scripts from the page's modulepreload links, tools/vite/preload.mts); then the game's modules
// (src/game), which build models as they load; then, for developers and test drivers, the game's names on window and
// the in-page test suites.
import * as THREE from 'three';
import suites from 'virtual:suites';
import { installCore } from './core/install.ts';
import { exposeGlobals } from './core/expose-globals.ts';
import { bakedLoad } from './game/baked/packs.js';

declare global {
  interface Window {
    THREE: typeof THREE;
    __bootError(msg: string): void;
    __bootShown?: boolean;
  }
}

installCore();
const dev = location.hash === '#dev';
let loaded = false;
try {
  await bakedLoad();
  await import('./game/index.js');
  loaded = true;
} catch (e) {
  console.error(e);
  window.__bootError('The game did not load.\nReload the page, or check your connection.');
}
// The in-page tests and the test drivers (Playwright) reach the game by its old global names.
if (loaded && (dev || navigator.webdriver)) { window.THREE = THREE; exposeGlobals(); }
if (loaded && dev && suites && !window.__bootShown) {
  await import('./game/dev.js');
  exposeGlobals();   // the labs' names too
  await new Promise<void>(resolve => {
    const s = document.createElement('script');
    s.src = suites as string; s.onload = s.onerror = () => resolve();
    document.body.appendChild(s);
  });
}
