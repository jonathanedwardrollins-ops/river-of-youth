/**
 * Top-level game configuration. The working title lives here so it can be
 * swapped out in one place later.
 */
export const GAME_TITLE = 'River of Youth';

/** Internal pixel-art resolution (16:9). Scaled up with integer zoom. */
export const GAME_WIDTH = 480;
export const GAME_HEIGHT = 270;

/** Size of one world tile / raft grid cell in pixels. */
export const TILE = 16;

/** Key used to toggle the developer debug overlay. */
export const DEBUG_KEY = 'F2';

/** Fixed seed for deterministic runs; set to null for a random seed. */
export const WORLD_SEED: number | null = null;
