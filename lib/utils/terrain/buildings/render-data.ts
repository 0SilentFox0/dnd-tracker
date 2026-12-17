import { ROOF_IDS } from '@/lib/constants/terrain/materials/location';
import type { Building, TerrainStyle } from '@/types/terrain';

/** Floats per instance: x, y, w, h, rotation, shape, roofIndex, floors, ridgeAngle, shadowX, shadowY, shadowAlpha, ink, kind, seed, reserved. */
export const BUILDING_STRIDE = 16;

const SHAPE_CODE = { rect: 0, L: 1, round: 2 } as const;

const KINDS = ['house', 'hall', 'tower', 'temple', 'dock', 'wall-tower'] as const;

const SHADOW_DIR: [number, number] = [0.55, 0.83];

const SHADOW_PER_FLOOR = 4;

function idSeed(id: string) {
    let h = 2166136261;

    for (let i = 0; i < id.length; i++) {
        h = Math.imul(h ^ id.charCodeAt(i), 16777619);
    }

    return (h >>> 0) / 4294967296;
}

export function buildingInstances(
    buildings: readonly Building[],
    style: TerrainStyle
): Float32Array {
    const out = new Float32Array(buildings.length * BUILDING_STRIDE);

    buildings.forEach((b, i) => {
        const o = i * BUILDING_STRIDE;

        const floors = b.floors ?? 1;

        const roofIdx = (ROOF_IDS as readonly string[]).indexOf(b.roof);

        const kindIdx = b.kind ? KINDS.indexOf(b.kind) : 0;

        const offset = floors * SHADOW_PER_FLOOR;

        out[o] = b.x;
        out[o + 1] = b.y;
        out[o + 2] = b.w;
        out[o + 3] = b.h;
        out[o + 4] = b.r;
        out[o + 5] = SHAPE_CODE[b.shape];
        out[o + 6] = Math.max(roofIdx, 0);
        out[o + 7] = floors;
        out[o + 8] = b.r + (b.w >= b.h ? 0 : Math.PI / 2);
        out[o + 9] = SHADOW_DIR[0] * offset;
        out[o + 10] = SHADOW_DIR[1] * offset;
        out[o + 11] = style === 'ink' ? 0.2 : 0.35;
        out[o + 12] = style === 'ink' ? 1 : 0;
        out[o + 13] = Math.max(kindIdx, 0);
        out[o + 14] = idSeed(b.id);
    });

    return out;
}
