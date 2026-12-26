import { isRecord } from '@/lib/utils/common/records/is-record';
import {
    type ModuleColumns,
    slotWithColumns,
} from '@/lib/utils/rules/systems/columns/participant-columns';
import type { SystemSlot } from '@/lib/utils/rules/systems/slot';
import { readSlot } from '@/scripts/db/lib/battle-state/shapes';

export interface ColumnsRow {
    id: string;
    columns: ModuleColumns;
    /** `state::text`, for the compare-and-set of the write and the byte-exact revert */
    stateText: string;
}

export interface ColumnsChange {
    id: string;
    columns: ModuleColumns;
    before: string;
    after: string;
}

/** Rows whose slot does not say what the module columns say; settled by the rule every load of a battle applies, so nothing a player sees changes */
export function planParticipantColumns(rows: readonly ColumnsRow[]): {
    changes: ColumnsChange[];
    unchanged: number;
} {
    const changes = rows.flatMap(({ id, columns, stateText }) => {
        const state: unknown = JSON.parse(stateText);

        if (!isRecord(state)) return [];

        const slot: SystemSlot | undefined = readSlot(state);

        const system = slotWithColumns(slot, columns);

        return system === slot
            ? []
            : [
                  {
                      id,
                      columns,
                      before: stateText,
                      after: JSON.stringify({ ...state, system }),
                  },
              ];
    });

    return { changes, unchanged: rows.length - changes.length };
}
