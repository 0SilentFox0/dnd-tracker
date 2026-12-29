import type { ModuleVocabId } from '@/lib/utils/rules/systems/vocab';

export const CharacterLogKind = {
    CHECK: 'check',
    SAVE: 'save',
    TEST: 'test',
    SESSION: 'session',
    SHORT_REST: 'short_rest',
    LONG_REST: 'long_rest',
    REST_CLOSED: 'rest_closed',
    HIT_DIE: 'hit_die',
    ARCANE_RECOVERY: 'arcane_recovery',
    XP: 'xp',
    ADVANCE: 'advance',
    RESOURCES_EDIT: 'resources_edit',
    CHOICES_EDIT: 'choices_edit',
    BATTLE_RESULT: 'battle_result',
    SPELL_CAST: 'spell_cast',
    DM_REQUEST: 'dm_request',
    MAGIC_CONVERT: 'magic_convert',
} as const;

export type CharacterLogKindValue =
    | (typeof CharacterLogKind)[keyof typeof CharacterLogKind]
    | ModuleVocabId<'characterLogTypes'>;

export const CHARACTER_LOG_PAGE_SIZE = 30;
