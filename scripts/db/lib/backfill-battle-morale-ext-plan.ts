import { isRecord } from '@/lib/utils/common/is-record';
import { slotWithColumns } from '@/lib/utils/rules/systems/participant-columns';
import type { SystemSlot } from '@/lib/utils/rules/systems/slot';
import { readSlot } from '@/scripts/db/lib/battle-state-shapes';

export interface BattleMoraleRow {
    id: string;
    morale: number;
    /** `state::text`, for the compare-and-set of the write and the byte-exact revert */
    stateText: string;
}

export interface BattleMoraleChange {
    id: string;
    morale: number;
    before: string;
    after: string;
}

/** Rows whose slot does not say what the `morale` column says; settled by the rule every load of a battle applies, so nothing a player sees changes */
export function planBattleMorale(rows: readonly BattleMoraleRow[]): {
    changes: BattleMoraleChange[];
    unchanged: number;
} {
    const changes = rows.flatMap(({ id, morale, stateText }) => {
        const state: unknown = JSON.parse(stateText);

        if (!isRecord(state)) return [];

        const slot: SystemSlot | undefined = readSlot(state);

        const system = slotWithColumns(slot, { morale });

        return system === slot
            ? []
            : [
                  {
                      id,
                      morale,
                      before: stateText,
                      after: JSON.stringify({ ...state, system }),
                  },
              ];
    });

    return { changes, unchanged: rows.length - changes.length };
}
