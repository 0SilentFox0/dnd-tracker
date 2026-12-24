import type { SystemMeta } from '@/lib/utils/rules/systems/meta';

export const WFRPPSYCHOLOGY_META = {
    module: 'wfrppsychology',
    kind: 'addon',
    keys: [],
    requires: ['wfrp'],
    builtin: true,
    toggle: 'free',
    i18n: {},
    whatsNew: [
        {
            id: '2026-11-20-wfrp-psychology',
            date: '2026-11-20',
            audience: 'all',
        },
    ],
} as const satisfies SystemMeta;
