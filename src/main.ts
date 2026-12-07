// The page's entry: the new core's systems; the baked models' binary packs the boot builds from (fetched first, while
// the browser already downloads the game's scripts from the page's modulepreload links, tools/vite/preload.mts); then
// the game's modules (src/game), which build models as they load; the other packs stream in behind the title (a level
// waits for them: Game.loadingFirst). Developer and test-driver pages load every pack first (`?lazy` in the URL keeps the
// players' order), then get the game's names on window and the in-page test suites.
import * as THREE from 'three';
import suites from 'virtual:suites';
import { installCore } from './core/install.ts';
import { exposeGlobals } from './core/expose-globals.ts';
import { bakedLoad, bakedUsed } from './game/baked/packs.js';
import { BAKED_BOOT } from './game/baked/boot.js';

declare global {
  interface Window {
    THREE: typeof THREE;
    __bootError(msg: string): void;
    __bootShown?: boolean;
    __bakedUsed?: () => string[];
  }
}

installCore();
const dev = location.hash === '#dev';
const eager = (dev || navigator.webdriver) && !new URLSearchParams(location.search).has('lazy');
let loaded = false;
try {
  await bakedLoad(eager ? undefined : BAKED_BOOT);
  await import('./game/index.js');
  loaded = true;
  if (!eager) bakedLoad().catch(e => console.error(e));   // the rest, behind the title; a level start waits for them
} catch (e) {
  console.error(e);
  window.__bootError('The game did not load.\nReload the page, or check your connection.');
}
// The in-page tests and the test drivers (Playwright) reach the game by its old global names.
if (loaded && (dev || navigator.webdriver)) { window.THREE = THREE; window.__bakedUsed = bakedUsed; exposeGlobals(); }
if (loaded && dev && suites && !window.__bootShown) {
  await bakedLoad();   // the labs build every model
  await import('./game/dev.js');
  exposeGlobals();   // the labs' names too
  await new Promise<void>(resolve => {
    const s = document.createElement('script');
    s.src = suites as string; s.onload = s.onerror = () => resolve();
    document.body.appendChild(s);
  });
}
