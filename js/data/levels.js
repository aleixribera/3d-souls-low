'use strict';
// Developer rooms for trying out mechanics: listed under Test Grounds, shown only when the page is opened with #dev.
const TEST_LEVELS = [TEST_CROWD, TEST_HEIGHTS, TEST_COURTYARD, TEST_MIXED, TEST_TOWN, TEST_TRAINING, TEST_ABILITIES];
const ALL_LEVELS = [...TEST_LEVELS, ...STORY_LEVELS, SPARRING_LEVEL];   // every level, for lookups and the data check (STORY_LEVELS: js/levels/story-greybox.js)
const DEV = location.hash === '#dev';
