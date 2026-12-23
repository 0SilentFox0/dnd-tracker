import type { SystemMeta } from '@/lib/utils/rules/systems/meta';

export const D20_META = {
    module: 'd20',
    kind: 'base',
    previewSandbox: true,
    keys: ['d20'],
    tokens: ['dnd5e'],
    vocabTokens: [
        'subclass',
        'multiclass',
        'spell slot',
        'proficiency',
        'concentration',
        'legendary',
        'exhaustion',
        'challenge rating',
    ],
    distance: { unit: 'ft', perCell: 5 },
    i18n: {
        packs: { battle: ['battleD20'] },
        legacyKeys: {
            'battleD20.attack.thorns': 'battleLog.attack.thorns',
            'battleD20.turn.hotTemp': 'battleLog.turn.hotTemp',
            'battleD20.reject.cannotCast': 'battleLog.reject.cannotCast',
            'battleD20.spellFx.teleport': 'battleLog.spellFx.teleport',
            'battleD20.spellFx.teleportBlocked':
                'battleLog.spellFx.teleportBlocked',
            'battleD20.abilityLog.regenSuppressed':
                'abilityText.log.regenSuppressed',
            'battleD20.abilityLog.hotTemp': 'abilityText.log.hotTemp',
            'battleD20.abilityLog.maxHpBoost': 'abilityText.log.maxHpBoost',
            'battleLog.mastery.': 'battleD20.mastery.',
            'battleLog.rider.': 'battleD20.rider.',
        },
        budgetKb: { packs: { battle: 2.2 } },
    },
    dmSections: ['classes', 'backgrounds'],
    contentKinds: ['classes', 'backgrounds'],
    contentTables: [
        {
            key: 'classes',
            model: 'GameClass',
            delegate: 'gameClass',
            kind: 'classes',
            order: 2,
        },
        {
            key: 'backgrounds',
            model: 'Background',
            delegate: 'background',
            kind: 'backgrounds',
            order: 5,
        },
    ],
    characteristicsColumns: [
        'strength',
        'dexterity',
        'constitution',
        'intelligence',
        'wisdom',
        'charisma',
        'armorClass',
        'initiative',
        'speed',
    ],
} as const satisfies SystemMeta;
