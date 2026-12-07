// Mode 3, the Open World (scaffold): one continuous sea with islands streamed in and out as the ship sails, no loading
// screens. These are its engine parts; the mode itself (the sea scene, the ship, the living world) builds on them.
//   origin.ts      floating origin: far from (0, 0) the scene is drawn relative to the player, so nothing jitters
//   streaming.ts   which islands to load, keep and drop, ahead of the ship's course, with hysteresis
//   grid.ts        a spatial hash for culling and neighbour queries
//   instancing.ts  one draw call for many copies of a model, culled as a batch
export { FloatingOrigin, type Vec2 } from './origin.ts';
export { IslandStreamer, STREAM_TUNING, type IslandEntry, type IslandState, type StreamHost, type StreamTuning } from './streaming.ts';
export { SpatialGrid } from './grid.ts';
export { InstanceBatch } from './instancing.ts';
