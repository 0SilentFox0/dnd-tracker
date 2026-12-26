import { z } from 'zod';

import { LIST_LIMITS } from '@/lib/constants/list-limits';
import { MAP_LIMITS } from '@/lib/constants/map-limits';
import { MASK_MAX_EDGE } from '@/lib/constants/terrain/battle-size';
import { MAX_TERRAIN_STAMPS } from '@/lib/constants/terrain/limits';
import { WORLD_MAP_MAX_EDGE_PX } from '@/lib/constants/world';
import { boundedRecord } from '@/lib/utils/common/bounded-record';

export const TERRAIN_LIMITS = {
    materials: 32,
    masks: 8,
    nonWorldMaterials: 16,
    nonWorldMasks: 4,
    stamps: MAX_TERRAIN_STAMPS,
    paths: 2000,
    labels: 500,
    maskEdge: MASK_MAX_EDGE,
    sceneEdge: WORLD_MAP_MAX_EDGE_PX,
    settlementItems: 20000,
    settlementPts: 5000,
    lights: 5000,
    /** One per channel of a mask at most */
    fx: 100,
} as const;

const coord = z.number().finite();

const point = z.tuple([coord, coord]);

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

const sNum = coord;

const sId = z.number().int().min(0);

const sStr = z.string().max(64);

const sSize = coord.min(0);

const sPts = z.array(point).max(TERRAIN_LIMITS.settlementPts);

const sPoly = z.array(point).min(3).max(TERRAIN_LIMITS.settlementPts);

const sLine = z.array(point).min(2).max(TERRAIN_LIMITS.settlementPts);

const sTag = { id: sId, g: sId.optional(), u: z.literal(1).optional() };

const sList = <T extends z.ZodTypeAny>(item: T) =>
    z.array(item).max(TERRAIN_LIMITS.settlementItems);

const sRoof = z.enum([
    'terracotta',
    'slate',
    'shingle',
    'thatch',
    'lead',
    'moss',
    'stone',
]);

const sSign = z.union([z.literal(1), z.literal(-1)]);

const sRect = { x: sNum, y: sNum, w: sSize, h: sSize, a: sNum };

const sPart = z.object({
    ...sRect,
    hip: z.boolean().optional(),
    pyr: z.boolean().optional(),
    cut: z.boolean().optional(),
    rk: sRoof.optional(),
    ht: sNum.optional(),
});

const sTower = z.object({
    ...sTag,
    x: sNum,
    y: sNum,
    r: sSize,
    roof: z.enum(['slate', 'terra']).optional(),
    cone: z.boolean().optional(),
    castle: z.literal(true).optional(),
    free: z.literal(true).optional(),
});

const sGate = z.object({
    ...sTag,
    x: sNum,
    y: sNum,
    a: sNum,
    path: sPts.optional(),
    ext: sPts.optional(),
});

const sYard = z.object({
    ...sTag,
    ...sRect,
    churchyard: z.literal(true).optional(),
    dirt: z.literal(true).optional(),
    fill: sStr.optional(),
});

const sHouse = z.object({
    ...sTag,
    ...sRect,
    kind: z.enum([
        'house',
        'barn',
        'shed',
        'church',
        'cathedral',
        'dome',
        'keep',
        'hall',
    ]),
    rk: sRoof,
    tone: sNum,
    tint: sStr,
    ox: sNum,
    oy: sNum,
    ps: sNum,
    hip: z.boolean(),
    pyr: z.boolean().optional(),
    ht: sNum,
    chim: z.boolean(),
    chimS: z.tuple([sSign, sSign]),
    chim2: z.literal(true).optional(),
    chimBig: z.literal(true).optional(),
    dorm: z.union([z.literal(0), z.literal(1)]),
    wear: z.boolean(),
    wings: z
        .array(
            z.object({
                c: sNum,
                ww: sSize,
                wl: sSize,
                sd: sSign,
                hip: z.boolean(),
            })
        )
        .max(8),
    parts: z.array(sPart).max(32).optional(),
    pre: z
        .array(
            z.object({
                t: z.literal('butt'),
                x: sNum,
                y: sNum,
                a: sNum,
                w: sSize,
                h: sSize,
            })
        )
        .max(64)
        .optional(),
    post: z
        .array(
            z.union([
                z.object({
                    t: z.literal('apse'),
                    x: sNum,
                    y: sNum,
                    a: sNum,
                    r: sSize,
                    rk: sRoof,
                }),
                z.object({
                    t: z.literal('cone'),
                    x: sNum,
                    y: sNum,
                    r: sSize,
                    rk: sRoof,
                }),
            ])
        )
        .max(32)
        .optional(),
    pillars: z.literal(true).optional(),
    awning: z.object({ col: sStr, f: sSign }).optional(),
    r: sSize.optional(),
});

const ID_LISTS = [
    'roads',
    'paths',
    'houses',
    'yards',
    'lots',
    'fields',
    'trees',
    'bridges',
    'towers',
    'gates',
    'decor',
    'docks',
    'boats',
    'stalls',
    'greens',
    'uyards',
    'uplazas',
    'ubaileys',
    'uwalls',
    'ugates',
    'utowers',
] as const;

const MAX_SETTLEMENT_EDGE = 2000;

export const settlementSchema = z
    .object({
        w: z.number().positive().max(TERRAIN_LIMITS.sceneEdge),
        h: z.number().positive().max(TERRAIN_LIMITS.sceneEdge),
        seedKey: sStr,
        kind: z.enum(['hamlet', 'village', 'town', 'city', 'capital']),
        opts: z.object({
            wall: z.boolean(),
            river: z.boolean(),
            coast: z.boolean(),
        }),
        biome: z.enum(['savanna-grass-1', 'jungle-floor-2']),
        name: z.string().max(80),
        subtitle: z.string().max(80),
        nextId: sId,
        roads: sList(
            z.object({
                ...sTag,
                pts: sLine,
                w: sSize,
                kind: z.enum(['dirt', 'street']),
                outside: z.literal(true).optional(),
            })
        ),
        paths: sList(
            z.object({
                ...sTag,
                pts: sLine,
                w: sSize,
                apron: z.literal(true).optional(),
            })
        ),
        houses: sList(sHouse),
        yards: sList(sYard),
        lots: sList(
            z.object({
                ...sTag,
                poly: sPoly,
                kind: z.enum(['ward', 'lot', 'park', 'yard', 'bailey']),
                tone: sNum.optional(),
            })
        ),
        fields: sList(
            z.object({
                ...sTag,
                poly: sPoly,
                a: sNum,
                kind: z.enum(['plough', 'wheat', 'green', 'flax', 'orchard']),
                hay: z.boolean(),
            })
        ),
        trees: sList(
            z.object({
                ...sTag,
                x: sNum,
                y: sNum,
                r: sSize,
                sp: z.enum([
                    'oak',
                    'birch',
                    'poplar',
                    'pine',
                    'willow',
                    'bush',
                    'fruit',
                ]),
                j: sNum,
            })
        ),
        ponds: sList(sPoly),
        bridges: sList(
            z.object({ ...sTag, x: sNum, y: sNum, a: sNum, w: sSize, l: sSize })
        ),
        towers: sList(sTower),
        gates: sList(sGate),
        decor: sList(
            z.object({
                ...sTag,
                t: z.enum([
                    'well',
                    'hay',
                    'wheel',
                    'windmill',
                    'grave',
                    'sign',
                    'barrel',
                    'forge',
                ]),
                x: sNum,
                y: sNum,
                a: sNum.optional(),
                s: sNum.optional(),
            })
        ),
        docks: sList(z.object({ ...sTag, a: point, b: point, w: sSize })),
        boats: sList(
            z.object({
                ...sTag,
                x: sNum,
                y: sNum,
                a: sNum,
                len: sSize,
                sail: z.boolean().optional(),
                hue: sNum.optional(),
                ship: z.literal(true).optional(),
            })
        ),
        plazas: sList(sPoly),
        greens: sList(z.object({ id: sId, x: sNum, y: sNum, r: sSize })),
        stalls: sList(z.object({ ...sTag, ...sRect, col: sStr })),
        river: z.object({ pts: sLine, w: sSize }).nullable(),
        coast: z
            .object({
                side: z.union([
                    z.literal(0),
                    z.literal(1),
                    z.literal(2),
                    z.literal(3),
                ]),
                base: sNum,
                amp: sNum,
                off: sNum,
                len: sNum,
                pts: sLine,
            })
            .nullable(),
        wallPoly: sPoly.nullable(),
        cityPoly: sPoly.nullable(),
        gateIdx: z.array(z.number().int()).max(64),
        castle: z.object({ poly: sPoly, c: point }).nullable(),
        hallId: sId.nullable(),
        center: point,
        rw: sNum,
        uyards: sList(sYard),
        uplazas: sList(z.object({ ...sTag, poly: sPoly })),
        ubaileys: sList(z.object({ ...sTag, poly: sPoly })),
        uwalls: sList(z.object({ ...sTag, run: sLine })),
        ugates: sList(sGate),
        utowers: sList(sTower),
    })
    .superRefine((s, ctx) => {
        if (Math.max(s.w, s.h) > MAX_SETTLEMENT_EDGE)
            ctx.addIssue({
                code: 'custom',
                path: ['w'],
                message: 'settlement too large',
            });

        const nWall = s.wallPoly?.length ?? 0;

        if (s.gateIdx.some((i) => i < 0 || i >= nWall))
            ctx.addIssue({
                code: 'custom',
                path: ['gateIdx'],
                message: 'gateIdx out of range',
            });

        let maxId = -1;

        for (const key of ID_LISTS)
            for (const it of s[key]) maxId = Math.max(maxId, it.id);

        if (s.nextId <= maxId)
            ctx.addIssue({
                code: 'custom',
                path: ['nextId'],
                message: 'nextId must exceed every id',
            });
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
