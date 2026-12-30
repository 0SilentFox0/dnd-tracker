import { z } from 'zod';

import {
    CONDITION_SUBJECTS,
    type ConditionSubject,
    DAMAGE_KINDS,
    type DamageKind,
    TERRAIN_CONDITION_KINDS,
    type TerrainConditionKind,
} from './kinds';

import { LIGHT_LEVELS, type LightLevel } from '@/lib/constants/battle/light';
import {
    type CreatureSize,
    MONSTER_SIZES,
} from '@/lib/constants/content/monster';
import { LIST_LIMITS } from '@/lib/constants/list-limits';
import { ScaleIdSchema } from '@/lib/utils/abilities/schema/common';
import type { Degree } from '@/lib/utils/battle/common/degree';

export {
    CONDITION_SUBJECTS,
    type ConditionSubject,
    TERRAIN_CONDITION_KINDS,
    type TerrainConditionKind,
} from './kinds';

export const WORN_ARMOR_KINDS = ['none', 'light', 'medium', 'heavy'] as const;

export type WornArmorKind = (typeof WORN_ARMOR_KINDS)[number];

export type Condition =
    | { type: 'hpBelow'; who: ConditionSubject; percent: number }
    | { type: 'hpAbove'; who: ConditionSubject; percent: number }
    | { type: 'hpAtMost'; who: ConditionSubject; amount: number }
    | { type: 'attackKind'; kind: DamageKind }
    | { type: 'targetHasCondition'; condition: string; bySelf?: boolean }
    | { type: 'targetCreatureType'; types: string[]; who?: ConditionSubject }
    | { type: 'targetRace'; races: string[] }
    | { type: 'weaponTrait'; traits: string[] }
    | {
          type: 'targetSize';
          who: ConditionSubject;
          min?: CreatureSize;
          max?: CreatureSize;
      }
    | { type: 'targetHasTag'; who: ConditionSubject; tags: string[] }
    | {
          type: 'saveResult';
          result: 'fail' | 'success';
          byAtLeast?: number;
          degree?: Degree;
      }
    | { type: 'onTerrain'; who: ConditionSubject; kind: TerrainConditionKind }
    | { type: 'inLight'; who: ConditionSubject; level: LightLevel }
    | { type: 'targetDead' }
    | { type: 'actorIsEnemy' }
    | { type: 'actorIsGrantSource' }
    | {
          type: 'hasMark';
          who: ConditionSubject;
          markId: string;
          bySelf?: boolean;
      }
    | {
          type: 'armorWorn';
          categories: WornArmorKind[];
          shield?: 'with' | 'without';
      }
    | { type: 'attackRollMode'; mode: 'advantage' | 'disadvantage' | 'normal' }
    | { type: 'allyAdjacent' }
    | { type: 'notMoved' }
    | { type: 'withThisItem' }
    | { type: 'critical' }
    | { type: 'scaleAtLeast'; who: ConditionSubject; scale: string; value: number }
    /** `unspent`: neither the action nor the bonus action is gone yet */
    | { type: 'freeTurn'; unspent?: true }
    | { type: 'not'; condition: Condition }
    | { type: 'all'; conditions: Condition[] }
    | { type: 'any'; conditions: Condition[] };

const subject = z.enum(CONDITION_SUBJECTS);

export function sizeRangeValid(r: {
    min?: CreatureSize;
    max?: CreatureSize | 'belowCaster';
}): boolean {
    if (!r.min && !r.max) return false;

    if (!r.min || !r.max || r.max === 'belowCaster') return true;

    return MONSTER_SIZES.indexOf(r.min) <= MONSTER_SIZES.indexOf(r.max);
}

const percent = z.number().min(1).max(100);

export const ConditionSchema: z.ZodType<Condition> = z.lazy(() =>
    z.discriminatedUnion('type', [
        z.object({ type: z.literal('hpBelow'), who: subject, percent }),
        z.object({ type: z.literal('hpAbove'), who: subject, percent }),
        z.object({
            type: z.literal('hpAtMost'),
            who: subject,
            amount: z.number().int().min(1).max(10000),
        }),
        z.object({ type: z.literal('attackKind'), kind: z.enum(DAMAGE_KINDS) }),
        z.object({
            type: z.literal('targetHasCondition'),
            condition: z.string().min(1),
            bySelf: z.boolean().optional(),
        }),
        z.object({
            type: z.literal('targetCreatureType'),
            types: z.array(z.string().trim().min(1).max(60)).min(1).max(50),
            who: subject.optional(),
        }),
        z.object({
            type: z.literal('targetRace'),
            races: z.array(z.string().min(1)).max(LIST_LIMITS.refs).min(1),
        }),
        z.object({
            type: z.literal('weaponTrait'),
            traits: z.array(z.string().trim().min(1).max(40)).min(1).max(10),
        }),
        z
            .object({
                type: z.literal('targetSize'),
                who: subject,
                min: z.enum(MONSTER_SIZES).optional(),
                max: z.enum(MONSTER_SIZES).optional(),
            })
            .refine(sizeRangeValid, {
                message: 'abilities.validation.sizeRange',
            }),
        z.object({
            type: z.literal('targetHasTag'),
            who: subject,
            tags: z.array(z.string().trim().min(1).max(40)).min(1).max(5),
        }),
        z.object({
            type: z.literal('saveResult'),
            result: z.enum(['fail', 'success']),
            byAtLeast: z.number().int().min(1).max(20).optional(),
            degree: z
                .union([z.literal(0), z.literal(1), z.literal(2), z.literal(3)])
                .optional(),
        }),
        z.object({
            type: z.literal('onTerrain'),
            who: subject,
            kind: z.enum(TERRAIN_CONDITION_KINDS),
        }),
        z.object({
            type: z.literal('inLight'),
            who: subject,
            level: z.enum(LIGHT_LEVELS),
        }),
        z.object({ type: z.literal('targetDead') }),
        z.object({ type: z.literal('actorIsEnemy') }),
        z.object({ type: z.literal('actorIsGrantSource') }),
        z.object({
            type: z.literal('hasMark'),
            who: subject,
            markId: z.string().min(1),
            bySelf: z.boolean().optional(),
        }),
        z.object({
            type: z.literal('armorWorn'),
            categories: z
                .array(z.enum(WORN_ARMOR_KINDS))
                .max(LIST_LIMITS.parts)
                .min(1),
            shield: z.enum(['with', 'without']).optional(),
        }),
        z.object({
            type: z.literal('attackRollMode'),
            mode: z.enum(['advantage', 'disadvantage', 'normal']),
        }),
        z.object({ type: z.literal('allyAdjacent') }),
        z.object({ type: z.literal('notMoved') }),
        z.object({ type: z.literal('withThisItem') }),
        z.object({ type: z.literal('critical') }),
        z.object({
            type: z.literal('scaleAtLeast'),
            who: subject,
            scale: ScaleIdSchema,
            value: z.number().int().min(-100).max(100),
        }),
        z.object({
            type: z.literal('freeTurn'),
            unspent: z.literal(true).optional(),
        }),
        z.object({ type: z.literal('not'), condition: ConditionSchema }),
        z.object({
            type: z.literal('all'),
            conditions: z.array(ConditionSchema).max(LIST_LIMITS.parts).min(1),
        }),
        z.object({
            type: z.literal('any'),
            conditions: z.array(ConditionSchema).max(LIST_LIMITS.parts).min(1),
        }),
    ])
);
