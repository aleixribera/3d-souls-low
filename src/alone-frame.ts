// Boss Rush alone's hidden frame (alone.html, opened by src/game/alone.js): the engine's modules, fresh in this
// frame's own realm, and the lobby's session on top, as the server runs them. The page talks to the lobby through an
// in-page socket; developer tools and tests reach the simulation through `alone.lobby`.
import { host, ArenaLobby } from './game/engine.js';

const w = window as unknown as { host: unknown; ArenaLobby: unknown };
w.host = host;
w.ArenaLobby = ArenaLobby;
