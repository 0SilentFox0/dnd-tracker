import type { SystemMeta } from '@/lib/utils/rules/systems/meta';

export const WFRPCORRUPTION_META = {
    module: 'wfrpcorruption',
    kind: 'addon',
    keys: [],
    requires: ['wfrp'],
    claims: ['StatsTab', 'HeroStats'],
    builtin: true,
    toggle: 'free',
    vocab: { characterLogTypes: [{ id: 'corruption' }] },
    i18n: {
        pages: {
            character: ['wfrpCorruption'],
            dashboard: ['wfrpCorruption'],
            dmCharacter: ['wfrpCorruption'],
            dmRules: ['wfrpCorruption'],
        },
    },
    whatsNew: [
        {
            id: '2026-11-09-wfrp-corruption',
            date: '2026-11-09',
            audience: 'all',
        },
    ],
} as const satisfies SystemMeta;
