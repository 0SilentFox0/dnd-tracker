import type { SystemMeta } from '@/lib/utils/rules/systems/meta';

export const DND5E_META = {
    module: 'dnd5e',
    kind: 'preset',
    keys: ['dnd5e'],
    fallback: true,
    tokens: ['dnd5e'],
    preset: {
        base: 'd20',
        modules: [
            'deathsaves',
            'inspiration',
            'lair',
            'offhand',
            'opportunity',
        ],
    },
    i18n: {},
    aiSetting: {
        campaign: 'a D&D 5e campaign in a classic heroic fantasy world',
        portrait: 'Heroic fantasy character portrait',
    },
    whatsNew: [
        { id: '2026-12-24-cover-spells-5e', date: '2026-12-24', audience: 'all' },
        {
            id: '2026-12-09-character-creation-5e',
            date: '2026-12-09',
            audience: 'all',
        },
        { id: '2026-11-14-d20-modules', date: '2026-11-14', audience: 'dm' },
    ],
} as const satisfies SystemMeta;
