// Moved from js/play-look.js by tools/migrate/to-modules.mjs.
import { inkOutline } from './menu-look.js';
// ============================================================================
// The in-play panels in the menus' look (PLAN S4 "One UI style", pass 323; js/menu-look.js is the menus' own)
// ============================================================================
// The five-judge panel of 2026-12-04 read the lesson cards, the controls box, the result, the chart and "Press e to heal"
// as a second style, thin grey serif in gilt hairlines, beside the menus' heavy outlined words and ink-framed slabs.
// Here they take the menus' language, with the menus' two faces only (--bb-display, --bb-text, js/menu-look.js):
//   - Panels are solid plates with hard edges: the HUD's notes on ink with a sun-yellow edge, a lesson card on the
//     party's sea blue framed in ink with a hard ink drop. No gradients, no hairlines, no corner ticks.
//   - The key to press is the menus' chosen slab: sun yellow framed in ink, heavy ink type.
//   - Titles are heavy white type with the ink outline; the result and the chart use the menus' rows and slabs.
// Only faces, weights, colours and plates change: every size (and the phone's floors in combat-arena-3d.html) stays.
// Only CSS, after the page's own rules and the panels' (`:root` lifts these over the rules js/story-*.js add on first show).
(() => {
  const O = inkOutline, K = ':root #hud';
  const style = document.createElement('style');
  style.id = 'playLook';
  style.textContent = `
  ${K} { font-family: var(--bb-text); }
  /* The key to press: the chosen slab. */
  ${K} .key, ${K} .lesson-cap { font-family: var(--bb-display); font-weight: 900; color: var(--bb-ink); background: var(--bb-sun); border: 2px solid var(--bb-ink);
    border-radius: 0; box-shadow: 3px 3px 0 var(--bb-ink); text-shadow: none; letter-spacing: 0; }
  ${K} .lesson-cap.mouse, ${K} .lesson-cap.stick, ${K} .lesson-cap.pad { border-radius: 0; letter-spacing: 0; }
  ${K} .lesson-cap.face, ${K} .lesson-cap.touch { border-radius: 50%; }   /* a pad's face buttons and the touch buttons are round */
  ${K} .lesson-cap.face { color: var(--bb-ink); }
  ${K} .lesson-cap.face-a { background: #8fd477; } ${K} .lesson-cap.face-b { background: #f08a76; }
  ${K} .lesson-cap.face-x { background: #8bb6f0; } ${K} .lesson-cap.face-y { background: var(--bb-sun); }
  ${K} .lesson-cap.ps.face-a { background: #8bb6f0; } ${K} .lesson-cap.ps.face-x { background: #eaa2cb; } ${K} .lesson-cap.ps.face-y { background: #8fd477; }
  ${K} .lesson-cap.touch { color: var(--bb-ink); }
  /* The HUD's notes (controls, the healing tip, a group's count): ink plates with a sun-yellow edge. */
  ${K} .hud-tip { background: var(--bb-ink); color: var(--bb-paper); font-family: var(--bb-text); font-weight: 600; text-shadow: none; box-shadow: none; border-left: 4px solid var(--bb-sun); }
  ${K} .hud-tip::before { display: none; }
  ${K} #controlsTipsRows > div > span:first-child { font-weight: 600; }
  ${K} #controlsTipsRows > div > span:last-child { font-family: var(--bb-display); font-weight: 900; color: var(--bb-sun-hi); }
  ${K} #groupTipText { font-weight: 700; }
  ${K} #groupTipCount { font-family: var(--bb-display); font-weight: 900; color: var(--bb-sun-hi); }
  /* The skip tab, the prompt and a line said: on ink. */
  ${K} #storySkip { font-family: var(--bb-text); font-weight: 700; letter-spacing: 0; color: var(--bb-paper); background: var(--bb-ink); border-radius: 0; }
  ${K} #storySkip:hover, ${K} #storySkip:focus-visible { background: var(--bb-ink); outline: 3px solid var(--bb-sun); outline-offset: 2px; }
  ${K} #prompt, ${K} #talk, ${K} #confirm { font-weight: 700; letter-spacing: 0; color: var(--bb-paper); text-shadow: none; }
  ${K} #prompt, ${K} #talk { padding: 6px 16px 6px 8px; background: var(--bb-ink); }
  ${K} #prompt.blocked { color: #b9b0a0; }
  ${K} #confirm { padding: 6px 16px; background: var(--bb-ink); color: var(--bb-sun-hi); }
  ${K} #subtitle { background: var(--bb-ink); padding: 8px 22px 10px; }
  ${K} #subName { font-weight: 800; letter-spacing: 0; text-transform: none; color: var(--bb-sun-hi); }
  ${K} #subText { font-family: var(--bb-text); font-weight: 600; color: var(--bb-paper); text-shadow: none; }
  ${K} .toast { font-weight: 700; letter-spacing: 0; color: var(--bb-paper); background: var(--bb-ink); text-shadow: none; }
  ${K} #helpHint { background: var(--bb-ink); color: #f0ebe2; font-weight: 600; text-shadow: none; }
  ${K} #help { background: var(--bb-ink); border: 0; border-left: 4px solid var(--bb-sun); box-shadow: none; color: var(--bb-paper); font-weight: 600; }
  ${K} #help td:first-child { color: var(--bb-sun-hi); }
  ${K} #help .level { color: #f0ebe2; }
  /* A lesson card: the party's sea-blue plate framed in ink, its name in the menus' heavy outlined type. */
  ${K} #lesson { background: var(--bb-sea); color: var(--bb-paper); border: 3px solid var(--bb-ink); box-shadow: 5px 5px 0 var(--bb-ink); }
  ${K} #lesson::before, ${K} #lesson::after, ${K} .lesson-title::before, ${K} .lesson-title::after { display: none; }
  @keyframes playLessonIn { 0% { opacity: 0; transform: translateY(-12px); } 100% { opacity: 1; transform: none; } }
  ${K} #lesson.show.enter { animation-name: playLessonIn; }
  ${K} .lesson-title { font-family: var(--bb-display); font-weight: 900; font-size: 24px; line-height: 1.1; font-variant: normal; letter-spacing: 0; text-transform: none;
    color: var(--bb-paper); text-shadow: ${O(2, 3)}; }
  ${K} .lesson-name { font-family: var(--bb-text); font-weight: 800; font-size: 13px; letter-spacing: 0; text-transform: none; color: var(--bb-paper); }
  ${K} .lesson-sep { border-color: var(--bb-ink); background: var(--bb-ink); }
  ${K} #lessonText { font-family: var(--bb-text); font-weight: 600; font-size: 16px; color: var(--bb-paper); text-shadow: none; }
  ${K} #lessonHint { font-family: var(--bb-text); font-style: normal; font-weight: 800; color: var(--bb-sun-hi); }
  ${K} .lesson-seal { border-radius: 0; font-family: var(--bb-display); font-weight: 900; color: var(--bb-ink); background: var(--bb-sun); box-shadow: 3px 3px 0 var(--bb-ink);
    border: 2px solid var(--bb-ink); }
  ${K} #lesson.done { border-color: var(--bb-ink); background: #1f4a8c; }
  ${K} #lesson.done .lesson-title { color: var(--bb-sun-hi); }
  ${K}.narrow .lesson-title { font-size: 20px; }
  ${K}.narrow #lessonText { font-size: 15px; }
  /* On a phone the stage draws at --u (0.7): the card's line floored at 14 px on screen, a pad's names at 12 (TYP-01). */
  ${K} #stage #lessonText { font-size: max(16px, calc(14px / var(--u))); }
  ${K} #stage .lesson-name { font-size: max(13px, var(--t12)); } ${K} #stage #lessonHint { font-size: max(14px, var(--t12)); }
  /* The boss's name and the banners: heavy outlined type. */
  ${K} #eName { font-family: var(--bb-display); font-weight: 900; font-variant: normal; letter-spacing: 0; color: var(--bb-paper); text-shadow: ${O(1.5, 2)}; }
  ${K} #eName::before, ${K} #eName::after { display: none; }
  ${K} #eDmg, ${K} .dmgNum, ${K} #rushClock, ${K} #rushMods { font-family: var(--bb-display); font-weight: 900; font-variant: normal; letter-spacing: 0; text-shadow: ${O(1.5, 2)}; }
  ${K} #died .big, ${K} #won .big, ${K} #complete .big, ${K} #rested { font-family: var(--bb-display); font-weight: 900; letter-spacing: 2px; text-shadow: ${O(3, 5)}; }
  ${K} #died .big { color: #e0402a; }
  ${K} #won .big, ${K} #complete .big, ${K} #rested { color: var(--bb-sun-hi); }
  ${K} #died .small, ${K} #won .small, ${K} #complete .small { font-weight: 700; letter-spacing: 0; color: var(--bb-paper); text-shadow: ${O(1.5, 2)}; }
  ${K} #died .tip { color: var(--bb-sun-hi); }
  /* The sparring card and the button hints over a foe. */
  ${K} #sparCard { background: var(--bb-sea); border: 3px solid var(--bb-ink); box-shadow: 5px 5px 0 var(--bb-ink); }
  ${K} #sparCard .spar-name { font-family: var(--bb-display); font-weight: 900; font-variant: normal; letter-spacing: 0; color: var(--bb-paper); text-shadow: ${O(1.5, 2)}; }
  ${K} #sparCard .spar-then, ${K} #sparCard .spar-times { font-family: var(--bb-text); font-weight: 700; color: var(--bb-paper); }
  ${K} #worldHint { font-family: var(--bb-display); font-weight: 900; letter-spacing: 0; text-transform: none; color: var(--bb-paper); text-shadow: ${O(1.5, 2)}; }
  ${K} .akey-bind, ${K} .pheld b { font-family: var(--bb-display); font-weight: 900; }

  /* The result and the chart: over the held world, the menus' own rows and slabs. */
  :root #storyResult, :root #storyChart { background: #06080a59; color: var(--bb-paper); font-family: var(--bb-text); }
  :root #storyResult .ui-title, :root #storyChart .ui-title { font-family: var(--bb-display); font-weight: 900; letter-spacing: -0.01em; color: var(--bb-paper); text-shadow: ${O(3, 5)}; }
  :root #storyResult .rank { font-family: var(--bb-display); font-weight: 900; color: var(--bb-paper); text-shadow: ${O(4, 7)}; }
  :root #storyResult .rank.top { color: var(--bb-sun-hi); }
  :root #storyResult dl { width: fit-content; min-width: 100%; box-sizing: border-box; padding: 12px 16px; border: 0; background: var(--bb-ink);
    font-family: var(--bb-text); font-weight: 700; }
  :root #storyResult dt { color: #f0ebe2; } :root #storyResult dd { color: var(--bb-paper); }
  :root #storyChart .ui-row { font-family: var(--bb-display); font-weight: 900; color: var(--bb-paper); text-shadow: ${O(2, 3)}; border: 3px solid transparent; border-radius: 0; background: transparent; }
  :root #storyChart .ui-row .who { font-family: var(--bb-text); font-weight: 700; color: var(--bb-paper); }
  :root #storyChart .ui-row:hover { border-left-color: var(--bb-sun); }
  :root #storyChart .ui-row[aria-pressed=true], :root #storyChart .ui-row:focus-visible, :root #storyChart .ui-row.pad-selected { color: var(--bb-ink); text-shadow: none;
    background: var(--bb-sun); border-color: var(--bb-ink); box-shadow: 5px 5px 0 var(--bb-ink); outline: none; }
  :root #storyChart .ui-row[aria-pressed=true] .who { color: var(--bb-ink); }
  :root #storyResult .ui-primary, :root #storyChart .ui-primary { font-family: var(--bb-display); font-weight: 900; font-size: 24px; color: var(--bb-ink); background: var(--bb-sun);
    border: 3px solid var(--bb-ink); border-radius: 0; box-shadow: 5px 5px 0 var(--bb-ink); }
  :root #storyResult .ui-primary:hover, :root #storyChart .ui-primary:hover { background: var(--bb-sun-hi); }
  :root #storyResult .ui-primary:focus-visible, :root #storyResult .ui-primary.pad-selected, :root #storyChart .ui-primary:focus-visible, :root #storyChart .ui-primary.pad-selected {
    background: var(--bb-sun-hi); outline: 3px solid var(--bb-ink); outline-offset: 5px; box-shadow: 7px 7px 0 var(--bb-ink), 0 0 0 5px var(--bb-paper); }
  :root #storyResult .ui-key, :root #storyChart .ui-key { font-family: var(--bb-text); font-weight: 700; color: var(--bb-ink); border-color: var(--bb-ink); background: transparent; }
  :root #storyChart .ui-text-button { font-family: var(--bb-text); font-weight: 700; font-size: 16px; color: var(--bb-paper); background: transparent; text-shadow: ${O(1.5, 2)}; }
  :root #storyChart .ui-text-button:hover, :root #storyChart .ui-text-button:focus-visible, :root #storyChart .ui-text-button.pad-selected { color: var(--bb-ink); background: var(--bb-sun); text-shadow: none; outline: none; }
  html.touch #hud #prompt, html.touch #hud #talk { padding-left: 16px; }   /* no key on a phone (js/touch.js) */
  html.touch #storyChart .ui-text-button { min-height: 44px; }   /* a thumb's target (MENU-03) */
  /* A phone held sideways: the list and the chart inside the safe margin (HUD-03; they ran to 5 px of the edges). */
  @media (max-height: 480px) {
    :root #storyChart.on { padding: 16px max(28px, env(safe-area-inset-right)) 16px max(28px, env(safe-area-inset-left)); }
    :root #storyChart .side { width: min(260px, 30vw); }
    :root #storyChart canvas { height: calc(100vh - 64px); }
  }
  :root #storyChart canvas { border: 3px solid var(--bb-ink); box-shadow: 8px 8px 0 var(--bb-ink); box-sizing: border-box; }
  `;
  document.head.appendChild(style);
})();

