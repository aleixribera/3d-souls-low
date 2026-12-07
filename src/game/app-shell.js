// Moved from js/app-shell.js by tools/migrate/to-modules.mjs.
import { hud } from './hud.js';
import { Game } from './game.js';
import { late } from './late.js';
// ============================================================================
// The installed app's shell (PLAN.md item 9c, the phone)
// ============================================================================
// Three things a phone needs round the game, none of which touch play:
// - Safe areas. The page runs under the notch and home bar (viewport-fit=cover, black-translucent), so the HUD's stage
//   and the touch buttons sit inside --safe-t/r/b/l (combat-arena-3d.html :root). Those read the browser's own insets,
//   and on top of them any strip the visual viewport does not cover: iOS 26.1 to 27.2 installed apps show a status strip
//   while safe-area-inset-top reads 0 (WebKit bug 301994, reports/research-2026-12-02.md), so the visible box is the
//   truth (--vv-t, --vv-b). tools/phone-shell.cjs shoots it with a forced 40 px strip.
// - Landscape only. iOS ignores the manifest's orientation and has no lock, so a phone held upright gets a screen that
//   asks to turn it, and a fight in play pauses behind it.
// - The Add to Home Screen hint: on a phone's first visits in the browser, the title says how to get the full-screen
//   app (Android's own install prompt when the browser offers one). Closing it keeps it closed.
const APP_HINT_KEY = 'combat-arena-3d.installHint';
const appShell = {
  standalone: false, ios: false, portrait: false, closed: false,
  probe: null, turn: null, hint: null, hintText: null, hintInstall: null, installEvent: null,
  inset: { t: 0, r: 0, b: 0, l: 0 },

  init() {
    const media = q => { try { return matchMedia(q).matches; } catch (e) { return false; } };
    this.standalone = media('(display-mode: standalone)') || media('(display-mode: fullscreen)') || navigator.standalone === true;
    this.ios = /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
    // A phone: a finger as the primary pointer on a small screen (not a touch laptop, whose window may be tall).
    const small = Math.min(screen.width || 0, screen.height || 0) > 0 && Math.min(screen.width, screen.height) <= 600;
    this.phone = () => small && media('(pointer: coarse)');
    document.documentElement.classList.toggle('app', this.standalone);
    // A hidden box padded by the safe areas: its computed padding is the insets in px, env() and the strip resolved.
    const probe = this.probe = document.createElement('div');
    probe.id = 'safeProbe'; probe.setAttribute('aria-hidden', 'true');
    document.body.appendChild(probe);

    const turn = this.turn = document.createElement('div');
    turn.id = 'turnPhone'; turn.hidden = true; turn.setAttribute('role', 'alert');
    turn.innerHTML = '<svg viewBox="0 0 64 64" focusable="false" aria-hidden="true"><rect x="22" y="8" width="20" height="36" rx="3"/>'
      + '<path d="M28 39h8"/><path d="M10 50c4 6 12 8 20 7"/><path d="M26 53l4 4-4 4"/></svg><h2>Turn your phone</h2>';
    document.body.appendChild(turn);

    const hint = this.hint = document.createElement('div');
    hint.id = 'installHint';
    hint.innerHTML = '<span id="installHintText"></span><button type="button" id="installHintGo" hidden>Install</button>'
      + '<button type="button" id="installHintClose" aria-label="Close the hint"><svg viewBox="0 0 24 24" focusable="false" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg></button>';
    document.getElementById('menu').appendChild(hint);
    this.hintText = hint.querySelector('#installHintText'); this.hintInstall = hint.querySelector('#installHintGo');
    hint.querySelector('#installHintClose').addEventListener('click', () => this.closeHint());
    this.hintInstall.addEventListener('click', async () => {
      const ev = this.installEvent; if (!ev) return;
      this.installEvent = null;
      try { ev.prompt(); await ev.userChoice; } catch (e) { /* the browser declined to show it */ }
      this.closeHint();
    });
    window.addEventListener('beforeinstallprompt', ev => { ev.preventDefault(); this.installEvent = ev; this.updateHint(); });
    window.addEventListener('appinstalled', () => this.closeHint());

    const update = () => this.update();
    window.addEventListener('resize', update);
    window.addEventListener('orientationchange', update);
    window.visualViewport?.addEventListener('resize', update);
    window.visualViewport?.addEventListener('scroll', update);
    this.update();
  },

  // The strip the visual viewport leaves uncovered (at no pinch zoom), the insets it gives, the upright check.
  update() {
    const vv = window.visualViewport, root = document.documentElement.style;
    let top = 0, bottom = 0;
    // Not while typing (the on-screen keyboard scrolls and shrinks the visible box) nor pinch-zoomed; and a gap over a
    // quarter of the screen is a keyboard, not a strip.
    const a = document.activeElement, typing = a && (a.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName));
    if (vv && !typing && Math.abs(vv.scale - 1) < 0.01) {
      const quarter = window.innerHeight * 0.25;
      top = Math.max(0, Math.round(vv.offsetTop));
      bottom = Math.max(0, Math.round(window.innerHeight - vv.height - vv.offsetTop));
      if (top > quarter) top = 0;
      if (bottom > quarter) bottom = 0;
    }
    root.setProperty('--vv-t', top + 'px');
    root.setProperty('--vv-b', bottom + 'px');
    const c = getComputedStyle(this.probe), px = v => parseFloat(v) || 0;
    const inset = { t: px(c.paddingTop), r: px(c.paddingRight), b: px(c.paddingBottom), l: px(c.paddingLeft) };
    const moved = ['t', 'r', 'b', 'l'].some(k => inset[k] !== this.inset[k]);
    this.inset = inset;
    if (moved) {
      if (typeof hud !== 'undefined' && hud.root) hud.layout();
      if (typeof late.touch !== 'undefined' && late.touch.root) late.touch.layout();
    }
    const portrait = this.phone() && window.innerHeight > window.innerWidth;
    if (portrait !== this.portrait) {
      this.portrait = portrait;
      this.turn.hidden = !portrait;
      document.documentElement.classList.toggle('upright', portrait);
      if (portrait && typeof Game !== 'undefined' && Game.mode === 'play') Game.pause(true);
    }
    this.updateHint();
  },

  updateHint() {
    let closed = this.closed;
    try { closed = closed || localStorage.getItem(APP_HINT_KEY) === 'closed'; } catch (e) { /* storage off: show it this visit */ }
    const show = !this.standalone && !closed && this.phone() && (this.ios || !!this.installEvent || /Android/.test(navigator.userAgent));
    this.hint.classList.toggle('on', show);
    if (!show) return;
    this.hintInstall.hidden = !this.installEvent;
    this.hintText.textContent = this.installEvent ? 'Play full screen as an app'
      : this.ios ? 'Full screen: Share, then Add to Home Screen' : 'Full screen: browser menu, then Add to Home screen';
  },
  closeHint() {
    try { localStorage.setItem(APP_HINT_KEY, 'closed'); } catch (e) { /* storage off: closed for this visit */ }
    this.closed = true;
    this.hint.classList.remove('on');
  },
};
appShell.init();

late.register({ get APP_HINT_KEY() { return APP_HINT_KEY; }, get appShell() { return appShell; } });
export { APP_HINT_KEY, appShell };
