'use strict';
// Levels menu order.
const LEVELS = [LEVEL_1, LEVEL_2, LEVEL_3, LEVEL_4, LEVEL_5, LEVEL_6, LEVEL_7, LEVEL_8, LEVEL_9, LEVEL_10, LEVEL_11, LEVEL_12, LEVEL_13, LEVEL_14];
// Developer rooms for trying out mechanics: listed under Test Grounds, shown only when the page is opened with #dev.
const TEST_LEVELS = [TEST_CROWD, TEST_HEIGHTS, TEST_COURTYARD, TEST_MIXED, TEST_TOWN, TEST_TRAINING, TEST_ABILITIES];
const ALL_LEVELS = [...LEVELS, ...TEST_LEVELS, ...STORY_LEVELS, SPARRING_LEVEL];   // every level, for lookups and the data check (STORY_LEVELS: js/levels/story-greybox.js)
const DEV = location.hash === '#dev';
