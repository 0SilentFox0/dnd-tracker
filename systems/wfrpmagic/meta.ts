import type { SystemMeta } from '@/lib/utils/rules/systems/meta';

export const WFRPMAGIC_META = {
    module: 'wfrpmagic',
    kind: 'addon',
    keys: [],
    requires: ['wfrp', 'wfrpcareers'],
    after: ['wfrppsychology'],
    claims: ['magic', 'spells', 'ActionResult', 'battle.ConditionsDialog'],
    builtin: true,
    toggle: 'fixed',
    i18n: {
        log: ['wfrpMagic'],
        packs: {
            battle: ['wfrpMagic'],
            characterSheet: ['wfrpMagic'],
            contentLibrary: ['wfrpMagic'],
        },
        pages: {
            dmSpells: ['wfrpMagicEditor'],
            dmRules: ['wfrpMagic'],
        },
    },
    whatsNew: [
        {
            id: '2026-12-09-wfrp-spell-picks',
            date: '2026-12-09',
            audience: 'all',
        },
        {
            id: '2026-11-05-wfrp-magic',
            date: '2026-11-05',
            audience: 'dm',
            href: '/help/dm-rule-systems',
        },
    ],
    vocab: {
        logSecrets: (
            [
                ['channelSuccess', 'banked'],
                ['channelCritical', 'banked'],
                ['channelLost', 'left'],
                ['channelKept', 'left'],
            ] as const
        ).map(([line, pool]) => ({
            id: `wfrpMagic.log.${line}`,
            hide: [pool],
            whose: { named: 'name' },
        })),
    },
} as const satisfies SystemMeta;
