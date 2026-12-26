export const CELL_PX = 256;

/** Cell of the bump, roughness and glow maps */
export const AUX_PX = 128;

export const AUX_SCALE = AUX_PX / CELL_PX;

type Layer = CanvasRenderingContext2D;

export interface AtlasLayers {
    face: Layer;
    bump: Layer | null;
    rough: Layer | null;
    glow: Layer | null;
}
