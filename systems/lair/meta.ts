import type { SystemMeta } from '@/lib/utils/rules/systems/meta';

export const LAIR_META = {
    module: 'lair',
    kind: 'addon',
    keys: [],
    requires: ['d20'],
    toggle: 'free',
    i18n: {
        log: ['lairLog'],
        legacyKeys: {
            'battleLog.reject.abilityIsLair': 'lairLog.rejectAbility',
            'battleLog.dm.lairIn': 'lairLog.dmIn',
            'battleLog.dm.lairOut': 'lairLog.dmOut',
            'battleLog.legendary.useLair': 'lairLog.use',
            'battleLog.legendary.runLair': 'lairLog.run',
            'battleLog.round.lair': 'lairLog.round',
        },
    },
    vocab: {
        battleDataFields: [{ id: 'lairResistances', hidden: true }],
        abilityLimitFlags: [
            { id: 'lair', clears: ['legendaryCost'], needsActionTrigger: true },
        ],
        logSecrets: [
            {
                id: 'lairLog.run',
                hide: ['counter'],
                whose: { named: 'name' },
            },
        ],
        legendaryKinds: [
            {
                id: 'lair',
                lair: true,
                log: { use: 'lairLog.use', run: 'lairLog.run' },
            },
        ],
    },
} as const satisfies SystemMeta;
