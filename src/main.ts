// The page's entry. Three.js comes from npm (one version for the page, the server and the tests), then the
// quarantined legacy game (js/, see tools/vite/legacy.ts) runs as one classic script on top of the new core.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { Pass, FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import legacy from 'virtual:legacy';
import { installCore } from './core/install.ts';
import * as ArenaSim from './sim/index.ts';

declare global {
  interface Window {
    THREE: typeof THREE;
    THREE_ADDONS: Record<string, unknown>;
    __bootError(msg: string): void;
    __bootShown?: boolean;
    __arenaLegacy: { game: string; engine: string; dev: string | null };
    ArenaSim: typeof ArenaSim;
  }
}

window.THREE = THREE;
window.THREE_ADDONS = { EffectComposer, RenderPass, UnrealBloomPass, ShaderPass, OutputPass, Pass, FullScreenQuad, mergeGeometries, mergeVertices };
window.__arenaLegacy = legacy;
window.ArenaSim = ArenaSim;   // the simulation's TS half, read by the legacy game as a global (src/sim/index.ts)
installCore();

const classic = (src: string) => new Promise<boolean>(resolve => {
  const s = document.createElement('script');
  s.src = src; s.async = false;
  s.onload = () => resolve(true); s.onerror = () => resolve(false);
  document.body.appendChild(s);
});

if (!await classic(legacy.game)) window.__bootError('The game did not load.\nReload the page, or check your connection.');
else if (location.hash === '#dev' && legacy.dev && !window.__bootShown) await classic(legacy.dev);
