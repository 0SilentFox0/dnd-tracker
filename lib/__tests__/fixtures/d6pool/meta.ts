import type { SystemMeta } from '@/lib/utils/rules/systems/meta';

export const D6POOL_META = {
    module: 'd6pool',
    kind: 'base',
    keys: ['d6pool'],
    vocabTokens: ['dice pool'],
    distance: { unit: 'yd', perCell: 1 },
    omitsStats: [
        'strength',
        'dexterity',
        'constitution',
        'intelligence',
        'wisdom',
        'charisma',
    ],
    i18n: {
        packs: { battle: ['battleD6pool'] },
        pages: { draft: ['d6poolCreation'] },
    },
} as const satisfies SystemMeta;

/** Body of a `vi.mock` of the meta root: the shipped systems plus this base */
export const withD6poolMeta = <
    T extends typeof import('@/lib/utils/rules/systems/meta'),
>(
    original: T
) => {
    const SYSTEM_META = [...original.SYSTEM_META, D6POOL_META];

    return {
        ...original,
        SYSTEM_META,
        RULE_SYSTEM_KEYS: SYSTEM_META.flatMap((m) => m.keys),
    };
};
