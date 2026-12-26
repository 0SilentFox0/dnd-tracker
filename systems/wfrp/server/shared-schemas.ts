import type { ZodType } from 'zod';

import {
    WfrpApValueSchema,
    WfrpRatingSchema,
} from '@/systems/wfrp/rules/abilities/effects-creature';
import {
    WfrpAdvantageDrainSchema,
    WfrpAilmentSchema,
    WfrpCastModSchema,
    WfrpCleanseSchema,
    WfrpCorruptionSchema,
    WfrpCritSchema,
    WfrpDowntimeModSchema,
    WfrpFortuneSchema,
    WfrpIgnoreConditionModsSchema,
    WfrpNoFortuneSchema,
    WfrpOnCritTakenSchema,
    WfrpRerollSchema,
    WfrpSpellListSchema,
    WfrpTestModSchema,
    WfrpWeaponQualitySchema,
} from '@/systems/wfrp/rules/ability-effects';
import { QualityRefSchema } from '@/systems/wfrp/rules/equipment/stats';
import {
    MutationRowSchema,
    RowSchema,
} from '@/systems/wfrp/rules/tables/schema';

/** Named OpenAPI components of the base; a content kind of a module publishes them with its own */
export const WFRP_SHARED_SCHEMAS: readonly (readonly [ZodType, string])[] = [
    [RowSchema, 'WfrpTableRow'],
    [MutationRowSchema, 'WfrpMutationRow'],
    [WfrpApValueSchema, 'WfrpApValue'],
    [WfrpRatingSchema, 'WfrpRating'],
    [QualityRefSchema, 'WfrpQualityRef'],
    [WfrpCleanseSchema, 'WfrpCleanse'],
    [WfrpCritSchema, 'WfrpCrit'],
    [WfrpCorruptionSchema, 'WfrpCorruption'],
    [WfrpAilmentSchema, 'WfrpAilment'],
    [WfrpOnCritTakenSchema, 'WfrpOnCritTaken'],
    [WfrpNoFortuneSchema, 'WfrpNoFortune'],
    [WfrpIgnoreConditionModsSchema, 'WfrpIgnoreConditionMods'],
    [WfrpAdvantageDrainSchema, 'WfrpAdvantageDrain'],
    [WfrpRerollSchema, 'WfrpReroll'],
    [WfrpFortuneSchema, 'WfrpFortune'],
    [WfrpTestModSchema, 'WfrpTestMod'],
    [WfrpCastModSchema, 'WfrpCastMod'],
    [WfrpWeaponQualitySchema, 'WfrpWeaponQuality'],
    [WfrpSpellListSchema, 'WfrpSpellList'],
    [WfrpDowntimeModSchema, 'WfrpDowntimeMod'],
];
