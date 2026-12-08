// The open world's HUD: health, Might, the combo, the level, what the key near you does, the island you are on, the
// captain's card when he shows himself, and the compass of islands. DOM only, written when a value changes.
import type { WorldEvent } from '../sim/world.ts';

const el = (id: string) => document.getElementById(id)!;

export class Hud {
  private last: Record<string, string> = {};
  private bannerT = 0; private captainT = 0; private toastT = 0;
  private readonly toasts: string[] = [];

  set(id: string, text: string): void { if (this.last[id] !== text) { this.last[id] = text; el(id).textContent = text; } }
  width(id: string, share: number): void {
    const v = (Math.max(0, Math.min(1, share)) * 100).toFixed(1) + '%';
    if (this.last[id + ':w'] !== v) { this.last[id + ':w'] = v; (el(id) as HTMLElement).style.width = v; }
  }
  show(id: string, on: boolean): void { if (this.last[id + ':on'] !== String(on)) { this.last[id + ':on'] = String(on); el(id).classList.toggle('on', on); } }

  banner(title: string, sub: string): void { el('ow-banner-title').textContent = title; el('ow-banner-sub').textContent = sub; this.bannerT = 4.5; this.show('ow-banner', true); }
  toast(text: string): void { this.toasts.push(text); if (this.toasts.length > 4) this.toasts.shift(); el('ow-toasts').textContent = this.toasts.join('\n'); this.toastT = 3.5; }

  captain(e: Extract<WorldEvent, { type: 'captain' }>): void {
    el('ow-cap-name').textContent = `${e.name}  ·  level ${e.level}${e.scars ? `  ·  ${e.scars} scar${e.scars > 1 ? 's' : ''}` : ''}`;
    el('ow-cap-line').textContent = `“${e.line}”`;
    el('ow-cap-powers').textContent = `${e.strength}   ${e.weakness}`;
    this.captainT = 7; this.show('ow-captain', true);
  }

  /** The captain's fight is over (recruited, killed, fled): his hostile card goes. */
  captainGone(): void { this.captainT = 0; this.show('ow-captain', false); }

  tick(dt: number): void {
    if (this.bannerT > 0 && (this.bannerT -= dt) <= 0) this.show('ow-banner', false);
    if (this.captainT > 0 && (this.captainT -= dt) <= 0) this.show('ow-captain', false);
    if (this.toastT > 0 && (this.toastT -= dt) <= 0) { this.toasts.length = 0; el('ow-toasts').textContent = ''; }
  }
}
