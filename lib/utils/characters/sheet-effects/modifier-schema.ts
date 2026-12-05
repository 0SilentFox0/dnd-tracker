import {
    isSystemEffectKind,
    SYSTEM_EFFECT_ROWS,
} from '@/lib/utils/abilities/registry/effects/system-rows';
import {
    type AnyEffect,
    EffectSchema,
    type StaticEffect,
} from '@/lib/utils/abilities/schema/effects';
import type { SystemEffect } from '@/lib/utils/abilities/schema/system-effects';

export type SheetModifier = StaticEffect | SystemEffect;

const isStaticModifier = (e: AnyEffect): e is SheetModifier =>
    e.kind === 'modifyStat' ||
    e.kind === 'damageBonus' ||
    e.kind === 'flag' ||
    (isSystemEffectKind(e.kind) &&
        !!SYSTEM_EFFECT_ROWS.find((r) => r.kind === e.kind)?.row.static);

export const SHEET_MODIFIER_ISSUE = {
    message: 'validation.invalid',
};

// reuses EffectSchema so the OpenAPI document keeps a $ref instead of inlining every system effect
export const SheetModifierSchema = EffectSchema.refine(
    isStaticModifier,
    SHEET_MODIFIER_ISSUE
);
