'use strict';
// ============================================================================
// 3b. Touch controls (PLAN.md item 9, the phone)
// ============================================================================
// The mobile action-game layout, over the game while it is played: a floating stick wherever the left thumb lands on
// the left half, the right half drags the camera, a tap on a foe locks onto it, and the right thumb's buttons sit round
// the light attack (CONFIG.touch). Buttons press codes ('TouchLight') into the same `input` as keys and pad buttons,
// so buffering, holding (heavy charges, block guards) and the deflect tap work unchanged; ACTIONS says what each does.
// It shows on a touch screen (a coarse pointer, or the first touch) and hides again at a key press. Menus stay taps on
// their own buttons; the overlay takes no touch outside play.
const TOUCH_ICONS = {   // 24x24 strokes
  light: '<path d="M5 19 19 5"/><path d="M15 5h4v4"/>',
  heavy: '<path d="M4 20 18 6"/><path d="M8 20 20 8"/><path d="M14 4h6v6"/>',
  dodge: '<path d="M5 6l6 6-6 6"/><path d="M13 6l6 6-6 6"/>',
  deflect: '<path d="M12 3 5 6v6c0 4 3 7 7 9 4-2 7-5 7-9V6z"/>',
  jump: '<path d="M12 20V5"/><path d="M6 11l6-6 6 6"/>',
  interact: '<path d="M8 13V5.5a1.5 1.5 0 0 1 3 0V12"/><path d="M11 11.5v-2a1.5 1.5 0 0 1 3 0V12"/><path d="M14 10.5a1.5 1.5 0 0 1 3 0v4.5a6 6 0 0 1-6 6h-.5a6 6 0 0 1-5-2.7L4 15.5a1.5 1.5 0 0 1 2.5-1.6L8 15.5"/>',
  lock: '<circle cx="12" cy="12" r="6"/><path d="M12 2v5M12 17v5M2 12h5M17 12h5"/>',
  flask: '<path d="M9 3h6M10 3v5l-5 9a2 2 0 0 0 2 3h10a2 2 0 0 0 2-3l-5-9V3"/><path d="M7 15h10"/>',
  pause: '<path d="M9 5v14M15 5v14"/>',
};
const touch = {
  enabled: false,           // shown when the game is played (a touch screen in use)
  shown: false,
  move: { x: 0, y: 0 },     // the stick, y up, length 0..1 (Game.moveInput)
  root: null, stickBase: null, stickKnob: null, buttons: [],
  pointers: new Map(),      // pointerId -> { kind: 'stick'|'look'|'button', ... }
  scale: 1,
  padBusy: false, partyTop: 0, tl: null,   // a pad held last frame; the online party list's top (px) under the corner #aTL

  init() {
    let coarse = false;
    try { coarse = matchMedia('(pointer: coarse)').matches && !matchMedia('(pointer: fine)').matches; } catch (e) { /* no matchMedia */ }
    this.build();
    this.tl = document.getElementById('aTL');
    if (coarse) this.enable(true);
    // The first touch anywhere turns it on (a laptop with a touch screen); a key press turns it off until the next touch.
    window.addEventListener('pointerdown', ev => { if (ev.pointerType === 'touch') this.enable(true); }, { capture: true, passive: true });
    window.addEventListener('keydown', ev => {   // a game key, not typing (the phone's own keyboard in the name field)
      const t = ev.target, typing = ev.isComposing || t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName));
      if (!typing && GAME_CODES.has(ev.code)) this.enable(false);
    }, { capture: true, passive: true });
    window.addEventListener('resize', () => this.layout());
  },
  enable(on) {
    if (on === this.enabled) return;
    this.enabled = on;
    document.documentElement.classList.toggle('touch', on);
    if (!on) this.show(false);
  },
  build() {
    const root = this.root = document.createElement('div');
    root.id = 'touchPad'; root.setAttribute('aria-hidden', 'true'); root.hidden = true;
    const base = this.stickBase = document.createElement('div'), knob = this.stickKnob = document.createElement('div');
    base.className = 'touch-stick'; knob.className = 'touch-knob'; base.appendChild(knob); root.appendChild(base);
    for (const def of CONFIG.touch.buttons) {
      const b = document.createElement('div'), ability = /^ability\d$/.test(def.id);
      b.className = 'touch-btn' + (ability ? ' touch-ability empty' : '') + (def.top !== undefined ? ' touch-top' : '');
      b.dataset.touch = def.id;
      b.innerHTML = ability ? '<i class="touch-fill"></i><span class="touch-icon"></span>' : `<svg viewBox="0 0 24 24" focusable="false">${TOUCH_ICONS[def.id] || ''}</svg>`;
      root.appendChild(b);
      this.buttons.push({ def, el: b, ability, key: ability ? ABILITY_KEYS[+def.id.slice(-1) - 1] : null, id: undefined, k: -1 });
    }
    const style = document.createElement('style'); style.id = 'touchStyle';
    style.textContent = `#touchPad{position:fixed;inset:0;z-index:6;touch-action:none;user-select:none;-webkit-user-select:none;-webkit-touch-callout:none}
#touchPad[hidden]{display:none}
html.touch #aBR,html.touch #controlsTips,html.touch #helpHint,html.touch #publicLobby .ui-key,html.touch .crates-esc,html.touch #lobbyPadHint,html.touch #promptKey,html.touch #talkKey{display:none!important}
html.touch #publicLobby #lobbyModes .ui-row{min-height:44px}
html.touch #onlineParty{left:calc(var(--safe-l,0px) + 12px);right:auto;top:var(--touch-party-top,76px);width:190px;max-height:calc(100vh - var(--touch-party-top,76px) - 90px);overflow:hidden}
html.touch #onlineAlive{max-height:none;overflow:hidden;pointer-events:none}
html.touch #fpsCounter{top:auto!important;right:auto!important;left:calc(var(--safe-l,0px) + 8px)!important;bottom:6px!important}
.touch-btn{position:absolute;box-sizing:border-box;border-radius:50%;background:#0b0c10a6;border:1.5px solid #8a7444;display:grid;place-items:center;
  box-shadow:0 0 0 1px #000000a0;transform:translate(50%,50%)}
.touch-btn svg{width:46%;height:46%;fill:none;stroke:#e6d4a0;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}
.touch-btn.down{background:#d9b56b55;border-color:#f1d9a1}
.touch-top{transform:none}
.touch-ability{--rc:#cfc8b6;overflow:hidden}
.touch-ability[data-rarity=rare]{--rc:#8fb8dc}.touch-ability[data-rarity=legendary]{--rc:#e59a5c}.touch-ability[data-rarity=story]{--rc:#d8545a}
.touch-ability.empty{opacity:.35}
.touch-fill{position:absolute;inset:0;background:color-mix(in srgb,var(--rc) 30%,transparent);transform:scaleY(var(--k,0));transform-origin:bottom}
.touch-icon{position:absolute;inset:22%}.touch-icon svg{width:100%;height:100%;fill:none;stroke:var(--rc);stroke-width:2.4;stroke-linecap:round;stroke-linejoin:round;opacity:.55}
.touch-ability.ready{border-color:#f0d690;box-shadow:0 0 0 1px #000000a0,0 0 10px 1px color-mix(in srgb,var(--rc) 55%,transparent)}.touch-ability.ready .touch-icon svg{opacity:1}
.touch-stick{position:absolute;border-radius:50%;border:1.5px solid #e6d4a055;background:#0b0c1040;transform:translate(-50%,-50%);display:none;pointer-events:none}
.touch-stick.on{display:block}
.touch-knob{position:absolute;left:50%;top:50%;width:44%;height:44%;border-radius:50%;background:#e6d4a0aa;transform:translate(-50%,-50%)}`;
    document.head.appendChild(style);
    document.body.appendChild(root);
    root.addEventListener('pointerdown', ev => this.down(ev));
    for (const type of ['pointermove', 'pointerup', 'pointercancel']) root.addEventListener(type, ev => this.track(ev));
    root.addEventListener('contextmenu', ev => ev.preventDefault());
    this.layout();
  },
  // Every button's place, from CONFIG.touch, the phone's height and its safe area (the notch, the home bar).
  layout() {
    const T = CONFIG.touch, k = this.scale = clamp(window.innerHeight / T.refHeight, T.minScale, 1);
    for (const { def, el } of this.buttons) {
      const s = def.size * k, st = el.style;
      st.width = st.height = s + 'px';
      if (def.top !== undefined) {   // the row at the top right, in from the safe area
        st.right = `calc(var(--safe-r,0px) + ${(12 + def.top * (s + 10)).toFixed(1)}px)`;
        st.top = 'calc(var(--safe-t,0px) + 12px)';
      } else {   // round the light attack: right/bottom of the button's centre (the transform centres it there)
        const a = def.a * Math.PI / 180;
        st.right = `calc(var(--safe-r,0px) + ${((T.anchor[0] - Math.cos(a) * def.r) * k).toFixed(1)}px)`;
        st.bottom = `calc(var(--safe-b,0px) + ${((T.anchor[1] + Math.sin(a) * def.r) * k).toFixed(1)}px)`;
      }
    }
    const d = T.stick.radius * 2 * k;
    this.stickBase.style.width = this.stickBase.style.height = d + 'px';
  },
  show(on) {
    if (on === this.shown) return;
    this.shown = on; this.root.hidden = !on;
    if (!on) this.releaseAll();
  },
  // Let go of everything held: the stick, the camera drag and every button.
  releaseAll() {
    for (const [, t] of this.pointers) if (t.kind === 'button') { if (t.def.code) input.up(t.def.code); t.el.classList.remove('down'); }
    this.pointers.clear(); this.move.x = this.move.y = 0; this.stickBase.classList.remove('on');
  },
  down(ev) {
    ev.preventDefault();
    // A HUD button under the pad (`data-tap`, e.g. level 0's skip, pass 233): the pad lies over the HUD, so it takes the tap.
    for (const el of document.querySelectorAll('#hud [data-tap]')) {
      const r = !el.hidden && el.getBoundingClientRect();
      if (r && r.width && ev.clientX >= r.left && ev.clientX <= r.right && ev.clientY >= r.top && ev.clientY <= r.bottom) { el.click(); return; }
    }
    if (multiplayer.active()) multiplayer.activity();
    try { this.root.setPointerCapture(ev.pointerId); } catch (e) { /* already gone */ }
    const el = ev.target.closest && ev.target.closest('.touch-btn'), b = el && this.buttons.find(x => x.el === el);
    if (b) {
      this.pointers.set(ev.pointerId, { kind: 'button', def: b.def, el });
      el.classList.add('down');
      if (b.def.id === 'pause') Game.pause(false);
      else input.down(b.def.code);
      return;
    }
    if (ev.clientX < window.innerWidth / 2 && ![...this.pointers.values()].some(t => t.kind === 'stick')) {
      this.pointers.set(ev.pointerId, { kind: 'stick', x0: ev.clientX, y0: ev.clientY, t0: performance.now(), far: false });
      const st = this.stickBase.style; st.left = ev.clientX + 'px'; st.top = ev.clientY + 'px';
      this.stickBase.classList.add('on'); this.stickKnob.style.transform = 'translate(-50%,-50%)';
      return;
    }
    this.pointers.set(ev.pointerId, { kind: 'look', x: ev.clientX, y: ev.clientY, x0: ev.clientX, y0: ev.clientY, t0: performance.now(), far: false });
  },
  track(ev) {
    const t = this.pointers.get(ev.pointerId);
    if (!t) return;
    ev.preventDefault();
    const end = ev.type !== 'pointermove', T = CONFIG.touch;
    if (t.kind === 'button') {
      if (!end) return;
      if (t.def.code) input.up(t.def.code);
      t.el.classList.remove('down');
    } else if (t.kind === 'stick') {
      const R = T.stick.radius * this.scale, dx = ev.clientX - t.x0, dy = ev.clientY - t.y0, l = Math.hypot(dx, dy);
      const m = end ? 0 : Math.min(1, l / R), tilt = m < T.stick.dead ? 0 : (m - T.stick.dead) / (1 - T.stick.dead);
      this.move.x = l ? dx / l * tilt : 0; this.move.y = l ? -dy / l * tilt : 0;
      const kx = l ? dx / l * Math.min(l, R) : 0, ky = l ? dy / l * Math.min(l, R) : 0;
      this.stickKnob.style.transform = `translate(calc(-50% + ${kx.toFixed(1)}px), calc(-50% + ${ky.toFixed(1)}px))`;
      if (l > T.tap.move) t.far = true;
      if (end) this.stickBase.classList.remove('on');
    } else {
      const dx = ev.clientX - t.x, dy = ev.clientY - t.y;
      t.x = ev.clientX; t.y = ev.clientY;
      if (Math.hypot(t.x - t.x0, t.y - t.y0) > T.tap.move) t.far = true;
      if (!end && (dx || dy)) Game.mouseLook(dx * T.lookScale, dy * T.lookScale);
    }
    // A short touch that hardly moved, on either half, is a tap: on a foe, it locks on.
    if (t.kind !== 'button' && ev.type === 'pointerup' && !t.far && performance.now() - t.t0 < T.tap.time * 1000) this.tapAt(ev.clientX, ev.clientY);
    if (end) this.pointers.delete(ev.pointerId);
  },
  // A tap: the lockable foe drawn nearest the finger, within `tap.radius` px, is locked at the next step.
  tapAt(x, y) {
    if (Game.mode !== 'play' || !Game.player) return;
    const W = canvas.clientWidth || window.innerWidth, H = canvas.clientHeight || window.innerHeight, R = CONFIG.touch.tap.radius;
    let best = null, bestD = R;
    for (const c of Game.lockable()) {
      if (!c.v) continue;
      const d = Math.hypot((c.v.x + 1) / 2 * W - x, (1 - c.v.y) / 2 * H - y);
      if (d < bestD) { bestD = d; best = c.e; }
    }
    if (best) Game.tapLock = best;
  },
  // Each rendered frame: shown while the game is played on a touch screen and nothing sits over it; the ability
  // buttons mirror the HUD's ability keys (icon, rarity, charge).
  frame() {
    // A gamepad paired to the phone takes over at a button press or a stick pushed well over (not a drifting stick):
    // the controls hide and its button names show, until the next touch.
    const pad = typeof gamepad !== 'undefined' && (gamepad.down.size > 0 || Math.hypot(gamepad.move.x, gamepad.move.y) > 0.6 || Math.hypot(gamepad.look.x, gamepad.look.y) > 0.6);
    if (pad && !this.padBusy && this.enabled) this.enable(false);
    this.padBusy = pad;
    const mp = typeof multiplayer !== 'undefined' ? multiplayer : null;
    const on = this.enabled && Game.mode === 'play' && !(mp && (mp.panelOpen || mp.abilityOpen || mp.spectatorMode || mp.runIntroActive))
      && !(typeof crateScreen !== 'undefined' && crateScreen.open) && !(typeof bootReplay !== 'undefined' && bootReplay?.enabled)
      && !(typeof storyRun !== 'undefined' && storyRun.holding());   // a Story cutscene or result (js/story-run.js)
    this.show(on);
    if (!on) return;
    // Online, the party list sits under the top-left corner's bars and tips (flask, group), never over them.
    const top = this.tl.offsetTop + this.tl.offsetHeight + 10;
    if (top !== this.partyTop) { this.partyTop = top; document.documentElement.style.setProperty('--touch-party-top', top + 'px'); }
    if (!hud.keySlots) return;
    for (const b of this.buttons) {
      if (!b.ability) continue;
      const s = hud.keySlots.find(x => x.key === b.key), id = hud.keyOn && s ? s.id : null;
      if (id !== b.id) {
        b.id = id; b.k = -1;
        b.el.classList.toggle('empty', !id); b.el.dataset.rarity = id ? ABILITY_BY_ID[id].rarity : '';
        b.el.querySelector('.touch-icon').innerHTML = id ? `<svg viewBox="0 0 48 48" focusable="false">${ABILITY_ICONS[id] || ''}</svg>` : '';
      }
      if (id && s.k !== b.k) { b.k = s.k; b.el.style.setProperty('--k', s.k); b.el.classList.toggle('ready', s.k >= 1); }
    }
  },
};
touch.init();
