import { z } from 'zod';

import { FormulaSchema } from '@/lib/utils/abilities/schema/common';
import { DICE_RE } from '@/lib/utils/abilities/schema/kinds';
import { SheetModifierSchema } from '@/lib/utils/characters/sheet-effects/modifier-schema';

export const SheetDurationSchema = z.object({
    amount: z.union([z.number().int().min(1).max(99), FormulaSchema]),
    unit: z.enum(['round', 'minute', 'hour', 'day']),
});

export const SheetEffectSchema = z.object({
    kind: z.literal('sheetEffect'),
    duration: SheetDurationSchema,
    modifiers: z.array(SheetModifierSchema).max(6).optional(),
    restBenefit: z.literal('short').optional(),
    heal: z.string().regex(DICE_RE).optional(),
    upcastHeal: z.string().regex(DICE_RE).optional(),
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

export const MAP_ANCHOR_ISSUE = {
    message: 'spellEditor.validation.mapAnchor',
    path: ['effects'],
};

export const mapEffectAnchorFits = (d: {
    targeting: { kind: string };
    effects?: readonly { kind: string; at?: string }[];
}): boolean =>
    (d.effects ?? []).every((e) => {
        if (
            e.kind !== 'revealFog' &&
            e.kind !== 'remoteSensor' &&
            e.kind !== 'showTokens' &&
            e.kind !== 'disperseZones'
        )
            return true;

        if (e.at === 'target')
            return d.targeting.kind === 'ally' || d.targeting.kind === 'enemy';

        return e.at !== 'aim' || d.targeting.kind === 'template';
    });
