import { z } from 'zod';

import { MAZE_LIMITS, MAZE_SHAPES } from '@/lib/constants/battle';
import { MAP_ART_LIMITS } from '@/lib/constants/map-art/limits';
import {
    isFloorCode,
    WALL_MATERIALS,
} from '@/lib/constants/map-art/materials';
import { decodeTileChunk } from '@/lib/utils/battle/tiles/rle';

export const mazeShapeSchema = z.enum(MAZE_SHAPES);

export const mazeGenerateLayout = {
    shape: mazeShapeSchema.optional(),
    size: z
        .number()
        .int()
        .min(MAZE_LIMITS.minSide)
        .max(MAZE_LIMITS.maxSide)
        .optional(),
};

function validChunk(data: string): boolean {
    try {
        return decodeTileChunk(data).every((c) => c === 0 || isFloorCode(c));
    } catch {
        return false;
    }
}

const wallIds = new Set(WALL_MATERIALS.map((m) => m.id));

export const mazeLookSchema = z.object({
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
    lights: z
        .array(
            z.object({
                x: z.number().int().min(0).max(59),
                y: z.number().int().min(0).max(59),
                radius: z.number().min(1).max(MAZE_LIMITS.lightRadius),
                color: z.string().regex(/^#[0-9a-f]{6}$/i),
                intensity: z.number().min(0).max(1),
                flicker: z.number().min(0).max(1),
            })
        )
        .max(MAZE_LIMITS.lookLights)
        .optional(),
});

const illusionDisguiseSchema = z.object({
    name: z.string().trim().min(1).max(60),
    avatar: z.string().max(500).optional(),
    unitId: z.string().max(64).optional(),
});

const illusionPairSchema = z
    .object({
        a: z.string().min(1).max(64),
        b: z.string().min(1).max(64),
        aSees: illusionDisguiseSchema,
        bSees: illusionDisguiseSchema,
    })
    .refine((p) => p.a !== p.b, {
        message: 'battleSetup.validation.illusionDuplicate',
    });

export const illusionPairsSchema = z.array(illusionPairSchema).max(8);

const illusionGroupSchema = z.object({
    heroes: z
        .array(
            z.object({
                id: z.string().min(1).max(64),
                disguise: illusionDisguiseSchema,
            })
        )
        .min(2)
        .max(20)
        .superRefine((heroes, ctx) => {
            if (new Set(heroes.map((h) => h.id)).size !== heroes.length)
                ctx.addIssue({
                    code: 'custom',
                    message: 'battleSetup.validation.illusionDuplicate',
                });
        }),
});

export const illusionGroupsSchema = z.array(illusionGroupSchema).max(8);

export const mazeStateFlags = {
    moved: z.boolean().optional(),
    placeAll: z.boolean().optional(),
    illusionSwap: z
        .object({
            pairs: illusionPairsSchema.optional(),
            groups: illusionGroupsSchema.optional(),
        })
        .optional(),
};
