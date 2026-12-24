import {
    asSystemOperation,
    characterIdSchema,
    withCharacterId,
} from '@/lib/server/systems/kit';
import type { SystemOperation, SystemServer } from '@/lib/server/systems/types';
import type { Addon } from '@/lib/utils/rules/systems/compose';
import {
    WfrpAdvantageDrainSchema,
    WfrpAilmentSchema,
    WfrpApValueSchema,
    WfrpCastModSchema,
    WfrpCleanseSchema,
    WfrpCorruptionSchema,
    WfrpCritSchema,
    WfrpDowntimeModSchema,
    WfrpFortuneSchema,
    WfrpIgnoreConditionModsSchema,
    WfrpNoFortuneSchema,
    WfrpOnCritTakenSchema,
    WfrpRatingSchema,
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
import { WFRP_CONTENT_REFS } from '@/systems/wfrp/server/careers/content-refs';
import { careerToImportRecord } from '@/systems/wfrp/server/careers/import-record';
import { careerTierSchema } from '@/systems/wfrp/server/careers/schema';
import { careersResource } from '@/systems/wfrp/server/content/careers';
import { wfrpHeroRoles } from '@/systems/wfrp/server/hero-roles';
import { advanceOperation } from '@/systems/wfrp/server/operations/advance';
import { advanceUndoOperation } from '@/systems/wfrp/server/operations/advance-undo';
import {
    careerAdvanceOperation,
    careerRevertOperation,
    careerSetOperation,
    careerTrappingOperation,
} from '@/systems/wfrp/server/operations/career';
import {
    advanceSchema,
    careerAdvanceSchema,
    careerSetSchema,
    careerTrappingSchema,
} from '@/systems/wfrp/server/progression-schemas';

const operations: Record<string, SystemOperation> = {
    advance: {
        operation: asSystemOperation(advanceOperation),
        input: withCharacterId(advanceSchema),
    },
    'advance.undo': {
        operation: asSystemOperation(advanceUndoOperation),
        input: characterIdSchema,
    },
    'career.set': {
        operation: asSystemOperation(careerSetOperation),
        input: withCharacterId(careerSetSchema),
    },
    'career.advance': {
        operation: asSystemOperation(careerAdvanceOperation),
        input: withCharacterId(careerAdvanceSchema),
    },
    'career.revert': {
        operation: asSystemOperation(careerRevertOperation),
        input: characterIdSchema,
    },
    'career.trapping': {
        operation: asSystemOperation(careerTrappingOperation),
        input: withCharacterId(careerTrappingSchema),
    },
};

const routes: SystemServer['routes'] = {
    character: {
        advance: {
            POST: { operation: 'advance' },
            DELETE: { operation: 'advance.undo' },
        },
        career: { POST: { operation: 'career.set' } },
        'career.advance': { POST: { operation: 'career.advance' } },
        'career.revert': { POST: { operation: 'career.revert' } },
        'career.trapping': { POST: { operation: 'career.trapping' } },
    },
};

const contentKinds: SystemServer['contentKinds'] = {
    careers: {
        resource: careersResource,
        toImportRecord: careerToImportRecord,
        sharedSchemas: [
            [careerTierSchema, 'CareerTier'],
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
        ],
    },
};

export const CAREERS_SERVER: Addon<SystemServer> = {
    id: 'careers',
    build: () => ({
        contentKinds,
        contentRefs: WFRP_CONTENT_REFS,
        heroRoles: [wfrpHeroRoles],
        operations,
        routes,
    }),
};
