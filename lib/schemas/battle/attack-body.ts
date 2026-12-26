import { z } from 'zod';

import { LIST_LIMITS } from '@/lib/constants/list-limits';
import { STRIKE_RIDER_EFFECTS } from '@/lib/utils/abilities/schema';
import { currentAttackFields } from '@/lib/utils/battle/attack-phase/request-fields';
import { REJECT } from '@/lib/utils/battle/store/reject';
import { isRecord } from '@/lib/utils/common/records/is-record';

export const systemInputSchema = z.object({
    key: z.string(),
    data: z.unknown(),
});

const attackBodyShape = {
    attackerId: z.string(),
    targetId: z.string().optional(),
    targetIds: z.array(z.string()).max(LIST_LIMITS.targets).optional(),
    targetSegmentId: z.string().max(120).optional(),
    attackId: z.string().optional(),
    d20Roll: z.number().int().min(1).max(100).optional(),
    attackRoll: z.number().int().min(1).max(100).optional(),
    attackRolls: z
        .array(z.number().int().min(1).max(100))
        .max(LIST_LIMITS.rolls)
        .optional(),
    // the server rolls d20/d100 itself; client rolls are ignored
    serverRoll: z.boolean().optional(),
    // second d20 per target in attackRolls order; the server decides advantage/disadvantage
    secondRolls: z
        .array(z.number().int().min(1).max(20).nullable())
        .max(LIST_LIMITS.rolls)
        .optional(),
    advantageRoll: z.number().int().min(1).max(20).optional(),
    disadvantageRoll: z.number().int().min(1).max(20).optional(),
    // player choice; applied by the server only when skills set no mode
    rollMode: z.enum(['normal', 'advantage', 'disadvantage']).optional(),
    damageRolls: z.array(z.number()).max(LIST_LIMITS.rolls).default([]),
    secondary: z.boolean().optional(),
    rerollToken: z.boolean().optional(),
    system: systemInputSchema.optional(),
    secondRoll: z.number().int().min(1).max(100).optional(),
    riders: z
        .array(z.enum(STRIKE_RIDER_EFFECTS))
        .min(1)
        .max(3)
        .optional(),
    endTurn: z.boolean().default(false),
};

export const attackBodyInputSchema = z.object(attackBodyShape);

export const attackBodySchema = z.preprocess(
    (raw) => (isRecord(raw) ? currentAttackFields(raw) : raw),
    z
        .object(attackBodyShape)
        .refine(
            (d) =>
                d.serverRoll === true ||
                d.d20Roll !== undefined ||
                d.attackRoll !== undefined ||
                (Array.isArray(d.attackRolls) && d.attackRolls.length > 0),
            { message: REJECT.rollsRequired, path: ['d20Roll'] }
        )
        .refine(
            (d) =>
                d.targetSegmentId !== undefined ||
                d.targetId !== undefined ||
                (d.targetIds !== undefined && d.targetIds.length > 0),
            {
                message: REJECT.oneTargetRequired,
                path: ['targetIds'],
            }
        )
        .refine(
            (d) =>
                d.targetSegmentId === undefined ||
                (d.targetId === undefined && !d.targetIds?.length),
            {
                message: REJECT.segmentOrParticipant,
                path: ['targetSegmentId'],
            }
        )
);
