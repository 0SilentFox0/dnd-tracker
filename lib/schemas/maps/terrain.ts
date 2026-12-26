import { z } from 'zod';

import { MAP_LIMITS } from '@/lib/constants/battle/map-limits';
import { LIST_LIMITS } from '@/lib/constants/list-limits';
import {
    coord,
    point,
    settlementSchema,
    TERRAIN_LIMITS,
} from '@/lib/schemas/maps/terrain-settlement';
import { boundedRecord } from '@/lib/utils/common/records/bounded-record';

const materialId = z.string().min(1).max(64);

const edge = z.number().int().min(1).max(TERRAIN_LIMITS.sceneEdge);

const stampSchema = z.object({
    t: z.string().min(1).max(64),
    v: z.number().int().min(0),
    x: coord,
    y: coord,
    s: z.number().finite().positive(),
    r: coord,
    f: z.literal(true).optional(),
    hue: coord.optional(),
});

const pathSchema = z
    .object({
        kind: z.enum(['river', 'road', 'wall']),
        pts: z.array(point).min(2).max(5000),
        w: z.number().finite().positive(),
        ws: z.array(z.number().finite().positive()).max(5000).optional(),
        material: materialId.optional(),
        style: z.enum(['tract', 'trail']).optional(),
    })
    .refine((p) => !p.ws || p.ws.length === p.pts.length, {
        path: ['ws'],
        message: 'ws must match pts',
    });

const labelSchema = z.object({
    text: z.string().min(1).max(200),
    x: coord,
    y: coord,
    size: z.number().finite().positive(),
    r: coord.optional(),
    font: z.enum(['serif', 'hand']).optional(),
    kind: z.enum(['region', 'area', 'sea', 'city']).optional(),
    spacing: z.number().finite().min(0).max(2).optional(),
});

const fxSchema = z.object({
    kind: z.enum(['blizzard', 'hell', 'fog']),
    mask: z
        .number()
        .int()
        .min(0)
        .max(TERRAIN_LIMITS.masks - 1),
    channel: z.number().int().min(0).max(3),
});

const openingSchema = z.object({
    kind: z.enum(['door', 'window', 'bars', 'portcullis']),
    material: z.string(),
    locked: z.boolean().optional(),
    open: z.boolean().optional(),
});

const lightSchema = z.object({
    id: z.string(),
    x: coord,
    y: coord,
    radius: coord,
    color: z.string(),
    intensity: coord,
});

const battleSchema = z.object({
    cols: z.number().int().min(1),
    rows: z.number().int().min(1),
    walls: boundedRecord(z.string(), MAP_LIMITS.libraryMaxEdges),
    openings: boundedRecord(openingSchema, MAP_LIMITS.libraryMaxEdges),
    lights: z.array(lightSchema).max(TERRAIN_LIMITS.lights),
    ambient: z.object({ tint: z.string(), darkness: coord }),
    cellOverrides: boundedRecord(
        z.union([materialId, z.literal('none')]),
        MAP_LIMITS.libraryMaxTerrainCells
    ),
});

export const terrainSceneSchema = z
    .object({
        v: z.literal(1),
        mode: z.enum(['world', 'location', 'battle']),
        size: z.object({ w: edge, h: edge }),
        style: z.enum(['color', 'ink']),
        seed: z.number().int(),
        worldScale: z
            .union([z.literal(1), z.literal(2), z.literal(3), z.literal(4)])
            .optional(),
        stampLook: z.enum(['painted', 'schematic']).optional(),
        atlasTone: z.enum(['inkarnate', 'bright']).optional(),
        base: materialId,
        materials: z.array(materialId).max(TERRAIN_LIMITS.materials),
        masks: z.array(z.string().min(1).max(2000)).max(TERRAIN_LIMITS.masks),
        stamps: z
            .array(stampSchema)
            .max(TERRAIN_LIMITS.stamps, 'maps.editor.stamps.limit'),
        paths: z.array(pathSchema).max(TERRAIN_LIMITS.paths),
        labels: z.array(labelSchema).max(TERRAIN_LIMITS.labels),
        fx: z.array(fxSchema).max(TERRAIN_LIMITS.fx),
        settlement: settlementSchema.optional(),
        battle: battleSchema.optional(),
    })
    .superRefine((scene, ctx) => {
        if (new Set(scene.materials).size !== scene.materials.length) {
            ctx.addIssue({
                code: 'custom',
                path: ['materials'],
                message: 'duplicate material',
            });
        }

        if (
            scene.mode !== 'world' &&
            (scene.materials.length > TERRAIN_LIMITS.nonWorldMaterials ||
                scene.masks.length > TERRAIN_LIMITS.nonWorldMasks)
        ) {
            ctx.addIssue({
                code: 'custom',
                path: ['materials'],
                message: 'too many materials or masks',
            });
        }

        if (scene.mode === 'battle') {
            if (
                scene.size.w > TERRAIN_LIMITS.maskEdge ||
                scene.size.h > TERRAIN_LIMITS.maskEdge
            ) {
                ctx.addIssue({
                    code: 'custom',
                    path: ['size'],
                    message: 'battle size too big',
                });
            }

            if (!scene.battle) {
                ctx.addIssue({
                    code: 'custom',
                    path: ['battle'],
                    message: 'battle scene requires battle',
                });
            } else if (
                scene.size.w !== scene.battle.cols * 16 ||
                scene.size.h !== scene.battle.rows * 16
            ) {
                ctx.addIssue({
                    code: 'custom',
                    path: ['size'],
                    message: 'size must equal cols/rows * 16',
                });
            }
        } else if (scene.battle) {
            ctx.addIssue({
                code: 'custom',
                path: ['battle'],
                message: 'battle only allowed in battle mode',
            });
        }

        if (scene.settlement && scene.mode !== 'location') {
            ctx.addIssue({
                code: 'custom',
                path: ['settlement'],
                message: 'settlement only allowed in location mode',
            });
        }

        if (
            scene.settlement &&
            Math.abs(
                scene.settlement.w /
                    scene.settlement.h /
                    (scene.size.w / scene.size.h) -
                    1
            ) > 0.05
        ) {
            ctx.addIssue({
                code: 'custom',
                path: ['settlement'],
                message: 'settlement aspect must match the scene',
            });
        }

        if (
            scene.stampLook !== undefined &&
            scene.mode !== 'world' &&
            scene.mode !== 'location'
        ) {
            ctx.addIssue({
                code: 'custom',
                path: ['stampLook'],
                message: 'stampLook only allowed in world and location modes',
            });
        }

        if (scene.atlasTone !== undefined && scene.mode !== 'world') {
            ctx.addIssue({
                code: 'custom',
                path: ['atlasTone'],
                message: 'atlasTone only allowed in world mode',
            });
        }

        if (scene.worldScale !== undefined && scene.mode !== 'world') {
            ctx.addIssue({
                code: 'custom',
                path: ['worldScale'],
                message: 'worldScale only allowed in world mode',
            });
        }
    });

export const terrainSaveSchema = z.object({
    scene: terrainSceneSchema,
    expectedSceneVersion: z.number().int().min(0),
});

export const terrainBakeSchema = z.object({
    sceneVersion: z.number().int().min(1),
    bakedUrl: z.string().min(1).max(2000),
    animUrl: z.string().min(1).max(2000).optional(),
    width: z.number().int().positive(),
    height: z.number().int().positive(),
});

const stampCategorySchema = z.object({
    variants: z.array(z.string().min(1)).max(LIST_LIMITS.refs),
    baseScale: z.number().finite().positive(),
    footprint: z.number().min(0).max(1),
});

export const stampManifestSchema = z.object({
    version: z.literal(1),
    styles: z.object({
        color: boundedRecord(stampCategorySchema, LIST_LIMITS.refs).optional(),
        ink: boundedRecord(stampCategorySchema, LIST_LIMITS.refs).optional(),
    }),
});

export type StampManifest = z.infer<typeof stampManifestSchema>;
