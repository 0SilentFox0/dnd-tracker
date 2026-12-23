import type { SystemServer } from '@/lib/server/systems/types';
import { hitModelHeroStats, hitModelUnitStats } from '@/lib/utils/battle/kit';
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
import {
    CharacteristicsSchema,
    UnitCharacteristicsSchema,
} from '@/systems/wfrp/rules/characteristics/schema';
import { wfrpHitModel } from '@/systems/wfrp/rules/combat/hit-model';
import {
    QualityRefSchema,
    WfrpItemStatsSchema,
} from '@/systems/wfrp/rules/equipment/stats';
import {
    MutationRowSchema,
    RowSchema,
} from '@/systems/wfrp/rules/tables/schema';
import { WFRP_AI } from '@/systems/wfrp/server/ai';
import { WfrpFortuneInputSchema } from '@/systems/wfrp/server/attack-input';
import { WFRP_BATTLE_ROUTES } from '@/systems/wfrp/server/battle-routes';
import { careerToImportRecord } from '@/systems/wfrp/server/careers/import-record';
import { careerTierSchema } from '@/systems/wfrp/server/careers/schema';
import { careersResource } from '@/systems/wfrp/server/content/careers';
import { WFRP_CONTENT_REFS } from '@/systems/wfrp/server/content/refs';
import { wfrpHeroRoles } from '@/systems/wfrp/server/hero-roles';
import { soulLostGuard } from '@/systems/wfrp/server/join-guard';
import { guardWfrpKnownSpells } from '@/systems/wfrp/server/known-spells-guard';
import { WFRP_LEGACY_INPUT } from '@/systems/wfrp/server/legacy-input';
import { WFRP_OPERATIONS } from '@/systems/wfrp/server/operations';
import { wfrpLearnedSpells } from '@/systems/wfrp/server/participant/learned-spells';
import { WFRP_ROUTES } from '@/systems/wfrp/server/routes';
import { recomputeTalentStats } from '@/systems/wfrp/server/talent-stats';
import { WFRP_UTILITY_KINDS, wfrpUtilityCast } from '@/systems/wfrp/server/utility-cast';

export const WFRP_MODULE_SERVER: SystemServer = {
    participant: {
        joinGuards: [soulLostGuard],
        learnedSpells: [wfrpLearnedSpells],
    },
    schemas: {
        characteristics: CharacteristicsSchema,
        unitCharacteristics: UnitCharacteristicsSchema,
        systemStats: WfrpItemStatsSchema,
        attackInput: WfrpFortuneInputSchema,
        castInput: WfrpFortuneInputSchema,
    },
    balance: {
        heroPower: ({ built }) => ({
            levels: {},
            stats: hitModelHeroStats(built, wfrpHitModel),
        }),
        unitStats: (base, built) =>
            hitModelUnitStats(base, built, wfrpHitModel),
    },
    contentKinds: {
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
    },
    contentRefs: WFRP_CONTENT_REFS,
    heroRoles: [wfrpHeroRoles],
    drafts: {
        create: async (request, campaign, access) =>
            (await import('./draft/create-wfrp-draft')).createWfrpDraft(
                request,
                campaign,
                access
            ),
        update: async (request, campaignId, characterId, access) =>
            (await import('./draft/patch-wfrp-draft')).patchWfrpDraft(
                request,
                campaignId,
                characterId,
                access
            ),
    },
    characteristics: { beforeWrite: recomputeTalentStats },
    guardKnownSpells: guardWfrpKnownSpells,
    operations: WFRP_OPERATIONS,
    legacyInput: WFRP_LEGACY_INPUT,
    routes: WFRP_ROUTES,
    battle: WFRP_BATTLE_ROUTES,
    ai: WFRP_AI,
    utilityCastKinds: WFRP_UTILITY_KINDS,
    utilityCast: wfrpUtilityCast,
};
