import type { SystemMeta } from '@/lib/utils/rules/systems/meta';

export const MORALE_META = {
    module: 'morale',
    kind: 'addon',
    keys: [],
    requires: ['d20'],
    provides: ['extraTurn'],
    switchedBy: 'morale.enabled',
    scaleTakeover: {
        scale: 'courage',
        bound: ['morale', 'cap'],
        names: {
            stat: 'morale',
            change: 'changeMorale',
            variable: 'morale',
            trigger: 'moraleCheck',
            flags: {
                minMorale: 'scaleFloor',
                noNegativeMorale: 'scaleFloor',
                ignoreMorale: 'scaleIgnore',
                moraleChance: 'scaleChance',
            },
            storedPath: ['ext', 'morale', 'value'],
        },
        pendingCheck: {
            result: 'moraleResult',
            extra: 'hasExtraTurn',
            skip: 'shouldSkipTurn',
        },
    },
    characteristicsColumns: [
        { column: 'morale', path: ['ext', 'morale', 'value'] },
    ],
    participantColumns: [
        { column: 'morale', sqlType: 'int', path: ['ext', 'morale', 'value'] },
    ],
    i18n: {
        packs: { battle: ['battleMorale'], characterSheet: ['rulesMorale'] },
        rules: ['rulesMorale'],
        log: ['moraleLog'],
        legacyKeys: {
            'battleLog.morale.': 'moraleLog.check.',
            'battleLog.reject.moraleFirst': 'moraleLog.rejectFirst',
            'battleCommon.actionKinds.morale_skip': 'moraleLog.actionKind',
        },
    },
    vocab: {
        abilityStats: [
            {
                id: 'morale',
                baked: true,
                timed: true,
                capped: true,
                defaultValue: 0,
                needsDuration: true,
                areaOk: true,
                fearBlock: true,
            },
        ],
        combatStats: [
            {
                id: 'morale',
                hidden: true,
                neutral: 0,
                legacyPublic: ['moraleCap'],
            },
        ],
        rollKinds: [{ id: 'morale', after: 'heal' }],
        logFields: [{ id: 'morale', code: 'm', prefix: 'moraleLog.check.' }],
        logSecrets: [
            {
                id: 'moraleLog.check.detail',
                hide: ['morale', 'leadership', 'threshold'],
                whose: { named: 'name' },
            },
            {
                id: 'moraleLog.check.skip',
                hide: ['morale', 'threshold'],
                whose: { named: 'name' },
            },
            {
                id: 'moraleLog.check.noSkip',
                hide: ['morale', 'threshold'],
                whose: { named: 'name' },
            },
        ],
        actionTypes: [{ id: 'morale_skip', logged: true }],
        unitImportFields: [{ id: 'morale', type: 'int' }],
    },
} as const satisfies SystemMeta;
