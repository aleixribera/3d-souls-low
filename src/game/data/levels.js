// Moved from js/data/levels.js by tools/migrate/to-modules.mjs.
import { TEST_CROWD } from '../levels/test-crowd.js';
import { TEST_HEIGHTS } from '../levels/test-heights.js';
import { TEST_COURTYARD } from '../levels/test-courtyard.js';
import { TEST_MIXED } from '../levels/test-mixed.js';
import { TEST_TOWN } from '../levels/test-town.js';
import { TEST_TRAINING } from '../levels/test-training.js';
import { TEST_ABILITIES } from '../levels/test-abilities.js';
import { SPARRING_LEVEL } from '../levels/sparring.js';
import { STORY_LEVELS } from '../levels/story-greybox.js';
import { late } from '../late.js';
// Developer rooms for trying out mechanics: listed under Test Grounds, shown only when the page is opened with #dev.
const TEST_LEVELS = [TEST_CROWD, TEST_HEIGHTS, TEST_COURTYARD, TEST_MIXED, TEST_TOWN, TEST_TRAINING, TEST_ABILITIES];
const ALL_LEVELS = [...TEST_LEVELS, ...STORY_LEVELS, SPARRING_LEVEL];   // every level, for lookups and the data check (STORY_LEVELS: js/levels/story-greybox.js)
const DEV = typeof location !== 'undefined' && location.hash === '#dev';

late.register({ get TEST_LEVELS() { return TEST_LEVELS; }, get ALL_LEVELS() { return ALL_LEVELS; }, get DEV() { return DEV; } });
export { TEST_LEVELS, ALL_LEVELS, DEV };
