import type { SystemMeta } from '@/lib/utils/rules/systems/meta';

const MOVED_LOG_KEYS = [
    'fearCleansed',
    'psychologyPass',
    'psychologyFail',
    'psychologyPassHidden',
    'psychologyFailHidden',
    'fearProgress',
    'fearOvercome',
    'passionPass',
    'passionFail',
    'passionCalm',
    'passionRage',
    'frenzyFail',
    'frenzyCharge',
    'frenzyStart',
    'frenzyEnd',
    'flagellantFrenzy',
    'animosityVent',
    'passionRelease',
    'intimidateImmune',
    'intimidateWin',
    'intimidateLose',
    'intimidateNoEffect',
] as const;

export const WFRPPSYCHOLOGY_META = {
    module: 'wfrppsychology',
    kind: 'addon',
    keys: [],
    requires: ['wfrp'],
    builtin: true,
    toggle: 'free',
    i18n: {
        log: ['wfrpPsychology'],
        legacyKeys: {
            'battleWfrp.psychology.': 'wfrpPsychology.psychology.',
            'battleWfrp.passion.': 'wfrpPsychology.passion.',
            ...Object.fromEntries(
                MOVED_LOG_KEYS.map((key) => [
                    `battleWfrp.log.${key}`,
                    `wfrpPsychology.log.${key}`,
                ])
            ),
        },
    },
    whatsNew: [
        {
            id: '2026-11-20-wfrp-psychology',
            date: '2026-11-20',
            audience: 'all',
        },
    ],
} as const satisfies SystemMeta;
