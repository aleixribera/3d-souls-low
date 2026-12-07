// Moved from js/menu-look.js by tools/migrate/to-modules.mjs.
import { late } from './late.js';
// ============================================================================
// The menus' look, Bright and Bold (PLAN S2b, pass 228; VISION "The look"; docs/style/board-1-boardc.jpg)
// ============================================================================
// Over the menus' live scene (js/lobby-scene.js: the title and its More, the Story menu, Boss Rush's lobby) the menus
// drop the dark veil and take the scene's own language: noon colour, the game's ink, flat bold colour with hard edges.
//   - Words stand on the open scene in heavy white type with an ink outline and a hard ink drop (the cel ink round
//     every body), so they read over sky, sea or deck without a veil.
//   - The chosen word sits on a slab of sun yellow framed in ink, with a hard shadow: one obvious choice.
//   - The main action (Begin, Start) is the same yellow slab, larger, at the head of the column.
//   - Running text (a mode's note) and the party sit on solid plates: ink for notes, sea blue for the party; the keys
//     and Back on a solid ink rail along the bottom (bled to the edges by a spread shadow). No gradients, no rounded pills, no veil.
// Where no scene draws (a phone held upright is asked to turn; a fight's pause), the menus keep the plain theme
// (js/ui-theme.js). Only CSS: the menus' structure and behaviour are js/game-menus.js's and js/multiplayer.js's.
// The ink outline: eight hard offsets round the glyphs and a drop below right (js/play-look.js uses it too).
const inkOutline = (w, drop) => [[1, 0], [-1, 0], [0, 1], [0, -1], [0.7, 0.7], [-0.7, 0.7], [0.7, -0.7], [-0.7, -0.7]]
  .map(([x, y]) => `${(x * w).toFixed(1)}px ${(y * w).toFixed(1)}px 0 var(--bb-ink)`).join(',') + `,${drop}px ${drop}px 0 var(--bb-ink)`;
(() => {
  const T = ':root #menu.scene', L = ':root #publicLobby[data-scene=true]', B = `${T}, ${L}`;
  const each = (sel, scopes = [T, L]) => scopes.map(s => sel.split(',').map(x => `${s} ${x.trim()}`).join(', ')).join(', ');
  const outline = inkOutline;
  const style = document.createElement('style');
  style.id = 'menuLook';
  style.textContent = `
  /* The look's colours and its two faces, for the whole page: the in-play panels take them too (js/play-look.js). */
  :root { --bb-ink: #1a1210; --bb-paper: #ffffff; --bb-sun: #f2c45a; --bb-sun-hi: #ffd774; --bb-sea: #2a5aa8; --bb-red: #d0402a;
    --bb-display: 'Segoe UI Black', 'Arial Black', system-ui, -apple-system, 'Helvetica Neue', sans-serif;
    --bb-text: 'Segoe UI', system-ui, -apple-system, 'Helvetica Neue', sans-serif; }
  ${B} { background: transparent; color: var(--bb-paper); }
  ${L} .lobby-primary { background: none; }
  /* Titles: the game's name and each menu's name. */
  ${each('#menuBox h1', [T])}, ${each('.ui-title', [L])} { font-family: var(--bb-display); font-weight: 900; letter-spacing: -0.01em; color: var(--bb-paper);
    text-shadow: ${outline(3, 5)}; }
  ${T}.title-menu #menuBox h1 { font-size: clamp(46px, 4.6vw, 76px); line-height: 1.0; }
  /* The rows: heavy white words outlined in ink; the chosen one on a sun-yellow slab framed in ink. */
  ${each('.ui-row')} { font-family: var(--bb-display); font-weight: 900; color: var(--bb-paper); text-shadow: ${outline(2, 3)};
    border: 3px solid transparent; border-radius: 0; background: transparent; outline: none; transition: background-color .1s, transform .1s; }
  ${T} #menuList { min-height: max-content; }   /* its grid row never shrinks under it (the note overlapped More on a short screen) */
  ${T}.title-menu .title-mode { padding: 2px 14px; margin-left: -17px; color: var(--bb-paper); border-left-width: 3px; }
  ${each('.ui-row:hover')} { border-left-color: var(--bb-sun); }   /* the pointer's row: an edge; the chosen row: the slab */
  ${each('.ui-row.sel, .ui-row.pad-selected, .ui-row:focus-visible, .ui-row[aria-pressed=true]')} {
    color: var(--bb-ink); text-shadow: none; background: var(--bb-sun); border-color: var(--bb-ink); box-shadow: 5px 5px 0 var(--bb-ink); outline: none; }
  ${each('.ui-row.sel, .ui-row.pad-selected, .ui-row:focus-visible')} { transform: translate(-2px, -2px); box-shadow: 7px 7px 0 var(--bb-ink); }
  ${T}.title-menu .title-mode.sel { text-shadow: none; }
  ${T} .menuBtn.unavailable, ${T} .menuBtn.unavailable:hover, ${T} .menuBtn.unavailable.sel { opacity: .6; color: var(--bb-paper); background: transparent; border-color: transparent; box-shadow: none; transform: none; text-shadow: ${outline(2, 3)}; }
  ${T} .menuBtn.unavailable.sel { border-color: var(--bb-paper); }
  /* The main action: the yellow slab, bigger. */
  ${each('.ui-primary')} { font: 900 24px/1 var(--bb-display); color: var(--bb-ink); background: var(--bb-sun); border: 3px solid var(--bb-ink); border-radius: 0;
    box-shadow: 5px 5px 0 var(--bb-ink); transition: background-color .1s, transform .1s, box-shadow .1s; }
  ${each('.ui-primary:hover')} { background: var(--bb-sun-hi); }
  /* Focus on it: a white ring and an ink ring round the slab, so it reads as chosen and not only as the main action. */
  ${each('.ui-primary.sel, .ui-primary.pad-selected, .ui-primary:focus-visible')} { background: var(--bb-sun-hi); outline: 3px solid var(--bb-ink); outline-offset: 5px;
    transform: translate(-2px, -2px); box-shadow: 7px 7px 0 var(--bb-ink), 0 0 0 5px var(--bb-paper); }
  ${each('.ui-primary .ui-key')} { color: var(--bb-ink); border-color: var(--bb-ink); }
  ${T}.mode-menu .menuBtn.ui-primary { min-height: 68px; font-size: 26px; margin-bottom: 14px; }
  ${L} #lobbyStart, ${L} #lobbyResume, ${L} #lobbyGuestResume, ${L} #lobbyRetry { min-height: 68px; font-size: 26px; }
  ${L}[data-running=true] #lobbyStart { background: var(--bb-paper); color: var(--bb-ink); border: 3px solid var(--bb-ink); min-height: 48px; font-size: 20px; }
  /* Running text on a solid ink plate. */
  ${T} #menuDesc, ${L} .lobby-summary, ${L} #lobbyStatus, ${L} .lobby-hint { align-self: start; justify-self: start; width: fit-content; max-width: 440px; box-sizing: border-box;
    padding: 8px 14px; background: var(--bb-ink); color: var(--bb-paper); font: 600 16px/1.45 var(--bb-text); text-shadow: none; }
  ${L} #lobbyStatus:empty { display: none; }
  /* The line's place is kept when it is empty, one line tall, so pointing at a row never moves the menu (Aleix:
     "when you hover one option, the text below moves everything"). */
  ${T} #menuDesc { min-height: calc(1.45em + 16px); }
  ${T} #menuDesc:empty { visibility: hidden; }
  ${L} .lobby-summary { margin: 12px 0 0; min-height: 0; }
  ${L} .lobby-hint { margin: 0; border-top: 3px solid var(--bb-sea); }
  /* The mode row is the lobby's heading (Boss Rush or Weekly Run, stepped by its arrows): the screen's own title above it
     only said the same words again (pass 228's judges), so it stays for screen readers alone. */
  ${L} .lobby-header .ui-title { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }
  ${L} .lobby-header { justify-content: flex-end; }
  ${L} #lobbyModes .ui-row { font-size: 40px; min-height: 60px; }
  ${L} .lobby-mode .lobby-mode-step { flex: none; padding: 4px 8px 7px; color: var(--bb-ink); background: var(--bb-paper); border: 3px solid var(--bb-ink);
    font: 900 26px/1 var(--bb-text); letter-spacing: 10px; text-shadow: none; }
  ${L} .lobby-more-rows { gap: 6px; margin-top: 10px; }
  ${L} .lobby-more-rows .ui-row, ${L} .lobby-more-list .ui-row, ${T}.mode-menu .menuBtn:not(.ui-primary) { font-size: 26px; min-height: 48px; color: var(--bb-paper); }
  ${L} :is(.lobby-more-rows, .lobby-more-list) .ui-row:is(.sel, .pad-selected, :focus-visible), ${T}.mode-menu .menuBtn:not(.ui-primary).sel { color: var(--bb-ink); text-shadow: none; }
  /* The party on a sea-blue plate framed in ink. */
  ${T} #menuParty, ${L} .lobby-party { padding: 16px 18px 14px; background: var(--bb-sea); border: 3px solid var(--bb-ink); box-shadow: 5px 5px 0 var(--bb-ink); box-sizing: border-box; }
  ${T} #menuParty h2, ${L} .lobby-party h2 { font: 900 26px/1.1 var(--bb-display); color: var(--bb-paper); text-shadow: 2px 2px 0 var(--bb-ink); }
  ${T} #menuParty .party-head, ${L} .lobby-section-title { margin-bottom: 10px; }
  ${T} #menuParty .party-row, ${L} .lobby-player { border-top: 0; border-bottom: 2px solid #ffffff40; border-left: 5px solid transparent; }
  ${T} #menuParty .party-row, ${L} .lobby-player[data-self=true] { border-left-color: var(--bb-sun); }
  ${L} #lobbyPlayers { border-top: 2px solid #ffffff40; }
  ${T} #menuParty .party-name, ${L} .lobby-player-name { font: 800 19px/1.3 var(--bb-text); color: var(--bb-paper); }
  ${T} #menuParty .party-role, ${L} .lobby-player-role { font: 800 14px/1 var(--bb-text); color: var(--bb-sun-hi); }
  ${L} #lobbyCount, ${T} #menuParty .party-count { font: 700 15px/1 var(--bb-text); color: var(--bb-paper); }
  ${L} .lobby-party .lobby-hint { background: none; border: 0; padding: 10px 0 0; font-weight: 600; }
  ${L} .lobby-party .ui-text-button { color: var(--bb-paper); }
  /* The rail: Back and the keys on solid ink along the bottom. */
  /* In place, its ink bled out to both sides and down to the screen's edge, a sun-yellow line along its top. */
  ${T} #menuFoot, ${L} .lobby-footer { bottom: 0; padding-top: 10px; padding-bottom: max(12px, env(safe-area-inset-bottom)); border-top: 0; background: var(--bb-ink);
    box-shadow: 0 0 0 100vmax var(--bb-ink), 0 -3px 0 100vmax var(--bb-sun); clip-path: inset(-3px -100vmax -100vmax -100vmax); color: var(--bb-paper); }
  ${L} .lobby-footer { margin-bottom: calc(-1 * max(16px, 3.5vh)); }
  ${T} #menuFoot .ui-hints, ${T} #menuHint, ${L} .lobby-footer .ui-hints { color: #f0ebe2; font: 600 14px/1.4 var(--bb-text); }
  ${each('.ui-text-button')} { color: var(--bb-paper); font: 700 16px/1.2 var(--bb-text); }
  ${each('.ui-text-button:hover, .ui-text-button.sel, .ui-text-button.pad-selected, .ui-text-button:focus-visible')} { color: var(--bb-ink); background: var(--bb-sun); outline: none; }
  ${each('.ui-key')} { color: var(--bb-paper); border-color: #ffffffa0; background: transparent; font-size: 14px; }
  ${T}.title-menu #menuBox, ${T}.mode-menu #menuBox { padding-left: max(64px, calc(env(safe-area-inset-left) + 24px)); }
  ${L} .lobby-card { padding-left: max(64px, calc(env(safe-area-inset-left) + 24px)); }
  ${L} #lobbyCount { font-variant-numeric: tabular-nums; }
  ${L} .lobby-connection { color: var(--bb-paper); background: var(--bb-ink); padding: 6px 10px; font-weight: 700; font-size: 14px; }
  ${L} #lobbyNotice { background: var(--bb-ink); color: var(--bb-sun-hi); border-left-color: var(--bb-red); }
  /* The sheets over the lobby (More, Controls): an ink-framed plate in the same colours. */
  ${L} .lobby-controls { background: #13233f; border: 3px solid var(--bb-ink); box-shadow: 8px 8px 0 var(--bb-ink), 0 0 0 100vmax #0c121e99; }
  ${L} .lobby-controls h2 { font: 900 28px/1.1 var(--bb-display); color: var(--bb-paper); }
  @media (max-width: 640px) {
    ${T}.title-menu #menuBox h1 { font-size: 40px; }
    ${T}.title-menu .title-mode { font-size: 32px; }
    ${T}.title-menu #menuBox, ${T}.mode-menu #menuBox { padding-left: 20px; }
  }
  @media (max-width: 760px) {
    ${L} #lobbyModes .ui-row { font-size: 28px; }
    ${L} .lobby-card { padding-left: 16px; }
    ${L} .lobby-footer { margin-bottom: calc(-1 * max(16px, env(safe-area-inset-bottom))); }
  }
  @media (max-height: 500px) and (min-width: 560px) {
    ${T}.title-menu #menuBox h1 { font-size: 30px; }
    ${T}.title-menu .title-mode { font-size: 26px; padding-top: 0; padding-bottom: 0; }
    ${T}.mode-menu .menuBtn.ui-primary, ${L} #lobbyStart { min-height: 52px; font-size: 22px; }
    ${T}.title-menu #menuDesc, ${T}.mode-menu:not(:has(#menuParty:not([hidden]))) #menuDesc { margin-top: 0; align-self: end; }
    /* The note beside the column, not under it: five rows and a note don't fit 390 px one above the other. */
    ${T}.title-menu #menuBox, ${T}.mode-menu:not(:has(#menuParty:not([hidden]))) #menuBox { grid-template-columns: minmax(0, 340px) minmax(0, 300px); column-gap: 32px; grid-template-rows: auto auto auto minmax(0, 1fr) auto auto;
      grid-template-areas: "title title" "sub sub" "notice notice" ". ." "list desc" "act act"; }
    ${T}.title-menu #menuBox, ${T}.mode-menu #menuBox, ${L} .lobby-card { padding-left: max(32px, calc(env(safe-area-inset-left) + 16px)); }
    ${T}.title-menu .title-mode { min-height: 44px; }   /* a thumb's target (MENU-03) */
    ${T}.title-menu #menuBox { padding-bottom: 48px; }
    ${L} #lobbyModes .ui-row { min-height: 44px; }
    ${L} .lobby-mode .lobby-mode-step { font-size: 20px; padding: 2px 6px 5px; }
    ${L} .lobby-more-rows { flex-direction: row; margin-top: 8px; gap: 16px; }   /* side by side: the column fits the short screen at a thumb's 44 px */
    ${L} .lobby-more-rows .ui-row { font-size: 22px; min-height: 44px; }
    ${L} .lobby-header { position: absolute; top: 12px; right: 32px; margin: 0; }   /* only the connection chip shows: off the column's way */
    ${L} .lobby-card { padding-top: 14px; }
    ${L} .lobby-party { padding: 10px 14px; }
    ${L} .lobby-party h2 { font-size: 20px; }
    ${L} .lobby-party .lobby-hint { display: none; }
    ${T} #menuDesc, ${L} .lobby-summary { font-size: 14px; padding: 5px 10px; margin-top: 14px; }
    ${T} #menuParty .party-name { font-size: 16px; }
    ${T} #menuParty { padding: 10px 12px; }
    ${T} #menuParty h2 { font-size: 20px; }
    ${T} #menuFoot, ${L} .lobby-footer { padding-top: 6px; padding-bottom: max(6px, env(safe-area-inset-bottom)); }
    ${L} #lobbyModes .ui-row { font-size: 28px; }
  }
  @media (prefers-reduced-motion: reduce) { ${each('.ui-row, .ui-primary')} { transition: none; } }
  `;
  document.head.appendChild(style);
})();

late.register({ get inkOutline() { return inkOutline; } });
export { inkOutline };
