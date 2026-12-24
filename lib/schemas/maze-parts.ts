import { z } from 'zod';

import {
    MAZE_DIFFICULTIES,
    MAZE_LIMITS,
    MAZE_MARK_SYMBOLS,
    MAZE_SHAPES,
} from '@/lib/constants/battle';
import { MAP_LIMITS } from '@/lib/constants/map-limits';
import { hexColorSchema } from '@/lib/schemas/common';
import {
    cellKeySchema,
    mapCellSchema,
    squareEdgeKeySchema,
} from '@/lib/schemas/grid-keys';
import { mapLookSchema } from '@/lib/schemas/look-parts';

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

export const mazeDifficultySchema = z.enum(MAZE_DIFFICULTIES);

export const mazeMarkSymbolSchema = z.enum(MAZE_MARK_SYMBOLS);

const mazeLookSchema = mapLookSchema.refine(
    ({ paint = {} }) => Object.keys(paint).length <= MAZE_LIMITS.lookPaintChunks
);

export const mazeSchema = z.object({
    shape: mazeShapeSchema.optional(),
    look: mazeLookSchema.optional(),
    walls: z.array(squareEdgeKeySchema).max(MAP_LIMITS.inlineMaxEdges),
    starts: z.array(cellKeySchema).max(MAZE_LIMITS.maxSide ** 2).optional(),
    exit: mapCellSchema.nullable(),
    difficulty: mazeDifficultySchema,
    teleports: z.array(z.tuple([mapCellSchema, mapCellSchema])).max(20),
    fog: z.array(cellKeySchema).max(MAP_LIMITS.maxTerrainCells),
    marks: z
        .record(
            cellKeySchema,
            z.object({
                symbol: mazeMarkSymbolSchema,
                color: hexColorSchema(),
                by: z.string().max(64),
            })
        )
        .refine(
            (m) => Object.keys(m).length <= MAP_LIMITS.maxTerrainCells,
            'battleSetup.validation.tooManyMarks'
        ),
    dark: z.boolean(),
    ...mazeStateFlags,
});

const mazeFeatureCounts = {
    teleportPairs: z.number().int().min(0).max(MAZE_LIMITS.teleportPairs),
    fogPatches: z.number().int().min(0).max(MAZE_LIMITS.fogPatches),
};

const edgeBatch = z.array(squareEdgeKeySchema).max(MAZE_LIMITS.wallEdgesPerOp);

export const mazeActionSchema = z.discriminatedUnion('op', [
    z.object({
        op: z.literal('generate'),
        difficulty: mazeDifficultySchema,
        ...mazeFeatureCounts,
        exit: mapCellSchema.nullable(),
        ...mazeGenerateLayout,
    }),
    z.object({ op: z.literal('look'), look: mazeLookSchema.nullable() }),
    z.object({
        op: z.literal('reshuffle'),
        mode: z.enum(['walls', 'scatter', 'tunnel']),
        ...mazeFeatureCounts,
    }),
    z.object({ op: z.literal('walls'), add: edgeBatch, remove: edgeBatch }),
    z.object({ op: z.literal('exit'), cell: mapCellSchema }),
    z.object({
        op: z.literal('teleport'),
        pair: z.tuple([mapCellSchema, mapCellSchema]).nullable(),
        removeAt: mapCellSchema.optional(),
    }),
    z.object({
        op: z.literal('fog'),
        cells: z.array(cellKeySchema).max(MAZE_LIMITS.fogCellsPerOp),
        on: z.boolean(),
    }),
    z.object({ op: z.literal('dark'), on: z.boolean() }),
    z
        .object({
            op: z.literal('illusion'),
            pairs: illusionPairsSchema.optional(),
            groups: illusionGroupsSchema.optional(),
        })
        .refine(
            (body) => body.pairs !== undefined || body.groups !== undefined
        ),
    z.object({ op: z.literal('scatterStarts') }),
]);
