// Core kit for systems: frequently imported server helpers.
export {
    getCachedBackgrounds,
    getCachedClasses,
    getCachedFeats,
    REFERENCE_REVALIDATE_SECONDS,
    referenceCache,
} from '@/lib/cache/reference-data';
export {
    cacheTags,
    invalidateReference,
    ReferenceKind,
} from '@/lib/cache/tags';
export { prisma } from '@/lib/db';
export { isLocale, LOCALES } from '@/lib/i18n/config';
export { getTranslator } from '@/lib/i18n/translator';
export type { AttackBody } from '@/lib/server/battles/mutations/attack/attack-input';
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
export { characteristicsJson } from '@/lib/server/characters/core/characteristics-json';
export { mergeDraftGoals } from '@/lib/server/characters/draft-goals';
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
export { nameTaken } from '@/lib/server/content/name-taken';
export {
    assertCampaignEffects,
    storedEffectOwners,
} from '@/lib/server/content/traits-guard';
export { visibleRows } from '@/lib/server/content/visible-rows';
export { withCampaignContentWrite } from '@/lib/server/content/write';
export { afterContentCommit } from '@/lib/server/content/write-context';
export type {
    SystemContentServer,
    SystemTemplateServer,
} from '@/lib/server/systems/content-types';
export {
    asSystemOperation,
    withCharacterId,
} from '@/lib/server/systems/operation-helpers';
export { collectKeysAndStrings } from '@/lib/server/templates/remap-ids';
export { resolveAvatarForPersistence } from '@/lib/supabase/avatar-storage';
export type { CampaignAccessResult } from '@/lib/utils/api/api-auth';
export { errorResponse } from '@/lib/utils/api/api-response';
export { parseBody } from '@/lib/utils/api/parse-body';
export { readLimitedBody } from '@/lib/utils/api/read-limited-body';
export { loadFeatsById } from '@/lib/utils/battle/participant/load-feats';
export { classEntriesOf } from '@/lib/utils/characters/class-entries';
export { readSheetEffects } from '@/lib/utils/characters/sheet-effects/read';
export { sheetActiveEffects } from '@/lib/utils/characters/sheet-effects/to-active';
