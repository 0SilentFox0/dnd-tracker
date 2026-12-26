import {
    isSystemEffectKind,
    SYSTEM_EFFECT_ROWS,
} from '@/lib/utils/abilities/registry/effects/system-rows';
import {
    type Effect,
    EffectSchema,
    type StaticEffect,
} from '@/lib/utils/abilities/schema/effects/effects';

// system kinds exist at runtime only, so the static type stays the base union (see AnyEffect)
export type SheetModifier = StaticEffect;

const isStaticModifier = (e: Effect): e is SheetModifier =>
    e.kind === 'modifyStat' ||
    e.kind === 'damageBonus' ||
    e.kind === 'flag' ||
    (isSystemEffectKind(e.kind) &&
        !!SYSTEM_EFFECT_ROWS.find((r) => r.kind === e.kind)?.row.static);

const SHEET_MODIFIER_ISSUE = {
    message: 'validation.invalid',
};

// reuses EffectSchema so the OpenAPI document keeps a $ref instead of inlining every system effect
export const SheetModifierSchema = EffectSchema.refine(
    isStaticModifier,
    SHEET_MODIFIER_ISSUE
);
