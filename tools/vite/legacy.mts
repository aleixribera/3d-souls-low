// The quarantined legacy game (js/, classic scripts sharing one global scope) as a few bundles, so the page makes one
// request instead of ~370 and the new TS core (src/) can load it as one step. Nothing in js/ is rewritten: each bundle
// is the files concatenated in js/game-files.json order, with a line-for-line source map back to each file.
//
//   legacy/game.js    every game file (the page)
//   legacy/engine.js  the simulation's files + the lobby's two (the Boss Rush-alone frame, js/alone.js)
//   legacy/dev.js     #dev extras: the in-page test suites and labs (dev server and `npm run serve` only)
//
// Dev: served from memory and rebuilt when a js/ file changes (full reload). Build: emitted with content hashes; the
// page learns their URLs from `virtual:legacy`.
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import type { Plugin, ViteDevServer } from 'vite';
import { minifySync } from 'rolldown/experimental';

const require = createRequire(import.meta.url);
export const ROOT = path.resolve(import.meta.dirname, '../..');
const JS = path.join(ROOT, 'js');

export interface Manifest { game: string[]; dev: string[] }
export const readManifest = (): Manifest => JSON.parse(fs.readFileSync(path.join(JS, 'game-files.json'), 'utf8'));

/** The simulation's files (the server and the Boss Rush-alone frame run these), from net-protocol's own rule. */
export function engineFiles(m = readManifest()): string[] {
  delete require.cache[path.join(JS, 'net-protocol.js')];
  const net = require(path.join(JS, 'net-protocol.js'));
  return [...m.game.filter((f: string) => net.engineScript(f)), ...net.hostFiles];
}

const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
const vlq = (n: number) => {
  let v = n < 0 ? (-n << 1) | 1 : n << 1, out = '';
  do { let d = v & 31; v >>>= 5; if (v) d |= 32; out += B64[d]; } while (v);
  return out;
};

export interface Bundle { code: string; map: string }
/** Concatenate files (paths from the repo root) into one classic script with a line-for-line source map. */
export function concat(files: string[], name: string): Bundle {
  const parts: string[] = [], sources: string[] = [], lines: string[] = [];
  let prevSrc = 0, prevLine = 0;
  files.forEach((file, s) => {
    let text = fs.readFileSync(path.join(ROOT, file), 'utf8');
    if (!text.endsWith('\n')) text += '\n';
    sources.push('/' + file);
    const n = text.split('\n').length - 1;
    for (let i = 0; i < n; i++) {
      lines.push(vlq(0) + vlq(s - prevSrc) + vlq(i - prevLine) + vlq(0));
      prevSrc = s; prevLine = i;
    }
    parts.push(text);
    // A separator line so a file ending mid-expression (no semicolon) can't run into the next one.
    lines.push(''); parts.push(';\n');
  });
  const map = JSON.stringify({ version: 3, file: name, sources, names: [], mappings: lines.join(';') });
  return { code: parts.join(''), map };
}

export function bundles(m = readManifest()): Record<string, string[]> {
  return {
    game: m.game.map(f => 'js/' + f),
    engine: engineFiles(m).map(f => 'js/' + f),
    dev: m.dev,
  };
}

export default function legacy(): Plugin {
  let server: ViteDevServer | undefined;
  let cache: Record<string, Bundle> = {};
  let command: 'build' | 'serve' = 'serve';
  const emitted: Record<string, string> = {};
  const get = (key: string) => {
    if (!cache[key]) cache[key] = concat(bundles()[key], `${key}.js`);
    return cache[key];
  };
  return {
    name: 'arena-legacy',
    configResolved(c) { command = c.command; },
    configureServer(s) {
      server = s;
      s.watcher.add([path.join(JS, '**/*.js'), path.join(JS, 'game-files.json'), path.join(ROOT, 'tests/suite*.js')]);
      const changed = (file: string) => {
        const rel = path.relative(ROOT, file).split(path.sep).join('/');
        if (!(rel.startsWith('js/') || /^tests\/suite.*\.js$/.test(rel))) return;
        cache = {};
        server?.ws.send({ type: 'full-reload' });
      };
      s.watcher.on('change', changed); s.watcher.on('add', changed); s.watcher.on('unlink', changed);
      s.middlewares.use((req, res, next) => {
        const m = /^\/legacy\/(game|engine|dev)\.js(\.map)?(?:\?.*)?$/.exec(req.url || '');
        if (!m) return next();
        const b = get(m[1]);
        res.setHeader('Content-Type', m[2] ? 'application/json' : 'text/javascript; charset=utf-8');
        res.setHeader('Cache-Control', 'no-cache');
        res.end(m[2] ? b.map : b.code + `//# sourceMappingURL=/legacy/${m[1]}.js.map\n`);
      });
    },
    resolveId(id) { return id === 'virtual:legacy' ? '\0virtual:legacy' : null; },
    load(id) {
      if (id !== '\0virtual:legacy') return null;
      if (command === 'serve') return `export default { game: '/legacy/game.js', engine: '/legacy/engine.js', dev: '/legacy/dev.js' };`;
      // Build: emit game and engine with hashed names; #dev extras are not shipped.
      for (const key of ['game', 'engine']) {
        // Minified as a classic script: top-level names stay (they are the legacy game's shared globals).
        const min = minifySync(`legacy-${key}.js`, get(key).code, { module: false, compress: true, mangle: { toplevel: false } });
        if (min.errors?.length) throw new Error(`legacy ${key}: ${min.errors.map(e => e.message).join('; ')}`);
        const ref = this.emitFile({ type: 'asset', name: `legacy-${key}.js`, source: min.code });
        emitted[key] = ref;
      }
      return `export default { game: import.meta.ROLLUP_FILE_URL_${emitted.game}, engine: import.meta.ROLLUP_FILE_URL_${emitted.engine}, dev: null };`;
    },
  };
}
