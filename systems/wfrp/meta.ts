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
    ],
    distance: { unit: 'yd', perCell: 2 },
    vocab: {
        characterLogTypes: [
            { id: 'career_set' },
            { id: 'career_advance' },
            { id: 'downtime' },
            { id: 'corruption' },
        ],
    },
    i18n: {
        server: ['wfrpErrors'],
        packs: {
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
            character: ['wfrpDowntime', 'wfrpCorruption', 'wfrpCareers'],
            draft: ['wfrpCreation', 'wfrpStory'],
            dmCharacter: ['wfrpDowntime', 'wfrpCorruption'],
            dmCharacters: ['wfrpDowntime'],
            dmRules: [
                'battleWfrp',
                'wfrpDowntime',
                'wfrpCorruption',
                'wfrpCareers',
                'wfrpMagic',
            ],
        },
        budgetKb: {
            packs: {
                battle: 8.6,
                characterSheet: 9.7,
                contentLibrary: 9.1,
            },
            pages: { character: 4, dmCharacter: 4, dmCharacters: 2 },
        },
    },
    whatsNew: [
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
            id: '2026-11-20-wfrp-downtime-5e',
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
        { id: '2026-11-08-wfrp-downtime', date: '2026-11-08', audience: 'all' },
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
