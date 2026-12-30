import { z } from 'zod';

import { LIGHT_LEVELS } from '@/lib/constants/battle/light';
import { MAP_BIOMES } from '@/lib/constants/battle/map-biomes';
import { MAP_LIMITS } from '@/lib/constants/battle/map-limits';
import { MAP_MOTION_MAX_SPEED } from '@/lib/constants/battle/motion';
import { WEATHER_KINDS } from '@/lib/constants/battle/weather';
import { DC_CAP } from '@/lib/constants/system-limits';
import { startZonesSchema } from '@/lib/schemas/battle/starts';
import { hexColorSchema } from '@/lib/schemas/common';
import { battleTerrainCellSchema } from '@/lib/schemas/maps/battle-terrain-cell';
import {
    cellKeySchema,
    edgeKeySchema,
    mapCellSchema,
} from '@/lib/schemas/maps/grid-keys';
import { lookFields, lookIssues } from '@/lib/schemas/maps/look-parts';
import { mazeSchema } from '@/lib/schemas/maps/maze-parts';
import { gridOf, inBounds } from '@/lib/utils/battle/grid/geometry';
import { hasPlayableArea } from '@/lib/utils/battle/grid/map/editor';
import { edgeOnGrid } from '@/lib/utils/battle/grid/obstacles/edge-keys';
import { parseEdgeKey } from '@/lib/utils/battle/grid/obstacles/walls';
import { boundedRecord } from '@/lib/utils/common/records/bounded-record';
import { ZoneTriggerSchema } from '@/lib/utils/spells/model/schema';

const MAP_BACKGROUND_PATTERN =
    /^(https:\/\/\S+|data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+|\/battle-maps\/[\w.-]+\.(webp|jpg|png))$/;

/** castId = `<caster>:<spell>@<round>#<seq>` with uuid ids, a zone appends `@<round>` or `#<i>`; summoned ids are `inline:<castId>:<n>`. */
const SPELL_ID_MAX = 200;

export const weatherKindSchema = z.enum(WEATHER_KINDS);

export const doorStateSchema = z.object({
    open: z.boolean(),
    locked: z.boolean().optional(),
});

const TOO_MANY_CELLS = 'battleSetup.validation.tooManyTerrainCells';

/** The three rule layers of a map, with at most `max` cells in each. */
export const ruleCells = (max: number) => {
    const cells = z.array(cellKeySchema).max(max, TOO_MANY_CELLS);

    return {
        blocked: cells.optional(),
        sightBlocked: cells.optional(),
        terrain: boundedRecord(
            battleTerrainCellSchema,
            max,
            cellKeySchema,
            TOO_MANY_CELLS
        ).optional(),
    };
};

export const mapBackgroundSchema = z
    .string()
    .max(7_000_000)
    .refine(
        (v) => MAP_BACKGROUND_PATTERN.test(v),
        'battleSetup.validation.background'
    )
    .nullable();

export const motionConfigSchema = z.object({
    axis: z.enum(['x', 'y']),
    speed: z.number().min(-MAP_MOTION_MAX_SPEED).max(MAP_MOTION_MAX_SPEED),
});

export const mapSide = (max: number) =>
    z.number().int().min(MAP_LIMITS.minSide).max(max);

export const battleMapObject = z.object({
    gridType: z.enum(['square', 'hex']).optional(),
    biome: z.enum(MAP_BIOMES).optional(),
    cols: mapSide(MAP_LIMITS.photoMaxSide),
    rows: mapSide(MAP_LIMITS.photoMaxSide),
    background: mapBackgroundSchema,
    source: z
        .object({
            url: z
                .string()
                .url()
                .max(2000)
                .refine((value) => value.startsWith('https://')),
            attribution: z.string().trim().min(1).max(120),
            license: z.literal('CC-BY-SA-4.0'),
        })
        .optional(),
    opacity: z.number().min(0).max(1),
    startZones: startZonesSchema.optional(),
    ...ruleCells(MAP_LIMITS.maxTerrainCells),
    spellZones: boundedRecord(
        z.object({
            casterId: z.string().max(SPELL_ID_MAX),
            spellId: z.string().max(SPELL_ID_MAX),
            spellName: z.string().max(120),
            dc: z.number().int().min(1).max(DC_CAP),
            side: z.enum(['enemies', 'all']),
            dice: z.string().max(20).optional(),
            centre: mapCellSchema.optional(),
            triggers: z.object({
                onEnter: ZoneTriggerSchema.optional(),
                onTurnStart: ZoneTriggerSchema.optional(),
                onExit: ZoneTriggerSchema.optional(),
            }),
            untilRound: z.number().int().min(1),
            concentrationOf: z
                .object({
                    casterId: z.string().max(SPELL_ID_MAX),
                    castId: z.string().max(SPELL_ID_MAX),
                })
                .optional(),
        }),
        200,
        SPELL_ID_MAX,
        'validation.tooManySpellZones'
    ).optional(),
    backgroundCols: z.number().positive().max(201).optional(),
    backgroundRows: z.number().positive().max(201).optional(),
    artBaked: z.literal(true).optional(),
    terrainBaked: z.literal(true).optional(),
    terrainAnimUrl: mapBackgroundSchema.optional(),
    plainGrid: z.literal(true).optional(),
    gridOffset: z.object({ x: z.number().min(0).lt(1), y: z.number().min(0).lt(1) }).optional(),
    maze: mazeSchema.nullable().optional(),
    ...lookFields,
    weather: weatherKindSchema.nullable().optional(),
    ambientLight: z.enum(LIGHT_LEVELS).optional(),
    motion: motionConfigSchema.nullable().optional(),
    moveColor: hexColorSchema().optional(),
    walls: z.array(edgeKeySchema).max(MAP_LIMITS.inlineMaxEdges).optional(),
    bars: z.array(edgeKeySchema).max(MAP_LIMITS.inlineMaxEdges).optional(),
    doors: boundedRecord(
        doorStateSchema,
        MAP_LIMITS.doorsMax,
        edgeKeySchema,
        'battleSetup.validation.tooManyDoors'
    ).optional(),
});

export const battleMapSchema = battleMapObject
    .superRefine((m, ctx) => {
        lookIssues(m, ctx);

        const grid = gridOf(m);

        if (grid === 'hex' && m.maze)
            ctx.addIssue({
                code: 'custom',
                message: 'battleSetup.validation.hexSquareOnly',
                path: ['gridType'],
            });

        const walls = new Set<string>();

        for (const key of ['walls', 'bars'] as const) {
            const seen = new Set<string>();

            for (const edge of m[key] ?? []) {
                const { a, b } = parseEdgeKey(edge);

                const bad =
                    seen.has(edge) ||
                    !inBounds(m, a) ||
                    !inBounds(m, b) ||
                    !edgeOnGrid(grid, edge) ||
                    (key === 'bars' && walls.has(edge));

                if (bad) {
                    ctx.addIssue({
                        code: 'custom',
                        message: 'battleSetup.validation.badEdges',
                        path: [key],
                    });

                    break;
                }

                seen.add(edge);

                if (key === 'walls') walls.add(edge);
            }
        }

        const solid = new Set([...(m.walls ?? []), ...(m.bars ?? [])]);

        for (const edge of Object.keys(m.doors ?? {})) {
            const { a, b } = parseEdgeKey(edge);

            if (
                solid.has(edge) ||
                !inBounds(m, a) ||
                !inBounds(m, b) ||
                !edgeOnGrid(grid, edge)
            ) {
                ctx.addIssue({
                    code: 'custom',
                    message: 'battleSetup.validation.doorOnWall',
                    path: ['doors'],
                });

                break;
            }
        }
    })
    .refine((m) => hasPlayableArea(m), {
        message: 'battleSetup.validation.playableAreaTooSmall',
        path: ['blocked'],
    });
