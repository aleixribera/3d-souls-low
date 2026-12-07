// Moved from js/story-chart.js by tools/migrate/to-modules.mjs.
import { input } from './input.js';
import { gamepad } from './gamepad.js';
import { hud } from './hud.js';
import { Game } from './game.js';
import { late } from './late.js';
// ============================================================================
// The chart at the helm (PLAN S4, VISION: "the helm, a chart of the islands in reach"; js/story-run.js opens it)
// ============================================================================
// The level's doors as islands on a sea chart: where you are (its star back in the sky), a dotted course to each
// island in reach, the islands beyond reach dark. The islands are a list on the left, the chosen one ringed on the
// chart; Set sail takes it. Keys: Up and Down (W, S) choose, Enter (Space, J) sets sail; a tap or click on an island,
// in the list or on the chart, chooses it and a second sets sail; a pad's stick or D-pad chooses and A sets sail. Not
// yet (Esc is left to pause; a pad's B, a dodge) closes it, and the player steps off the helm.
const storyChart = (() => {
  const SAIL = ['jump'], BACK = ['roll'];   // not an attack: a click on the locked canvas is one
  let ui = null, list = [], here = null, dark = [], pick = 0, onPick = null, onBack = null, shownAt = 0, padY = 0;
  const C = { sea: '#2a92d4', sea2: '#52c8dc', deep: '#1a5cae', mark: '#d8f2ff', sand: '#f2c45a', grass: '#6aa86a', grass2: '#3e7a52', ink: '#2a1a10',
    frame: '#4a2a18', frame2: '#6a3a22', route: '#ffffff', dark: '#1d4a86', star: '#ffe28a', roof: '#d0402a', ring: '#ffffff' };
  const FACE = "'Segoe UI Black', 'Arial Black', sans-serif";   // the menus' display face (--bb-display, js/menu-look.js)
  function build() {
    if (ui) return ui;
    const style = document.createElement('style');
    style.textContent = `#storyChart{position:fixed;inset:0;z-index:8;display:none;background:#06080a8c}
      #storyChart.on{display:flex;align-items:center;justify-content:center;gap:clamp(16px,3vw,40px);padding:16px;box-sizing:border-box}
      #storyChart .side{width:min(300px,34vw);flex:none}
      #storyChart .ui-title{font-size:clamp(26px,3.2vw,40px);margin-bottom:14px}
      #storyChart .isles{display:grid;gap:4px;margin:0 0 18px}
      #storyChart .isles .ui-row{min-height:54px;flex-direction:column;align-items:flex-start;justify-content:center;gap:2px}
      #storyChart .isles .who{font:400 var(--ui-size-hint)/1.2 var(--ui-text);color:var(--ui-muted)}
      #storyChart .ui-primary{margin-bottom:8px}
      #storyChart canvas{display:block;height:auto;width:min(640px,56vw);max-height:calc(100vh - 32px);aspect-ratio:640/440;object-fit:contain;cursor:pointer}
      html.touch #storyChart .ui-key{display:none}
      @media (max-height:480px){#storyChart .ui-title{font-size:24px;margin-bottom:8px}#storyChart .isles{margin-bottom:10px}#storyChart .isles .ui-row{min-height:44px}
        #storyChart .ui-primary{min-height:46px}#storyChart canvas{width:auto;height:calc(100vh - 32px)}}`;
    document.head.appendChild(style);
    const root = document.createElement('div');
    root.id = 'storyChart';
    root.setAttribute('role', 'dialog'); root.setAttribute('aria-modal', 'true'); root.setAttribute('aria-labelledby', 'storyChartTitle');
    root.innerHTML = '<div class="side"><h1 class="ui-title" id="storyChartTitle">Set a course</h1><div class="isles" role="listbox" aria-label="Islands in reach"></div>'
      + '<button type="button" class="ui-primary sail">Set sail <span class="ui-key">Enter</span></button>'
      + '<button type="button" class="ui-text-button back">Not yet</button></div><canvas width="1280" height="880" aria-hidden="true"></canvas>';
    document.body.appendChild(root);
    ui = { root, isles: root.querySelector('.isles'), sail: root.querySelector('.sail'), back: root.querySelector('.back'), canvas: root.querySelector('canvas') };
    ui.sail.addEventListener('click', ev => { ev.preventDefault(); api.sail(); });
    ui.back.addEventListener('click', ev => { ev.preventDefault(); api.close(); });
    ui.canvas.addEventListener('click', ev => {
      const r = ui.canvas.getBoundingClientRect(), u = (ev.clientX - r.left) / r.width, v = (ev.clientY - r.top) / r.height;
      let best = -1, bd = 0.09;
      list.forEach((d, i) => { const dist = Math.hypot(d.at[0] - u, (d.at[1] - v) * 440 / 640); if (dist < bd) { bd = dist; best = i; } });
      if (best < 0) return;
      if (best === pick) api.sail(); else choose(best);
    });
    return ui;
  }
  // Before the game's own keys: the chart takes its own while it is up (Esc is left to pause).
  window.addEventListener('keydown', ev => {
    if (!api.open || Game.mode !== 'play' || ev.defaultPrevented) return;
    const k = ev.code;
    if (k === 'ArrowUp' || k === 'KeyW' || k === 'ArrowDown' || k === 'KeyS') { ev.preventDefault(); ev.stopImmediatePropagation(); if (ev.repeat) return; choose(pick + (k === 'ArrowUp' || k === 'KeyW' ? -1 : 1)); return; }
    if (k === 'Enter' || k === 'Space' || k === 'KeyJ') { ev.preventDefault(); ev.stopImmediatePropagation(); if (!ev.repeat) api.sail(); return; }
    if (k === 'Backspace' || k === 'KeyK') { ev.preventDefault(); ev.stopImmediatePropagation(); api.close(); }
  }, true);

  function choose(i) {
    pick = (i + list.length) % list.length;
    [...ui.isles.children].forEach((b, j) => { b.setAttribute('aria-pressed', String(j === pick)); b.setAttribute('aria-selected', String(j === pick)); });
    draw();
  }
  // ---- the chart --------------------------------------------------------------------------------------------------
  function blob(g, x, y, r, seed, fill, line) {   // an island: a lumpy outline round (x, y)
    g.beginPath();
    for (let i = 0; i <= 28; i++) {
      const a = i / 28 * Math.PI * 2, k = 1 + 0.18 * Math.sin(a * 3 + seed) + 0.1 * Math.sin(a * 5 + seed * 2.3);
      g[i ? 'lineTo' : 'moveTo'](x + Math.cos(a) * r * k * 1.25, y + Math.sin(a) * r * k * 0.85);
    }
    g.closePath(); g.fillStyle = fill; g.fill();
    if (line) { g.lineWidth = 5; g.strokeStyle = line; g.stroke(); }
  }
  function star(g, x, y, r, fill) {
    g.beginPath();
    for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, q = i % 2 ? r * 0.45 : r; g[i ? 'lineTo' : 'moveTo'](x + Math.cos(a) * q, y + Math.sin(a) * q); }
    g.closePath(); g.fillStyle = fill; g.fill(); g.lineWidth = 4; g.strokeStyle = C.ink; g.stroke();
  }
  function draw() {
    const g = ui.canvas.getContext('2d'), W = ui.canvas.width, H = ui.canvas.height, m = 34, px = u => m + u * (W - 2 * m), py = v => m + v * (H - 2 * m);
    g.fillStyle = C.frame; g.fillRect(0, 0, W, H);
    g.fillStyle = C.frame2; g.fillRect(10, 10, W - 20, H - 20);
    g.fillStyle = C.sea; g.fillRect(m, m, W - 2 * m, H - 2 * m);
    g.save(); g.beginPath(); g.rect(m, m, W - 2 * m, H - 2 * m); g.clip();
    // Deeper water toward the edges, wave crescents scattered over it.
    g.fillStyle = C.deep; g.globalAlpha = 0.45; g.fillRect(m, m, W - 2 * m, 60); g.fillRect(m, H - m - 60, W - 2 * m, 60); g.globalAlpha = 1;
    g.strokeStyle = C.mark; g.lineWidth = 4; g.lineCap = 'round';
    for (let i = 0; i < 46; i++) { const x = m + ((i * 337) % (W - 2 * m)), y = m + ((i * 211 + 40) % (H - 2 * m)); g.beginPath(); g.arc(x, y, 14, Math.PI * 1.15, Math.PI * 1.85); g.stroke(); }
    // The dark sea beyond reach: islands no star reaches yet.
    for (const [u, v] of dark) blob(g, px(u), py(v), 38, u * 9 + v * 5, C.dark, null);
    // Courses from here to each island in reach.
    g.setLineDash([4, 20]); g.lineWidth = 7;
    list.forEach((d, i) => {
      g.strokeStyle = i === pick ? C.route : '#ffffff8c';
      g.beginPath(); g.moveTo(px(here.at[0]), py(here.at[1]));
      const mx = (px(here.at[0]) + px(d.at[0])) / 2, my = (py(here.at[1]) + py(d.at[1])) / 2 - 40;
      g.quadraticCurveTo(mx, my, px(d.at[0]), py(d.at[1])); g.stroke();
    });
    g.setLineDash([]);
    // Here: its island, red roofs, its star.
    const hx = px(here.at[0]), hy = py(here.at[1]);
    blob(g, hx, hy, 56, 1.3, C.sand, C.ink); blob(g, hx - 6, hy - 6, 38, 2.1, C.grass, null);
    g.fillStyle = C.roof; for (const [dx, dy] of [[-20, 4], [-4, -10], [12, 2], [2, 16]]) g.fillRect(hx + dx, hy + dy, 14, 10);
    star(g, hx, hy - 86, 26, C.star);
    // The islands in reach.
    g.textAlign = 'center'; g.textBaseline = 'top';
    list.forEach((d, i) => {
      const x = px(d.at[0]), y = py(d.at[1]), on = i === pick;
      blob(g, x, y, on ? 52 : 46, i * 2.7 + 0.4, C.sand, C.ink); blob(g, x - 4, y - 6, on ? 34 : 30, i * 1.9 + 1.1, i % 2 ? C.grass2 : C.grass, null);
      if (on) { g.lineWidth = 6; g.strokeStyle = C.ring; g.beginPath(); g.ellipse(x, y, 96, 72, 0, 0, Math.PI * 2); g.stroke(); }
      g.font = `900 ${on ? 44 : 40}px ${FACE}`;
      g.lineWidth = 9; g.strokeStyle = C.ink; g.strokeText(d.island, x, y + 64); g.fillStyle = '#ffffff'; g.fillText(d.island, x, y + 64);
    });
    g.font = `900 40px ${FACE}`;
    g.lineWidth = 9; g.strokeStyle = C.ink; g.strokeText(here.name, hx, hy + 70); g.fillStyle = '#ffffff'; g.fillText(here.name, hx, hy + 70);
    // A compass rose in the corner.
    const cx = W - m - 70, cy = H - m - 70;
    g.fillStyle = '#ffffffd0'; for (const a of [0, Math.PI / 2, Math.PI, Math.PI * 1.5]) { g.beginPath(); g.moveTo(cx + Math.cos(a) * 48, cy + Math.sin(a) * 48);
      g.lineTo(cx + Math.cos(a + 0.5) * 12, cy + Math.sin(a + 0.5) * 12); g.lineTo(cx + Math.cos(a - 0.5) * 12, cy + Math.sin(a - 0.5) * 12); g.fill(); }
    g.restore();
  }

  const api = {
    open: false,
    // islands: [{ id, island, boss, at: [u, v] }]; chart: { here: { name, at }, dark: [[u, v]] }; then(island) on Set sail,
    // back() on Not yet.
    show(islands, chart, then, back) {
      const u = build();
      list = islands; here = chart.here; dark = chart.dark || []; onPick = then; onBack = back || null;
      u.isles.innerHTML = '';
      islands.forEach((d, i) => {
        const b = document.createElement('button');
        b.type = 'button'; b.className = 'ui-row'; b.setAttribute('role', 'option');
        b.innerHTML = `<span class="name"></span><span class="who"></span>`;
        b.querySelector('.name').textContent = d.island; b.querySelector('.who').textContent = d.boss;
        b.addEventListener('click', ev => { ev.preventDefault(); if (pick === i) api.sail(); else choose(i); });
        u.isles.appendChild(b);
      });
      u.root.classList.add('on');
      if (typeof hud !== 'undefined') hud.root.classList.add('hidden');
      this.open = true; shownAt = performance.now();
      const y = typeof gamepad !== 'undefined' ? gamepad.move.y : 0; padY = y > 0.6 ? -1 : y < -0.6 ? 1 : 0;   // a stick still pushed from walking on chooses nothing
      if (document.pointerLockElement && document.exitPointerLock) document.exitPointerLock();   // the mouse free to click (js/boot.js: no pause for it)
      input.clear();
      choose(0);
      u.sail.focus({ preventScroll: true });
    },
    // Each fixed step while it is up: a pad's stick or D-pad chooses, A sets sail, B (a dodge) closes it.
    poll() {
      if (!this.open) return;
      const y = typeof gamepad !== 'undefined' ? gamepad.move.y : 0, dir = y > 0.6 ? -1 : y < -0.6 ? 1 : 0;
      if (dir && dir !== padY) choose(pick + dir);
      padY = dir;
      const ready = performance.now() - shownAt > 250 || Game.manualClock;
      for (const a of SAIL) if (input.peek(a)) { input.clear(); if (ready) this.sail(); return; }
      for (const a of BACK) if (input.peek(a)) { input.clear(); if (ready) this.close(); return; }
    },
    sail() { if (!this.open) return; const d = list[pick], then = onPick; hide(); if (then) then(d); },
    close() { if (!this.open) return; const then = onBack; hide(); if (then) then(); },
    hide() { if (ui && this.open) hide(); },
    get chosen() { return this.open ? list[pick] : null; },
    choose(i) { if (this.open) choose(i); },
    get text() { return ui && this.open ? ui.root.innerText : ''; },
  };
  function hide() {
    api.open = false; onPick = null; onBack = null;
    ui.root.classList.remove('on');
    if (typeof hud !== 'undefined') hud.root.classList.remove('hidden');
    if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
    input.clear();
  }
  return api;
})();

late.register({ get storyChart() { return storyChart; } });
export { storyChart };
