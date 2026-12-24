import type { SystemMeta } from '@/lib/utils/rules/systems/meta';

export const WFRPDOWNTIME_META = {
    module: 'wfrpdowntime',
    kind: 'addon',
    keys: [],
    requires: ['wfrp', 'wfrpcareers'],
    builtin: true,
    toggle: 'free',
    vocab: { characterLogTypes: [{ id: 'downtime' }] },
    i18n: {
        pages: {
            character: ['wfrpDowntime'],
            dmCharacter: ['wfrpDowntime'],
            dmCharacters: ['wfrpDowntime'],
            dmRules: ['wfrpDowntime'],
        },
    },
    whatsNew: [
        {
            id: '2026-11-20-wfrp-downtime-5e',
            date: '2026-11-20',
            audience: 'all',
        },
        { id: '2026-11-08-wfrp-downtime', date: '2026-11-08', audience: 'all' },
    ],
} as const satisfies SystemMeta;
