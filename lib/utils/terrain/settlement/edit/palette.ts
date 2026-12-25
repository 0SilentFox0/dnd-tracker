export type PaletteId =
    | 'mix'
    | 'hs'
    | 'hl'
    | 'hL'
    | 'farm'
    | 'tavern'
    | 'smith'
    | 'shops'
    | 'well'
    | 'church'
    | 'cathedral'
    | 'temple'
    | 'hall'
    | 'tower'
    | 'wall'
    | 'gate'
    | 'castle'
    | 'windmill'
    | 'watermill'
    | 'dock'
    | 'road'
    | 'tree';

export const ROOF_IDS = ['auto', 'thatch', 'shingle', 'terracotta', 'slate', 'moss', 'lead'] as const;

export const SHAPE_IDS = ['auto', 'gable', 'hip', 'pyramid'] as const;

export const ROAD_IDS = ['path', 'dirt', 'street'] as const;

export type PaletteGroup = 'housing' | 'community' | 'fortif' | 'water' | 'other';

export const PALETTE: readonly { group: PaletteGroup; items: readonly PaletteId[] }[] = [
    { group: 'housing', items: ['mix', 'hs', 'hl', 'hL', 'farm', 'tavern', 'smith', 'shops', 'well'] },
    { group: 'community', items: ['church', 'cathedral', 'temple', 'hall'] },
    { group: 'fortif', items: ['tower', 'wall', 'gate', 'castle'] },
    { group: 'water', items: ['windmill', 'watermill', 'dock'] },
    { group: 'other', items: ['road', 'tree'] },
];

export interface PaletteFlags {
    cl?: true;
    snap?: true;
    noalign?: true;
    line?: true;
    drag?: true;
}

export const PALETTE_FLAGS: Record<PaletteId, PaletteFlags> = {
    mix: { cl: true, snap: true },
    hs: { cl: true, snap: true },
    hl: { cl: true, snap: true },
    hL: { cl: true, snap: true },
    farm: { cl: true, snap: true },
    tavern: { snap: true },
    smith: { snap: true },
    shops: { snap: true },
    well: { noalign: true },
    church: { snap: true },
    cathedral: {},
    temple: {},
    hall: {},
    tower: { noalign: true },
    wall: { line: true },
    gate: { noalign: true },
    castle: {},
    windmill: { noalign: true },
    watermill: { noalign: true },
    dock: { noalign: true, drag: true },
    road: { line: true },
    tree: { cl: true, noalign: true },
};
