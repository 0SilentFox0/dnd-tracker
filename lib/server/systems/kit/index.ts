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
export { getTranslator } from '@/lib/i18n/translate/translator';
export type { AttackBody } from '@/lib/server/battles/mutations/attack/attack-input';
export {
    addedIds,
    assertCampaignRefs,
    type RefKindSpec,
} from '@/lib/server/campaigns/campaign-refs';
export { advanceGameClock } from '@/lib/server/campaigns/game-clock';
export { lockCampaignRow } from '@/lib/server/campaigns/lock';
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
export { assertSamePayment } from '@/lib/server/characters/payment-guard';
export { assertCampaignLimits } from '@/lib/server/content/campaign-limits';
export { defineResource } from '@/lib/server/content/define-resource';
export { ContentError, parseInput } from '@/lib/server/content/errors';
export { nameTaken } from '@/lib/server/content/name-taken';
export { nestedLimitValues } from '@/lib/server/content/system-limits';
export {
    assertCampaignEffects,
    storedEffectOwners,
} from '@/lib/server/content/traits-guard';
export { visibleRows } from '@/lib/server/content/visible-rows';
export { withCampaignContentWrite } from '@/lib/server/content/write';
export { afterContentCommit } from '@/lib/server/content/write-context';
export { notifyCharacterOwners } from '@/lib/server/notifications/notify';
export type {
    SystemContentServer,
    SystemTemplateServer,
} from '@/lib/server/systems/content-types';
export {
    asSystemOperation,
    withCharacterId,
} from '@/lib/server/systems/operation-helpers';
export { PUBLIC_USER_SELECT } from '@/lib/server/users/db-user';
export { resolveAvatarForPersistence } from '@/lib/supabase/storage/avatar-storage';
export type { Actor } from '@/lib/utils/api/access/actor';
export { NEED } from '@/lib/utils/api/access/need';
export type { CampaignAccessResult } from '@/lib/utils/api/api-auth';
export { parseBody } from '@/lib/utils/api/request/parse-body';
export { readLimitedBody } from '@/lib/utils/api/request/read-limited-body';
export { errorResponse } from '@/lib/utils/api/response/api-response';
export { PRIVATE_NO_STORE_HEADERS } from '@/lib/utils/api/response/cache-headers';
export { localeOrRequest } from '@/lib/utils/api/response/translate-error';
export { loadFeatsById } from '@/lib/utils/battle/participant/sources/load-feats';
export { readSheetEffects } from '@/lib/utils/characters/sheet-effects/read';
export { sheetActiveEffects } from '@/lib/utils/characters/sheet-effects/to-active';
export { collectKeysAndStrings } from '@/lib/utils/content/remap-ids';
export { classesEnabled } from '@/lib/utils/rules/classes-enabled';
export { rerollTokenOn } from '@/lib/utils/rules/reroll-token-on';
