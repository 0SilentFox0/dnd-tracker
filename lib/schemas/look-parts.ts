import { z } from 'zod';

import { MAZE_LIMITS } from '@/lib/constants/battle';
import { MAP_ART_LIMITS } from '@/lib/constants/map-art/limits';
import {
    isFloorCode,
    WALL_MATERIALS,
} from '@/lib/constants/map-art/materials';
import { decodeTileChunk } from '@/lib/utils/battle/tiles/rle';

export const lookLightSchema = z.object({
    x: z.number().int().min(0).max(59),
    y: z.number().int().min(0).max(59),
    radius: z.number().min(1).max(MAZE_LIMITS.lightRadius),
    color: z.string().regex(/^#[0-9a-f]{6}$/i),
    intensity: z.number().min(0).max(1),
    flicker: z.number().min(0).max(1),
});

function validChunk(data: string): boolean {
    try {
        return decodeTileChunk(data).every((c) => c === 0 || isFloorCode(c));
    } catch {
        return false;
    }
}

const wallIds = new Set(WALL_MATERIALS.map((m) => m.id));

export const mapLookSchema = z.object({
    floor: z.number().int().refine(isFloorCode),
    wall: z.string().refine((id) => wallIds.has(id)),
    zones: z
        .array(
            z.object({
                rect: z.object({
                    x: z.number().int().min(0).max(59),
                    y: z.number().int().min(0).max(59),
                    w: z.number().int().min(1).max(60),
                    h: z.number().int().min(1).max(60),
                }),
                floor: z.number().int().refine(isFloorCode),
            })
        )
        .max(MAZE_LIMITS.lookZones)
        .optional(),
    paint: z
        .record(
            z.string().regex(/^\d+:\d+$/),
            z.string().max(MAP_ART_LIMITS.floorChunkChars).startsWith('r1:')
        )
        .refine((r) => Object.keys(r).length <= MAZE_LIMITS.lookPaintChunks)
        .refine((r) => Object.values(r).every(validChunk))
        .optional(),
    lights: z.array(lookLightSchema).max(MAZE_LIMITS.lookLights).optional(),
});

export const mapLookBodySchema = z
    .object({
        look: mapLookSchema.nullable().optional(),
        lights: z.array(lookLightSchema).max(MAZE_LIMITS.lookLights).optional(),
    })
    .refine((v) => v.look !== undefined || v.lights !== undefined);
