import type { SystemMeta } from '@/lib/utils/rules/systems/meta';

export const WFRP_META = {
    module: 'wfrp',
    kind: 'base',
    keys: ['wfrp'],
    tokens: ['wfrp'],
    vocabTokens: [
        'fortune',
        'fate',
        'corruption',
        'career',
        'momentum',
        'miscast',
        'channelled',
        'channelling',
        'overcast',
        'percentile',
        'talent',
        'psychology',
        'wound',
    ],
    distance: { unit: 'yd', perCell: 2 },
    vocab: {
        abilityStats: [
            { id: 'wfrpWs', timed: true, dynamic: true, numericOnly: true },
            { id: 'wfrpBs', timed: true, dynamic: true, numericOnly: true },
            { id: 'wfrpS', timed: true, dynamic: true, numericOnly: true },
            { id: 'wfrpT', timed: true, dynamic: true, numericOnly: true },
            { id: 'wfrpI', timed: true, dynamic: true, numericOnly: true },
            { id: 'wfrpAg', timed: true, dynamic: true, numericOnly: true },
            { id: 'wfrpDex', timed: true, dynamic: true, numericOnly: true },
            { id: 'wfrpInt', timed: true, dynamic: true, numericOnly: true },
            { id: 'wfrpWp', timed: true, dynamic: true, numericOnly: true },
            { id: 'wfrpFel', timed: true, dynamic: true, numericOnly: true },
        ],
        characterLogTypes: [
            { id: 'career_set' },
            { id: 'career_advance' },
            { id: 'corruption' },
        ],
    },
    i18n: {
        server: ['wfrpErrors', 'wfrpTrappings'],
        merge: { wfrpRegistry: 'abilityRegistry' },
        packs: {
            abilityDisplay: ['wfrpRegistry'],
            battle: ['battleWfrp', 'wfrpMagic'],
            characterSheet: [
                'battleWfrp',
                'wfrpMagic',
                'wfrpAdvancement',
                'wfrpEquipment',
            ],
            contentLibrary: [
                'wfrpMagic',
                'wfrpCareers',
                'wfrpCreation',
                'wfrpEquipmentEditor',
                'wfrpTraits',
                'wfrpTables',
            ],
            rules: ['wfrpTables'],
        },
        pages: {
            character: ['wfrpCorruption', 'wfrpCareers'],
            dashboard: ['wfrpCorruption'],
            draft: ['wfrpCreation', 'wfrpStory'],
            dmCharacter: ['wfrpCorruption'],
            dmSpells: ['wfrpMagicEditor'],
            dmRules: [
                'battleWfrp',
                'wfrpCorruption',
                'wfrpCareers',
                'wfrpMagic',
            ],
        },
        budgetKb: {
            packs: {
                battle: 9.9,
                characterSheet: 11.4,
                contentLibrary: 10.1,
                abilityDisplay: 7.8,
            },
            pages: { character: 4.3, dmCharacter: 4, dmCharacters: 2 },
        },
    },
    aiSetting: {
        campaign:
            'a grim dark fantasy tabletop campaign, set in a muddy late-medieval world of plague, superstition, hidden cults and ordinary people in over their heads',
        portrait:
            'Grim dark fantasy character portrait, late-medieval clothes, worn gear, weathered face, muted earthy colours',
    },
    whatsNew: [
        {
            id: '2026-12-23-wfrp-character-quiz',
            date: '2026-12-23',
            audience: 'all',
        },
        {
            id: '2026-12-09-wfrp-spell-picks',
            date: '2026-12-09',
            audience: 'all',
        },
        {
            id: '2026-12-09-wfrp-talent-situations',
            date: '2026-12-09',
            audience: 'all',
        },
        {
            id: '2026-11-27-wfrp-backstory-quiz',
            date: '2026-11-27',
            audience: 'all',
        },
        {
            id: '2026-11-20-wfrp-creation',
            date: '2026-11-20',
            audience: 'all',
        },
        {
            id: '2026-11-20-wfrp-advancement',
            date: '2026-11-20',
            audience: 'all',
        },
        {
            id: '2026-11-20-wfrp-psychology',
            date: '2026-11-20',
            audience: 'all',
        },
        {
            id: '2026-11-20-wfrp-fate-fortune',
            date: '2026-11-20',
            audience: 'all',
        },
        {
            id: '2026-11-09-wfrp-corruption',
            date: '2026-11-09',
            audience: 'all',
        },
        {
            id: '2026-11-06-wfrp-careers',
            date: '2026-11-06',
            audience: 'dm',
            href: '/help/dm-rule-systems',
        },
        {
            id: '2026-11-05-wfrp-advancement',
            date: '2026-11-05',
            audience: 'all',
        },
        {
            id: '2026-11-05-wfrp-magic',
            date: '2026-11-05',
            audience: 'dm',
            href: '/help/dm-rule-systems',
        },
        {
            id: '2026-11-04-rule-system-wfrp',
            date: '2026-11-04',
            audience: 'dm',
            href: '/help/dm-rule-systems',
        },
    ],
    dmSections: ['careers'],
    contentKinds: ['careers'],
    contentTables: [
        {
            key: 'careers',
            model: 'Career',
            delegate: 'career',
            kind: 'careers',
            order: 4,
        },
    ],
    emptyCharacteristicsHashes: ['b4fa5afbf9ba101ee9ddc0c6cee20709f1e8785a'],
} as const satisfies SystemMeta;
