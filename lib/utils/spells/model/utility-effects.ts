import { z } from 'zod';

import { StaticEffectSchema } from '@/lib/utils/abilities/schema/effects';

export const SheetEffectSchema = z.object({
    kind: z.literal('sheetEffect'),
    duration: z.object({
        amount: z.number().int().min(1).max(99),
        unit: z.enum(['minute', 'hour', 'day']),
    }),
    modifiers: z.array(StaticEffectSchema).max(6).optional(),
});

export const AskDmSchema = z.object({ kind: z.literal('askDm') });

export type SheetEffectSpellEffect = z.infer<typeof SheetEffectSchema>;

const UTILITY_ONLY_KINDS: readonly string[] = ['sheetEffect', 'askDm'];

export const UTILITY_ONLY_ISSUE = {
    message: 'spellEditor.validation.utilityOnly',
    path: ['executionMode'],
};

export const utilityOnlyKindsAllowed = (d: {
    executionMode?: string | null;
    effects?: readonly { kind: string }[];
}): boolean =>
    d.executionMode === 'utility' ||
    !d.effects?.some((e) => UTILITY_ONLY_KINDS.includes(e.kind));

export const UTILITY_EFFECT_SCHEMAS = [SheetEffectSchema, AskDmSchema] as const;

export const attackNeedsEnemy = (d: {
    resolution: { kind: string };
    targeting: { kind: string };
}) =>
    d.resolution.kind !== 'attack' ||
    d.targeting.kind === 'enemy' ||
    d.targeting.kind === 'area';

export const ATTACK_TARGET_ISSUE = {
    message: 'spellEditor.validation.attackTargets',
    path: ['resolution'],
};
