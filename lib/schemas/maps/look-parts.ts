import { z } from 'zod';

import { API_ERRORS } from '@/lib/constants/api-errors';
import { LOOK_LIMITS } from '@/lib/constants/battle';
import { MAP_LIMITS } from '@/lib/constants/battle/map-limits';
import { MAP_ART_LIMITS } from '@/lib/constants/map-art/limits';
import {
    isFloorCode,
    WALL_MATERIALS,
} from '@/lib/constants/map-art/materials';
import { cellKeySchema, mapCellSchema } from '@/lib/schemas/maps/grid-keys';
import { lightsOutsideMap, lookOutsideMap } from '@/lib/utils/battle/look/bounds';
import { decodeTileChunk } from '@/lib/utils/battle/tiles/rle';
import { boundedRecord } from '@/lib/utils/common/records/bounded-record';
import type { BattleMapConfig } from '@/types/battle/grid';

export const lookLightSchema = mapCellSchema.extend({
    radius: z.number().min(1).max(LOOK_LIMITS.lightRadius),
    color: z.string().regex(/^#[0-9a-f]{6}$/i),
    intensity: z.number().min(0).max(1),
    flicker: z.number().min(0).max(1),
});

export const lookLightsSchema = z
    .array(lookLightSchema)
    .max(LOOK_LIMITS.lookLights);

function validChunk(data: string): boolean {
    try {
        return decodeTileChunk(data).every((c) => c === 0 || isFloorCode(c));
    } catch {
        return false;
    }
}

const wallIds = new Set(WALL_MATERIALS.map((m) => m.id));

export const mapLookSchema = z.object({
    // 0 and '' = the map keeps its own floor and walls (`OVERLAY_LOOK`)
    floor: z.number().int().refine((c) => c === 0 || isFloorCode(c)),
    wall: z.string().refine((id) => id === '' || wallIds.has(id)),
    zones: z
        .array(
            z.object({
                rect: mapCellSchema.extend({
                    w: z.number().int().min(1).max(MAP_LIMITS.tileMaxSide),
                    h: z.number().int().min(1).max(MAP_LIMITS.tileMaxSide),
                }),
                floor: z.number().int().refine(isFloorCode),
            })
        )
        .max(LOOK_LIMITS.lookZones)
        .optional(),
    paint: boundedRecord(
        z.string().max(MAP_ART_LIMITS.floorChunkChars).startsWith('r1:'),
        LOOK_LIMITS.lookPaintChunks,
        cellKeySchema
    )
        .refine((r) => Object.values(r).every(validChunk))
        .optional(),
    lights: lookLightsSchema.optional(),
});

export const mapLookBodySchema = z
    .object({
        look: mapLookSchema.nullable().optional(),
        lights: lookLightsSchema.optional(),
    })
    .refine((v) => v.look !== undefined || v.lights !== undefined);

export const lookFields = {
    look: mapLookSchema.optional(),
    lights: lookLightsSchema.optional(),
};

export function lookIssues(
    m: Pick<BattleMapConfig, 'cols' | 'rows' | 'look' | 'lights'>,
    ctx: z.RefinementCtx,
    prefix: string[] = []
): void {
    const issue = (field: 'look' | 'lights') =>
        ctx.addIssue({
            code: 'custom',
            message: API_ERRORS.BATTLE_LOOK_OUTSIDE,
            path: [...prefix, field],
        });

    if (lookOutsideMap(m, m.look)) issue('look');

    if (lightsOutsideMap(m, m.lights)) issue('lights');
}
