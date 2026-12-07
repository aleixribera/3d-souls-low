// Moved from js/data/lobby-intros.js by tools/migrate/to-modules.mjs.
import { late } from '../late.js';
// New public runs only: online play is Boss Rush and the weekly run. Canonical copy: STORY.md, Public-lobby opening ceremonies.
const LOBBY_INTROS = [
  { id: 'boss-rush', title: 'BOSS RUSH', goal: 'Answer every boss that comes, until the last of you falls.' },
  { id: 'weekly', title: 'WEEKLY RUN', goal: 'The same bosses for everyone this week. Go further than the rest.' },
];

late.register({ get LOBBY_INTROS() { return LOBBY_INTROS; } });
export { LOBBY_INTROS };
