import type { SystemMeta } from '@/lib/utils/rules/systems/meta';

export const OPPORTUNITY_META = {
    module: 'opportunity',
    kind: 'addon',
    keys: [],
    requires: ['d20'],
    toggle: 'free',
    switchedBy: 'actions.opportunityAttacks',
    provides: ['freeStrike'],
    i18n: {},
    vocab: {
        actionTypes: [
            {
                id: 'opportunity',
                counter: true,
                serverLabel: true,
                label: {
                    title: 'battleLog.offTurn.titles.opportunity',
                    noun: 'battleLog.offTurn.nouns.opportunity',
                    result: 'battleLog.offTurn.counterResult',
                },
            },
        ],
    },
} as const satisfies SystemMeta;
