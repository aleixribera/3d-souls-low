// The open world's HUD: health, Might, the combo, the level, what the key near you does, the island you are on, the
// captain's card when he shows himself, and the compass of islands. DOM only, written when a value changes.
import type { WorldEvent } from '../sim/world.ts';

const el = (id: string) => document.getElementById(id)!;

export class Hud {
  private last: Record<string, string> = {};
  private bannerT = 0; private captainT = 0; private toastT = 0; private entranceT = 0;
  private readonly toasts: string[] = [];

  set(id: string, text: string): void { if (this.last[id] !== text) { this.last[id] = text; el(id).textContent = text; } }
  width(id: string, share: number): void {
    const v = (Math.max(0, Math.min(1, share)) * 100).toFixed(1) + '%';
    if (this.last[id + ':w'] !== v) { this.last[id + ':w'] = v; (el(id) as HTMLElement).style.width = v; }
  }
  show(id: string, on: boolean): void { if (this.last[id + ':on'] !== String(on)) { this.last[id + ':on'] = String(on); el(id).classList.toggle('on', on); } }

  banner(title: string, sub: string): void { el('ow-banner-title').textContent = title; el('ow-banner-sub').textContent = sub; this.bannerT = 4.5; this.show('ow-banner', true); }
  toast(text: string): void { this.toasts.push(text); if (this.toasts.length > 4) this.toasts.shift(); el('ow-toasts').textContent = this.toasts.join('\n'); this.toastT = 3.5; }

  /** An overlord's entrance: his title and name over the fight, gone after `time` s or at any key (skip). */
  entrance(e: Extract<WorldEvent, { type: 'captain' }>, time: number): void {
    el('ow-ent-title').textContent = e.title || ''; el('ow-ent-name').textContent = e.name; el('ow-ent-line').textContent = `“${e.line}”`;
    this.entranceT = time; this.show('ow-entrance', true); this.after = e;
  }
  /** the captain's card waits for his entrance to end */
  private after: Extract<WorldEvent, { type: 'captain' }> | null = null;
  private entranceDone(): void { this.show('ow-entrance', false); if (this.after) { const e = this.after; this.after = null; this.captain(e); } }
  /** Skips an entrance that is playing: true if one was. */
  skipEntrance(): boolean { if (this.entranceT <= 0) return false; this.entranceT = 0; this.entranceDone(); return true; }

  captain(e: Extract<WorldEvent, { type: 'captain' }>): void {
    el('ow-cap-name').textContent = `${e.name}  ·  level ${e.level}${e.scars ? `  ·  ${e.scars} scar${e.scars > 1 ? 's' : ''}` : ''}`;
    el('ow-cap-line').textContent = `“${e.line}”`;
    el('ow-cap-powers').textContent = `${e.strength}   ${e.weakness}`;
    el('ow-cap-bar-name').textContent = e.name;
    this.captainT = 4; this.show('ow-captain', true);   // long enough to read, gone before the fight is under way (the reviews: the card hid the fight)
  }

  /** The captain's fight is over (recruited, killed, fled): his hostile card goes. */
  captainGone(): void { this.captainT = 0; this.show('ow-captain', false); }

  private lastTick = 0;
  /** Once a frame. The words' timers run on the wall clock, not the game's capped step: on a slow machine (10 fps, the
   * step capped at 0.1 s) a 4 s card stayed up for most of the fight (the tenth review: "the card covers a third of the
   * screen for the whole fight"). */
  tick(_dt: number): void {
    const now = performance.now(), dt = this.lastTick ? Math.min(0.5, (now - this.lastTick) / 1000) : 0;
    this.lastTick = now;
    if (this.bannerT > 0 && (this.bannerT -= dt) <= 0) this.show('ow-banner', false);
    if (this.captainT > 0 && (this.captainT -= dt) <= 0) this.show('ow-captain', false);
    if (this.entranceT > 0 && (this.entranceT -= dt) <= 0) this.entranceDone();
    if (this.toastT > 0 && (this.toastT -= dt) <= 0) { this.toasts.length = 0; el('ow-toasts').textContent = ''; }
  }
}
