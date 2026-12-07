// Pages served with Vite's dev websocket off (server.ws: false: the lobby server's middleware, the browser tests) leave
// out Vite's dev client: it would try that websocket on every page and frame and fail with "WebSocket closed without
// opened" (a page error the tests count). `npm run dev` keeps its websocket and its client.
import type { Plugin } from 'vite';

export default function noClient(): Plugin {
  let off = false;
  return {
    name: 'arena-no-vite-client',
    apply: 'serve',
    configResolved(config) { off = config.server.ws === false; },
    transformIndexHtml: {
      order: 'post',
      handler: (html: string) => off ? html.replace(/<script type="module" src="[^"]*\/@vite\/client"><\/script>\s*/g, '') : html,
    },
  };
}
