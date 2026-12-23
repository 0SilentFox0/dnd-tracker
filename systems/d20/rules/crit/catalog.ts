import {
    CRITICAL_FAIL_EFFECTS,
    CRITICAL_SUCCESS_EFFECTS,
} from './attack-table';
import { SAVE_FAIL_EFFECTS, SAVE_SUCCESS_EFFECTS } from './save-table';

import type { Ruleset } from '@/lib/utils/battle/kit';
import type {
    CritCatalog,
    CriticalEffect,
    CritKind,
    CritSource,
} from '@/types/battle-crits';

const TABLES: Record<
    CritSource,
    Record<CritKind, readonly CriticalEffect[]>
> = {
    attack: { success: CRITICAL_SUCCESS_EFFECTS, fail: CRITICAL_FAIL_EFFECTS },
    save: { success: SAVE_SUCCESS_EFFECTS, fail: SAVE_FAIL_EFFECTS },
};

export const critEffectsFor = (
    source: CritSource,
    kind: CritKind
): readonly CriticalEffect[] => TABLES[source][kind];

/** The campaign switches off effects of attacks only; saves always keep the whole table */
export const d20CritCatalog = (
    rules: Pick<Ruleset, 'criticals'>
): CritCatalog => ({
    effects: (source, kind) => {
        const table = critEffectsFor(source, kind);

        if (source !== 'attack') return table;

        const { disabledSuccess, disabledFail } = rules.criticals;

        const off = kind === 'success' ? disabledSuccess : disabledFail;

        return off.length
            ? table.filter((e) => !off.includes(String(e.id)))
            : table;
    },
});
