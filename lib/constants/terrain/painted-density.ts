import { STAMP_CATALOG, STAMP_REF_SIZE } from '@/lib/constants/terrain/stamps';
import { WORLD_REF_EDGE } from '@/lib/constants/terrain/world-channels';
import type { TerrainStyle } from '@/types/terrain';

/** Mean image size (px) and opaque share of the catalog variants, measured from public/assets/terrain/stamps. */
const PAINTED_IMAGE: Record<TerrainStyle, Record<string, { w: number; h: number; opaque: number }>> = {
    color: {
        tree: { w: 119, h: 133, opaque: 0.44 },
        pine: { w: 86, h: 133, opaque: 0.36 },
        mountain: { w: 250, h: 167, opaque: 0.47 },
        'mountain-range': { w: 256, h: 143, opaque: 0.42 },
        hill: { w: 256, h: 149, opaque: 0.58 },
    },
    ink: {
        tree: { w: 114, h: 130, opaque: 0.44 },
        pine: { w: 73, h: 130, opaque: 0.31 },
        mountain: { w: 256, h: 125, opaque: 0.42 },
        'mountain-range': { w: 256, h: 132, opaque: 0.53 },
        hill: { w: 249, h: 131, opaque: 0.54 },
    },
};

/** Procedural sprite prototype sizes (mirrors SPRITE_PROTO_SIZE / INK_PROTO_SIZE in the canvas layer). */
const SCHEMATIC_SIZE: Record<TerrainStyle, Record<string, { w: number; h: number }>> = {
    color: { tree: { w: 26, h: 28 }, pine: { w: 22, h: 32 }, mountain: { w: 70, h: 56 } },
    ink: { tree: { w: 24, h: 28 }, pine: { w: 20, h: 30 }, mountain: { w: 70, h: 56 } },
};

/** Share of a procedural sprite's box that is drawn. */
export const SCHEMATIC_OPAQUE = 0.6;

export type DensityGroup = 'forest' | 'mount';

const GROUP_MIX: Record<DensityGroup, Array<[string, number]>> = {
    forest: [
        ['tree', 0.8],
        ['pine', 0.2],
    ],
    mount: [['mountain', 1]],
};

/** Opaque area of a painted category at s = 1 in ref px (scene long side = WORLD_REF_EDGE). */
export function paintedOpaqueArea(style: TerrainStyle, cat: string): number {
    const img = PAINTED_IMAGE[style][cat];

    const base = STAMP_CATALOG[style][cat]?.baseScale;

    if (!img || base === undefined) return 0;

    const k = (base * WORLD_REF_EDGE) / STAMP_REF_SIZE;

    return img.w * k * img.h * k * img.opaque;
}

/** Image size of a painted category at s = 1 in ref px (scene long side = WORLD_REF_EDGE). */
export function paintedRefSize(style: TerrainStyle, cat: string): { w: number; h: number } | null {
    const img = PAINTED_IMAGE[style][cat];

    const base = STAMP_CATALOG[style][cat]?.baseScale;

    if (!img || base === undefined) return null;

    const k = (base * WORLD_REF_EDGE) / STAMP_REF_SIZE;

    return { w: img.w * k, h: img.h * k };
}

export function schematicOpaqueArea(style: TerrainStyle, cat: string): number {
    const s = SCHEMATIC_SIZE[style][cat];

    return s ? s.w * s.h * SCHEMATIC_OPAQUE : 0;
}

/** Grid cell multiplier (<= 1) that gives painted stamps the opaque coverage of the schematic sprites. */
export function paintedCellFactor(style: TerrainStyle, group: DensityGroup): number {
    const mix = GROUP_MIX[group];

    const painted = mix.reduce((sum, [cat, w]) => sum + w * paintedOpaqueArea(style, cat), 0);

    const schematic = mix.reduce((sum, [cat, w]) => sum + w * schematicOpaqueArea(style, cat), 0);

    return painted > 0 && schematic > 0 ? Math.min(1, Math.sqrt(painted / schematic)) : 1;
}
