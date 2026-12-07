// Moved from js/story-result.js by tools/migrate/to-modules.mjs.
import { clamp } from './helpers.js';
import { CONFIG } from './config.js';
import { input } from './input.js';
import { hud } from './hud.js';
import { Game } from './game.js';
import { late } from './late.js';
// ============================================================================
// The Story frame's result (PLAN S2; js/story-run.js shows it when a level's last zone falls)
// ============================================================================
// The level's time, the damage taken and a rank from S to D. The rank scores each against the level's par
// (`story.par`, js/levels/): 1 at or under par, falling to 0 at CONFIG.storyRun.parSpan times par; the two scores are
// averaged and the first of CONFIG.storyRun.ranks the average reaches is the rank. The panel sits on the left over the
// held world, dimmed; Continue (Enter, a click, a tap, a pad's A, or an attack or jump press) closes it and the doors open.

// The rank of a run: { rank, score, timeScore, damageScore }.
function storyRank(time, damage, par) {
  const R = CONFIG.storyRun, part = (v, p) => clamp((R.parSpan - Math.max(v, 0) / p) / (R.parSpan - 1), 0, 1);
  const timeScore = part(time, par.time), damageScore = part(damage, par.damage), score = (timeScore + damageScore) / 2;
  const hit = R.ranks.find(([, least]) => score >= least - 1e-9);
  return { rank: hit ? hit[0] : R.fallback, score, timeScore, damageScore };
}
// 83.4 s -> "1:23".
const storyClock = s => { const t = Math.max(0, Math.floor(s)); return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`; };

const storyResult = (() => {
  const CLOSERS = ['light', 'heavy', 'roll', 'jump', 'rest'];
  let ui = null, onClose = null, shownAt = 0;
  function build() {
    if (ui) return ui;
    const style = document.createElement('style');
    style.textContent = `#storyResult{position:fixed;inset:0;z-index:8;display:none;background:#06080aa8}
      #storyResult.on{display:block}
      #storyResult .panel{position:absolute;left:clamp(16px,7vw,110px);top:50%;transform:translateY(-50%);width:min(320px,calc(100vw - 32px))}
      #storyResult .ui-title{font-size:clamp(26px,3.2vw,40px);text-wrap:balance}
      #storyResult .rank{display:block;margin:18px 0 6px;font:400 clamp(96px,15vh,150px)/.9 var(--ui-display);color:var(--ui-ink)}
      #storyResult .rank.top{color:var(--ui-accent-hi)}
      #storyResult dl{display:grid;grid-template-columns:auto 1fr;gap:12px 28px;margin:18px 0 28px;padding-top:16px;border-top:1px solid var(--ui-line);
        font:400 var(--ui-size-row)/1.2 var(--ui-text);font-variant-numeric:tabular-nums}
      #storyResult dt{color:var(--ui-muted)} #storyResult dd{margin:0;color:var(--ui-ink);text-align:right}
      #storyResult .ui-primary{width:auto;min-width:200px}
      html.touch #storyResult .ui-primary .ui-key{display:none}
      @media (max-height:480px){#storyResult .rank{margin:8px 0 0;font-size:84px}#storyResult dl{margin:10px 0 16px;padding-top:10px}}`;
    document.head.appendChild(style);
    const root = document.createElement('div');
    root.id = 'storyResult';
    root.setAttribute('role', 'dialog'); root.setAttribute('aria-modal', 'true'); root.setAttribute('aria-labelledby', 'storyResultTitle');
    root.innerHTML = '<div class="panel"><h1 class="ui-title" id="storyResultTitle"></h1><span class="rank" aria-label=""></span>'
      + '<dl><dt>Time</dt><dd class="time"></dd><dt>Damage taken</dt><dd class="damage"></dd></dl>'
      + '<button type="button" class="ui-primary">Continue <span class="ui-key">Enter</span></button></div>';
    document.body.appendChild(root);
    ui = { root, title: root.querySelector('h1'), rank: root.querySelector('.rank'), time: root.querySelector('.time'), damage: root.querySelector('.damage'),
      go: root.querySelector('.ui-primary') };
    ui.go.addEventListener('click', ev => { ev.preventDefault(); api.close(); });
    return ui;
  }
  // Before the game's handler (registered first, at load): Enter closes it; Esc is left to pause, and pause over it
  // keeps its keys (a key the menu took is marked).
  window.addEventListener('keydown', ev => {
    if (!api.open || Game.mode !== 'play' || ev.defaultPrevented || !(ev.code === 'Enter' || ev.code === 'Space' || ev.code === 'KeyJ')) return;
    ev.preventDefault(); ev.stopImmediatePropagation();
    if (!ev.repeat) api.close();
  }, true);
  const api = {
    open: false,
    // r: { name, time, damage, rank }; `then` runs once it closes.
    show(r, then) {
      const u = build();
      u.title.textContent = r.name;
      u.rank.textContent = r.rank; u.rank.setAttribute('aria-label', `Rank ${r.rank}`);
      u.rank.classList.toggle('top', r.rank === CONFIG.storyRun.ranks[0][0]);
      u.time.textContent = storyClock(r.time);
      u.damage.textContent = String(Math.round(r.damage));
      u.root.classList.add('on');
      if (typeof hud !== 'undefined') hud.root.classList.add('hidden');
      this.open = true; onClose = then || null; shownAt = performance.now();
      input.clear();
      u.go.focus({ preventScroll: true });
    },
    // Any attack, dodge or jump press closes it too (a pad's A, the touch buttons), once it has been up a moment.
    poll() {
      if (!this.open) return;
      for (const a of CLOSERS) if (input.peek(a)) { input.clear(); if (performance.now() - shownAt > 250 || Game.manualClock) this.close(); return; }
    },
    close() {
      if (!this.open) return;
      this.open = false;
      ui.root.classList.remove('on');
      if (typeof hud !== 'undefined') hud.root.classList.remove('hidden');
      if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
      input.clear();
      const then = onClose; onClose = null;
      if (then) then();
    },
    // Gone without its Continue (leaving the level).
    hide() { if (!ui) return; this.open = false; onClose = null; ui.root.classList.remove('on'); },
    get text() { return ui && this.open ? ui.root.innerText : ''; },
  };
  return api;
})();

late.register({ get storyRank() { return storyRank; }, set storyRank(v) { storyRank = v; }, get storyClock() { return storyClock; }, get storyResult() { return storyResult; } });
export { storyRank, storyClock, storyResult };
