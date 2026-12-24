// Core kit for systems: frequently imported server helpers.
export {
    getCachedBackgrounds,
    getCachedClasses,
    REFERENCE_REVALIDATE_SECONDS,
    referenceCache,
} from '@/lib/cache/reference-data';
export { cacheTags, invalidateReference, ReferenceKind } from '@/lib/cache/tags';
export { prisma } from '@/lib/db';
export { isLocale, LOCALES } from '@/lib/i18n/config';
export { getTranslator } from '@/lib/i18n/translator';
export {
    addedIds,
    assertCampaignRefs,
    type RefKindSpec,
} from '@/lib/server/campaigns/campaign-refs';
export { advanceGameClock } from '@/lib/server/campaigns/game-clock';
export {
    type CharacterGate,
    type CharacterRow,
    requireCharacterAccess,
    requireCharacterRecord,
    requireCharacterRow,
} from '@/lib/server/characters/access';
export { assertNotInActiveBattle } from '@/lib/server/characters/battle-lock';
export { characterIdSchema } from '@/lib/server/characters/character-id-schema';
export { lockCharacters } from '@/lib/server/characters/lock';
export { writeCharacterLog } from '@/lib/server/characters/log';
export {
    campaignGate,
    defineCharacterOperation,
    dmCharacterGate,
    gateOptions,
    memberScope,
    orThrow,
} from '@/lib/server/characters/operation-runner';
export { defineResource } from '@/lib/server/content/define-resource';
export { ContentError, parseInput } from '@/lib/server/content/errors';
export {
    assertCampaignEffects,
    storedEffectOwners,
} from '@/lib/server/content/traits-guard';
export {
    asSystemOperation,
    withCharacterId,
} from '@/lib/server/systems/operation-helpers';
export { errorResponse } from '@/lib/utils/api/api-response';
export { readLimitedBody } from '@/lib/utils/api/read-limited-body';
export { loadFeatsById } from '@/lib/utils/battle/participant/load-feats';
export { readSheetEffects } from '@/lib/utils/characters/sheet-effects/read';
export { sheetActiveEffects } from '@/lib/utils/characters/sheet-effects/to-active';
