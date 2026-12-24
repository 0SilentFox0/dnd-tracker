/** Longest side of a mask, px. */
export const MASK_MAX_EDGE = 2048;

/** Mask pixels per cell of a battle scene. */
export const CELL_PX = 16;

/** Cells on a side a battle scene can hold; library maps may be larger. */
export const BATTLE_TERRAIN_MAX_SIDE = MASK_MAX_EDGE / CELL_PX;
