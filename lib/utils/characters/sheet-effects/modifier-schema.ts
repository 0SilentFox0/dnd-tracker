import { z } from 'zod';

import {
    isSystemEffectKind,
    SYSTEM_EFFECT_ROWS,
} from '@/lib/utils/abilities/registry/effects/system-rows';
import {
    EffectSchema,
    type StaticEffect,
} from '@/lib/utils/abilities/schema/effects';
import type { SystemEffect } from '@/lib/utils/abilities/schema/system-effects';

export type SheetModifier = StaticEffect | SystemEffect;

const isStaticModifier = (e: { kind: string }): boolean =>
    e.kind === 'modifyStat' ||
    e.kind === 'damageBonus' ||
    e.kind === 'flag' ||
    (isSystemEffectKind(e.kind) &&
        !!SYSTEM_EFFECT_ROWS.find((r) => r.kind === e.kind)?.row.static);

export const SHEET_MODIFIER_ISSUE = {
    message: 'spellEditor.validation.sheetModifierStatic',
};

// reuses EffectSchema so the OpenAPI document keeps a $ref instead of inlining every system effect
const AnyModifierSchema = EffectSchema as unknown as z.ZodType<SheetModifier>;

export const SheetModifierSchema = AnyModifierSchema.refine(
    isStaticModifier,
    SHEET_MODIFIER_ISSUE
);
