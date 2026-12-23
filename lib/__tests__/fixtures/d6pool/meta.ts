import type { SystemMeta } from '@/lib/utils/rules/systems/meta';

export const D6POOL_META = {
    module: 'd6pool',
    kind: 'base',
    keys: ['d6pool'],
    vocabTokens: ['dice pool'],
    distance: { unit: 'yd', perCell: 1 },
    i18n: {
        packs: { battle: ['battleD6pool'] },
        pages: { draft: ['d6poolCreation'] },
    },
} as const satisfies SystemMeta;
