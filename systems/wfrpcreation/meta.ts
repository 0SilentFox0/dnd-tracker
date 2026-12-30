import type { SystemMeta } from '@/lib/utils/rules/systems/meta';

export const WFRPCREATION_META = {
    module: 'wfrpcreation',
    kind: 'addon',
    keys: [],
    requires: ['wfrp', 'wfrpcareers'],
    builtin: true,
    toggle: 'fixed',
    i18n: {
        server: ['wfrpTrappings'],
        packs: { contentLibrary: ['wfrpCreation', 'heroColours'] },
        pages: { draft: ['wfrpCreation'] },
    },
    whatsNew: [
        {
            id: '2026-12-23-wfrp-character-quiz',
            date: '2026-12-23',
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
    ],
} as const satisfies SystemMeta;
