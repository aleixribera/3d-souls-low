// The game's scripts download while the page fetches the baked models' packs (src/main.ts awaits those before it
// imports the game, whose modules build models as they load): the build puts a <link rel="modulepreload"> in the page
// for every chunk the game's entry (src/game/index.js) needs. Preloaded, a module is fetched and compiled, not run.
import type { Plugin } from 'vite';

export default function preloadGame(): Plugin {
  return {
    name: 'arena-preload-game',
    apply: 'build',
    transformIndexHtml: {
      order: 'post',
      handler(_html, ctx) {
        const bundle = ctx.bundle;
        if (!bundle || !ctx.filename.endsWith('combat-arena-3d.html')) return [];
        const entry = Object.values(bundle).find(c => c.type === 'chunk' && c.isDynamicEntry && c.facadeModuleId?.split('\\').join('/').endsWith('/src/game/index.js'));
        if (!entry || entry.type !== 'chunk') throw new Error('arena-preload-game: no chunk for src/game/index.js');
        const seen = new Set<string>();
        const walk = (file: string) => {
          if (seen.has(file)) return;
          seen.add(file);
          const c = bundle[file];
          if (c && c.type === 'chunk') for (const i of c.imports) walk(i);
        };
        walk(entry.fileName);
        return [...seen].map(file => ({ tag: 'link', attrs: { rel: 'modulepreload', crossorigin: true, href: `./${file}` }, injectTo: 'head' as const }));
      },
    },
  };
}
