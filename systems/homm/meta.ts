import type { SystemMeta } from '@/lib/utils/rules/systems/meta';

export const HOMM_META = {
    module: 'homm',
    kind: 'preset',
    keys: ['homm'],
    tokens: ['homm'],
    preset: {
        base: 'd20',
        modules: [
            'morale',
            'heroscaling',
            'skilltrees',
            'artifactsets',
            'deathsaves',
            'inspiration',
            'lair',
            'offhand',
            'opportunity',
        ],
        percentDamage: true,
        mechanics: ['counterBlow'],
    },
    i18n: {},
    aiSetting: {
        campaign:
            'a D&D campaign set in the world of Heroes of Might and Magic V',
        portrait:
            'Fantasy character portrait in the style of Heroes of Might and Magic V',
    },
} as const satisfies SystemMeta;
