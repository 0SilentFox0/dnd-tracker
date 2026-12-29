import type { SystemMeta } from '@/lib/utils/rules/systems/meta';

export const WFRPCAREERS_META = {
    module: 'wfrpcareers',
    kind: 'addon',
    keys: [],
    requires: ['wfrp'],
    builtin: true,
    toggle: 'fixed',
    vocab: {
        characterLogTypes: [{ id: 'career_set' }, { id: 'career_advance' }],
    },
    i18n: {
        server: ['ruleBookCareers'],
        packs: {
            characterSheet: ['wfrpAdvancement'],
            contentLibrary: ['wfrpCareers'],
        },
        pages: {
            character: ['wfrpCareers'],
            dmRules: ['wfrpCareers'],
        },
    },
    whatsNew: [
        {
            id: '2026-11-20-wfrp-advancement',
            date: '2026-11-20',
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
    ],
    idKeyedRecords: ['talents'],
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
} as const satisfies SystemMeta;
