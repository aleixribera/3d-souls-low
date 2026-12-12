// Engine parts for bigger worlds: places streamed in and out as the player moves, no loading screens, nothing drawn far
// from the scene's origin. Pure and tested headless (tests/world-engine.cjs).
//   origin.ts      floating origin: far from (0, 0) the scene is drawn relative to the player, so nothing jitters
//   streaming.ts   which islands to load, keep and drop, ahead of the player's course, with hysteresis
//   grid.ts        a spatial hash for culling and neighbour queries
//   instancing.ts  one draw call for many copies of a model, culled as a batch
export { FloatingOrigin, type Vec2 } from './origin.ts';
export { IslandStreamer, STREAM_TUNING, type IslandEntry, type IslandState, type StreamHost, type StreamTuning } from './streaming.ts';
export { SpatialGrid } from './grid.ts';
export { InstanceBatch } from './instancing.ts';
