import { z } from 'zod';

import { ABILITY_KEYS } from '@/lib/constants/abilities';
import type { RollModifier } from '@/systems/_shared/rules/d20roll/roll-mods';

export type { RollModifier };

export const ROLL_MOD_ROLLS = [
    'attack',
    'save',
    'check',
    'damage',
    'd20',
] as const;

export const ROLL_MOD_MODES = [
    'reroll',
    'keepHigher',
    'floor',
    'missToHit',
    'addDice',
] as const;

const MODE_FIELDS = {
    reroll: ['below'],
    floor: ['min'],
    missToHit: ['maxMiss'],
    addDice: ['dice'],
    keepHigher: [],
} as const;

const OPTIONAL_FIELDS = ['below', 'min', 'maxMiss', 'dice'] as const;

const issue = (ctx: z.RefinementCtx, path: string, message: string) =>
    ctx.addIssue({
        code: 'custom',
        path: [path],
        message: `abilities.validation.${message}`,
    });

export const RollModifierSchema = z
    .strictObject({
        kind: z.literal('rollModifier'),
        roll: z.enum(ROLL_MOD_ROLLS),
        mode: z.enum(ROLL_MOD_MODES),
        below: z.number().int().min(1).max(19).optional(),
        min: z.number().int().min(2).max(20).optional(),
        maxMiss: z.number().int().min(1).max(20).optional(),
        dice: z
            .string()
            .regex(/^\d+d\d+$/)
            .optional(),
        checkAbility: z.enum(ABILITY_KEYS).optional(),
        target: z.enum(['self', 'allAllies', 'allEnemies']).optional(),
        rangeFeet: z.number().int().min(5).max(300).optional(),
    })
    .superRefine((e, ctx) => {
        if (e.mode === 'reroll' && e.roll === 'attack')
            issue(ctx, 'mode', 'rollModRerollAttack');
        else if (
            (e.mode === 'keepHigher' && e.roll !== 'damage') ||
            (e.mode === 'floor' && e.roll !== 'damage' && e.roll !== 'check') ||
            (e.mode === 'missToHit' && e.roll !== 'attack') ||
            (e.mode === 'addDice' && e.roll === 'damage')
        )
            issue(ctx, 'mode', 'rollModRollMode');

        if (e.checkAbility && e.roll !== 'check')
            issue(ctx, 'checkAbility', 'rollModFields');

        const allowed: readonly string[] = MODE_FIELDS[e.mode];

        for (const f of OPTIONAL_FIELDS) {
            const present = e[f] !== undefined;

            if (allowed.includes(f) ? !present : present)
                issue(ctx, f, 'rollModFields');
        }
    }) satisfies z.ZodType<RollModifier>;

export const D20GrappleSchema = z.strictObject({
    kind: z.literal('d20Grapple'),
    target: z.enum(['self', 'eventTarget']).optional(),
});

export const D20_EFFECT_SCHEMAS = [RollModifierSchema, D20GrappleSchema] as const;
