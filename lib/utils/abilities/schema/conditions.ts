import { z } from 'zod';

import {
    CONDITION_SUBJECTS,
    type ConditionSubject,
    DAMAGE_KINDS,
    type DamageKind,
} from './kinds';

export { CONDITION_SUBJECTS, type ConditionSubject } from './kinds';

export const WORN_ARMOR_KINDS = ['none', 'light', 'medium', 'heavy'] as const;

export type WornArmorKind = (typeof WORN_ARMOR_KINDS)[number];

export type Condition =
    | { type: 'hpBelow'; who: ConditionSubject; percent: number }
    | { type: 'hpAbove'; who: ConditionSubject; percent: number }
    | { type: 'hpAtMost'; who: ConditionSubject; amount: number }
    | { type: 'attackKind'; kind: DamageKind }
    | { type: 'targetHasCondition'; condition: string }
    | { type: 'targetCreatureType'; types: string[] }
    | { type: 'targetRace'; races: string[] }
    | { type: 'weaponTrait'; traits: string[] }
    | { type: 'targetDead' }
    | { type: 'actorIsEnemy' }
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
    | { type: 'not'; condition: Condition }
    | { type: 'all'; conditions: Condition[] }
    | { type: 'any'; conditions: Condition[] };

const subject = z.enum(CONDITION_SUBJECTS);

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
        }),
        z.object({
            type: z.literal('targetCreatureType'),
            types: z.array(z.string().trim().min(1).max(60)).min(1).max(50),
        }),
        z.object({
            type: z.literal('targetRace'),
            races: z.array(z.string().min(1)).min(1),
        }),
        z.object({
            type: z.literal('weaponTrait'),
            traits: z.array(z.string().trim().min(1).max(40)).min(1).max(10),
        }),
        z.object({ type: z.literal('targetDead') }),
        z.object({ type: z.literal('actorIsEnemy') }),
        z.object({
            type: z.literal('hasMark'),
            who: subject,
            markId: z.string().min(1),
            bySelf: z.boolean().optional(),
        }),
        z.object({
            type: z.literal('armorWorn'),
            categories: z.array(z.enum(WORN_ARMOR_KINDS)).min(1),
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
        z.object({ type: z.literal('not'), condition: ConditionSchema }),
        z.object({
            type: z.literal('all'),
            conditions: z.array(ConditionSchema).min(1),
        }),
        z.object({
            type: z.literal('any'),
            conditions: z.array(ConditionSchema).min(1),
        }),
    ])
);
