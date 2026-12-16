import { FEEDBACK_API_ERRORS } from './api-errors-feedback';
import { MUSIC_API_ERRORS } from './api-errors-music';

export const OOC_API_ERRORS = {
    ...FEEDBACK_API_ERRORS,
    ...MUSIC_API_ERRORS,
    OOC_RESOURCES_DISABLED: 'errors.oocResourcesDisabled',
    OOC_CAST_NOT_UTILITY: 'errors.oocCastNotUtility',
    OOC_CAST_UNKNOWN_SPELL: 'errors.oocCastUnknownSpell',
    OOC_CAST_NO_SLOT: 'errors.oocCastNoSlot',
    OOC_CAST_NOT_RITUAL: 'errors.oocCastNotRitual',
    OOC_CAST_BAD_TARGETS: 'errors.oocCastBadTargets',
    OOC_CAST_ALREADY_AFFECTED: 'errors.oocCastAlreadyAffected',
    OOC_CAST_BAD_DESTINATION: 'errors.oocCastBadDestination',
    OOC_CAST_TRAVEL_REQUIRED: 'errors.oocCastTravelRequired',
    RESOURCE_POOL_UNKNOWN: 'errors.resourcePoolUnknown',
    WORLD_LOCATION_CONFLICT: 'errors.worldLocationConflict',
    UNIT_PROFILE_CONFLICT: 'errors.unitProfileConflict',
    SPELL_PROFILE_CONFLICT: 'errors.spellProfileConflict',
    WORLD_LINK_FOREIGN: 'errors.worldLinkForeign',
    GRANT_NO_SLOT: 'errors.grantNoSlot',
    GRANT_MOVE_SPENT: 'errors.grantMoveSpent',
    GRANT_MOVE_SHORT: 'errors.grantMoveShort',
    BATTLE_VERBAL_CAST_BLOCKED: 'errors.battleVerbalCastBlocked',
} as const;
