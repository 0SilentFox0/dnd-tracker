import type { SystemMeta } from '@/lib/utils/rules/systems/meta';

export const RETALIATION_META = {
    module: 'retaliation',
    kind: 'addon',
    keys: [],
    requires: ['d20'],
    after: ['opportunity'],
    provides: ['strikeBack'],
    switchedBy: 'actions.retaliation',
    i18n: {
        log: ['retaliationLog'],
        legacyKeys: {
            'battleLog.offTurn.titles.retaliation': 'retaliationLog.title',
            'battleLog.offTurn.nouns.retaliation': 'retaliationLog.noun',
            'battleCommon.actionKinds.retaliation': 'retaliationLog.actionKind',
            'battle.result.retaliation': 'retaliationLog.result',
        },
    },
} as const satisfies SystemMeta;
