import { z } from 'zod';

import {
    HAZARD_DICE_PATTERN,
    MAP_EDGES_PER_OP,
    TURN_TIMER_RANGE,
} from '@/lib/constants/battle';
import { BATTLE_SETUP_LIMITS } from '@/lib/constants/battle/units';
import { LIST_LIMITS } from '@/lib/constants/list-limits';
import { SPELL_RANK_CAP } from '@/lib/constants/spells/spells';
import { systemInputSchema } from '@/lib/schemas/battle/attack-body';
import {
    setupParticipantSchema,
    startZonesSchema,
} from '@/lib/schemas/battle/starts';
import { hexColorSchema } from '@/lib/schemas/common';
import {
    battleMapSchema,
    mapBackgroundSchema,
    motionConfigSchema,
    weatherKindSchema,
} from '@/lib/schemas/maps/battle-map-config';
import { edgeKeySchema, mapCellSchema } from '@/lib/schemas/maps/grid-keys';
import { mazeMarkSymbolSchema } from '@/lib/schemas/maps/maze-parts';
import { SCALE_ID_RE } from '@/lib/utils/abilities/schema/kinds';
import { FOG_MAX_VISION_RADIUS } from '@/lib/utils/battle/fog/constants';
import { REJECT } from '@/lib/utils/battle/store/reject';
import { boundedRecord } from '@/lib/utils/common/records/bounded-record';
import { SCALE_LIMIT } from '@/lib/utils/rules/scales/constants';
import { vocabIds } from '@/lib/utils/rules/systems/vocab';

export { attackBodyInputSchema, attackBodySchema } from '@/lib/schemas/battle/attack-body';
export { edgeKeySchema, mapCellSchema } from '@/lib/schemas/maps/grid-keys';
export { mazeActionSchema, mazeSchema } from '@/lib/schemas/maps/maze-parts';

export const battleVersionBodySchema = z.object({
    expectedVersion: z.number().optional().catch(undefined),
});

export const mazeMarkSchema = z.object({
    participantId: z.string(),
    symbol: mazeMarkSymbolSchema,
});

export const turnTimerSecondsSchema = z
    .number()
    .int()
    .min(TURN_TIMER_RANGE[0])
    .max(TURN_TIMER_RANGE[1]);

export const createBattleSchema = z
    .object({
        name: z.string().min(1).max(100),
        description: z.string().optional(),
        participants: z
            .array(setupParticipantSchema)
            .max(BATTLE_SETUP_LIMITS.rows)
            .refine(
                (list) =>
                    list.reduce((sum, p) => sum + (p.quantity ?? 1), 0) <=
                    BATTLE_SETUP_LIMITS.participants
            ),
        map: battleMapSchema.nullable().optional(),
        mapId: z.string().min(1).optional(),
        startZones: startZonesSchema.optional(),
        turnTimerSeconds: turnTimerSecondsSchema.nullable().optional(),
    })
    .refine((d) => !(d.map && d.mapId), {
        message: 'battleSetup.validation.mapAndMapId',
        path: ['mapId'],
    });

export const critChoiceSchema = z.union([
    z.object({
        choices: boundedRecord(
            z.union([z.number().int(), z.literal('random')]),
            LIST_LIMITS.targets,
            200
        ),
        riders: boundedRecord(
            z.boolean(),
            LIST_LIMITS.targets,
            200
        ).optional(),
    }),
    z.object({ cancel: z.literal(true) }),
]);

export type CritChoiceBody = z.infer<typeof critChoiceSchema>;

export const auraZoneSchema = z.object({
    participantId: z.string(),
    auraId: z.string(),
    targetIds: z.array(z.string()).max(50),
});

export const zoneMoveSchema = z.object({
    zoneId: z.string().min(1),
    to: mapCellSchema,
    free: z.boolean().optional(),
});

export const nextTurnSchema = z.object({ auto: z.literal(true).optional() });

export const moveSchema = z.object({
    participantId: z.string(),
    to: mapCellSchema,
    free: z.boolean().optional(),
    returnToStart: z.literal(true).optional(),
});

/** Any system's type; the write checks the one of the campaign */
const hazardDamageType = z
    .string()
    .max(40)
    .refine((id) => vocabIds('damageTypes').has(id));

export const mapTerrainSchema = z.object({
    cells: z
        .array(z.string().regex(/^\d+:\d+$/))
        .min(1)
        .max(400),
    // terrain: null erases the target spell zones that own the cells
    eraseZone: z.literal(true).optional(),
    terrain: z
        .object({
            kind: z.enum(['wall', 'barrier', 'hazard', 'difficult']),
            label: z.string().max(60).optional(),
            rounds: z.number().int().min(1).max(20).optional(),
            damage: z
                .object({
                    dice: z.string().regex(HAZARD_DICE_PATTERN),
                    type: hazardDamageType,
                })
                .optional(),
        })
        .refine((t) => t.kind !== 'barrier' || t.rounds !== undefined, {
            message: REJECT.barrierDuration,
            path: ['rounds'],
        })
        .nullable(),
});

export const mapWallsSchema = z
    .object({
        kind: z.enum(['walls', 'bars', 'both']),
        add: z.array(edgeKeySchema).max(MAP_EDGES_PER_OP),
        remove: z.array(edgeKeySchema).max(MAP_EDGES_PER_OP),
    })
    .refine((b) => b.add.length + b.remove.length > 0)
    .refine((b) => b.kind !== 'both' || b.add.length === 0);

export const mapEdgeRemoveSchema = z.object({
    edges: z.array(edgeKeySchema).min(1).max(MAP_EDGES_PER_OP),
    restore: z.boolean().optional(),
});

const fogRunSchema = z.tuple([
    z.number().int().min(0).max(199),
    z.number().int().min(0).max(199),
    z.number().int().min(1).max(200),
]);

export const mapFogSchema = z
    .object({
        mode: z.enum(['off', 'reveal', 'vision']).optional(),
        visionRadius: z
            .number()
            .int()
            .min(1)
            .max(FOG_MAX_VISION_RADIUS)
            .optional(),
        add: z.array(fogRunSchema).max(2000).optional(),
        remove: z.array(fogRunSchema).max(2000).optional(),
    })
    .refine(
        (body) =>
            body.mode !== undefined ||
            body.visionRadius !== undefined ||
            !!body.add?.length ||
            !!body.remove?.length
    );

export const mapDoorToggleSchema = z
    .object({
        edge: edgeKeySchema,
        open: z.boolean().optional(),
        locked: z.boolean().optional(),
        actorId: z.string().min(1).optional(),
    })
    .refine((b) => b.open !== undefined || b.locked !== undefined);

export const mapUpdateSchema = z.object({});

export const mapWeatherSchema = z.object({
    weather: weatherKindSchema.nullable(),
});

export { mapLightSchema } from '@/lib/schemas/maps/map-light';

export const mapBackgroundBodySchema = z.object({
    background: mapBackgroundSchema,
});

export const mapMotionSchema = z.object({
    motion: motionConfigSchema.nullable(),
});

export const mapMoveColorSchema = z.object({
    moveColor: hexColorSchema().nullable(),
});

const castSpellShape = {
    casterId: z.string(),
    legendaryKey: z.string().min(1).optional(),
    spellId: z.string(),
    grantKey: z.string().min(1).max(300).optional(),
    castLevel: z.number().int().min(0).max(SPELL_RANK_CAP).optional(),
    targetIds: z.array(z.string()).max(LIST_LIMITS.targets).default([]),
    targetCell: mapCellSchema.optional(),
    passengerId: z.string().min(1).max(64).optional(),
    diceRolls: z.array(z.number()).max(LIST_LIMITS.rolls).default([]),
    saveRolls: z
        .array(
            z.object({
                participantId: z.string(),
                roll: z.number().int().min(1).max(20),
            })
        )
        .max(LIST_LIMITS.rolls)
        .optional(),
    attackRolls: z
        .array(
            z.object({
                participantId: z.string(),
                roll: z.number().int().min(1).max(20),
            })
        )
        .max(LIST_LIMITS.rolls)
        .optional(),
    preview: z.boolean().optional(),
    castingRounds: z.number().int().min(1).max(144000).optional(),
    cancelCasting: z.boolean().optional(),
    free: z.boolean().optional(),
    optionIndex: z.number().int().min(0).max(6).optional(),
    pickedId: z.string().min(1).max(64).optional(),
    pickedIds: boundedRecord(
        z.string().min(1).max(64),
        12,
        z.string().min(1).max(64)
    ).optional(),
    inputCount: z.number().int().min(0).max(40).optional(),
    slotKey: z
        .string()
        .regex(/^([1-9]|10|pact|(pay|hp):([0-9]|10))$/)
        .optional(),
    castRoll: z.number().int().min(1).max(100).optional(),
    serverRoll: z.literal(true).optional(),
    system: systemInputSchema.optional(),
    secondRoll: z.number().int().min(1).max(100).optional(),
    useIngredient: z.literal(true).optional(),
};

export const castSpellInputSchema = z.object(castSpellShape);

export const castSpellSchema = z.object(castSpellShape);

export type SpellRequestData = z.infer<typeof castSpellInputSchema>;

const counterWindowIdSchema = z.string().min(1).max(64);

export const counterWindowSchema = z.discriminatedUnion('action', [
    z.object({
        action: z.literal('counter'),
        windowId: counterWindowIdSchema,
        reactorId: z.string().min(1),
        slotLevel: z.number().int().min(0).max(SPELL_RANK_CAP).optional(),
    }),
    z.object({
        action: z.literal('react'),
        windowId: counterWindowIdSchema,
        reactorId: z.string().min(1),
    }),
    z.object({
        action: z.literal('reaction'),
        windowId: counterWindowIdSchema,
        reactorId: z.string().min(1),
        optionId: z.string().min(1).max(200),
        slotLevel: z.number().int().min(0).max(SPELL_RANK_CAP).optional(),
    }),
    z.object({
        action: z.literal('pass'),
        windowId: counterWindowIdSchema,
        reactorId: z.string().min(1),
    }),
    z.object({
        action: z.literal('expire'),
        windowId: counterWindowIdSchema,
    }),
    z.object({
        action: z.literal('closeAll'),
        windowId: counterWindowIdSchema,
    }),
]);

export type CounterWindowBody = z.infer<typeof counterWindowSchema>;

const rolledDie = z.number().int().min(1).max(100);

/** The dice a person rolled for a waiting strike back */
const enteredStrikeSchema = z.object({
    manualRoll: rolledDie,
    roll: z
        .object({ advantage: rolledDie, disadvantage: rolledDie })
        .partial()
        .optional(),
    damageRolls: z
        .array(z.number().int().min(1).max(1000))
        .max(200)
        .optional(),
});

export const checkRollSchema = z.object({
    rolls: z
        .array(
            z.object({
                participantId: z.string().min(1),
                checkId: z.string().min(1).max(64),
                dice: z.union([
                    z.literal('auto'),
                    z.array(z.number().int().min(1).max(1000)).min(1).max(100),
                    z.object({ strike: enteredStrikeSchema }),
                ]),
            })
        )
        .min(1)
        .max(120),
});

export type CheckRollInput = z.infer<typeof checkRollSchema>;

export const abilityActionSchema = z.object({
    participantId: z.string(),
    abilityKey: z.string(),
    targetParticipantIds: z
        .array(z.string())
        .max(LIST_LIMITS.targets)
        .optional(),
    targetCell: mapCellSchema.optional(),
});

export const bonusActionSchema = abilityActionSchema.extend({
    targetParticipantId: z.string().optional(),
});

export const patchParticipantSchema = z
    .object({
        lairActive: z.boolean().optional(),
        currentHp: z.number().int().min(0).optional(),
        removeFromBattle: z.boolean().optional(),
        returnToReserve: z.boolean().optional(),
        kill: z.boolean().optional(),
        revive: z.boolean().optional(),
        scales: boundedRecord(
            z.number().int().min(-SCALE_LIMIT).max(SCALE_LIMIT),
            LIST_LIMITS.parts,
            z.string().regex(SCALE_ID_RE)
        ).optional(),
    })
    .refine((d) => Object.keys(d).length > 0, {
        message: 'At least one field is required',
    });
