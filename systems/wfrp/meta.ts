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
        'advancement',
        'downtime',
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
        damageTypes: [
            {
                id: 'fire',
                label: 'gameTerms.damageTypes.fire',
            },
            {
                id: 'cold',
                label: 'gameTerms.damageTypes.cold',
            },
            {
                id: 'lightning',
                label: 'gameTerms.damageTypes.lightning',
            },
            {
                id: 'acid',
                label: 'gameTerms.damageTypes.acid',
            },
            {
                id: 'poison',
                label: 'gameTerms.damageTypes.poison',
            },
            {
                id: 'necrotic',
                label: 'gameTerms.damageTypes.necrotic',
            },
            {
                id: 'radiant',
                label: 'gameTerms.damageTypes.radiant',
            },
            {
                id: 'thunder',
                label: 'gameTerms.damageTypes.thunder',
            },
            {
                id: 'psychic',
                label: 'gameTerms.damageTypes.psychic',
            },
            {
                id: 'force',
                label: 'gameTerms.damageTypes.force',
            },
            {
                id: 'bludgeoning',
                family: 'physical',
                label: 'gameTerms.damageTypes.bludgeoning',
            },
            {
                id: 'piercing',
                family: 'physical',
                label: 'gameTerms.damageTypes.piercing',
            },
            {
                id: 'slashing',
                family: 'physical',
                label: 'gameTerms.damageTypes.slashing',
            },
            {
                id: 'bleed',
                label: 'gameTerms.damageTypes.bleed',
            },
        ],
    },
    omitsStats: [
        'strength',
        'dexterity',
        'constitution',
        'intelligence',
        'wisdom',
        'charisma',
    ],
    i18n: {
        server: ['wfrpErrors'],
        merge: { wfrpRegistry: 'abilityRegistry' },
        packs: {
            abilityDisplay: ['wfrpRegistry'],
            battle: ['battleWfrp'],
            characterSheet: ['battleWfrp', 'wfrpAdvancement', 'wfrpEquipment'],
            contentLibrary: ['wfrpEquipmentEditor', 'wfrpTraits', 'wfrpTables'],
            rules: ['wfrpTables'],
        },
        pages: {
            dmRules: ['battleWfrp'],
        },
        budgetKb: {
            packs: {
                // raised from 9.96 for the health lines of the log: owner's yes 2026-12-26
                battle: 10.47,
                characterSheet: 11.4,
                contentLibrary: 10.1,
                // raised from 7.8 for the editor words of WFRP: owner's yes 2026-12-26
                abilityDisplay: 8.25,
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
            id: '2026-12-24-wfrp-modules',
            date: '2026-12-24',
            audience: 'dm',
            href: '/help/dm-rule-systems',
        },
        {
            id: '2026-12-09-wfrp-talent-situations',
            date: '2026-12-09',
            audience: 'all',
        },
        {
            id: '2026-11-20-wfrp-fate-fortune',
            date: '2026-11-20',
            audience: 'all',
        },
        {
            id: '2026-11-04-rule-system-wfrp',
            date: '2026-11-04',
            audience: 'dm',
            href: '/help/dm-rule-systems',
        },
    ],
    emptyCharacteristicsHashes: ['b4fa5afbf9ba101ee9ddc0c6cee20709f1e8785a'],
} as const satisfies SystemMeta;
