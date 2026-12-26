import { jsonEqual } from '@/lib/utils/battle/store/stable-json';
import { isRecord } from '@/lib/utils/common/records/is-record';
import {
    FALLBACK_SYSTEM_KEY,
    PRESETS,
} from '@/lib/utils/rules/systems/catalog';
import { STORED_COLUMN } from '@/lib/utils/rules/systems/columns/stored-columns';

export interface CapRow {
    id: string;
    state: unknown;
    snapshot: unknown;
    /** The stored state text, for the compare-and-set of the write */
    raw?: string;
}

export interface CapChange {
    id: string;
    before: string;
    state: Record<string, unknown>;
}

const BASE = PRESETS[FALLBACK_SYSTEM_KEY].base;

const numberAt = (section: unknown): number | undefined =>
    isRecord(section) && typeof section.moraleCap === 'number'
        ? section.moraleCap
        : undefined;

/** The state with the cap in the retired module's `ext` entry; the same object when there is nothing to copy */
function withCap(
    state: Record<string, unknown>,
    snapshot: unknown
): Record<string, unknown> {
    const slot = state.system;

    if (slot !== undefined && !(isRecord(slot) && slot.key === BASE))
        return state;

    const cap = isRecord(snapshot)
        ? (numberAt(snapshot.combatStats) ?? numberAt(snapshot.abilities))
        : undefined;

    const data = isRecord(slot) && isRecord(slot.data) ? slot.data : {};

    const ext = isRecord(data.ext) ? data.ext : {};

    // the retired module shares its name with the legacy column
    const entry = ext[STORED_COLUMN.morale];

    const own = isRecord(entry) ? entry : {};

    return cap === undefined || own.cap !== undefined
        ? state
        : {
              ...state,
              system: {
                  key: BASE,
                  data: {
                      ...data,
                      ext: { ...ext, [STORED_COLUMN.morale]: { ...own, cap } },
                  },
              },
          };
}

/**
 * Rows whose `state` lacks the cap their snapshot still carries in a pre-ext section.
 * Only `state` changes: the snapshot, and with it `snapshotHash`, never enters the update.
 */
export function planCapExt(rows: readonly CapRow[]): {
    changes: CapChange[];
    unchanged: number;
} {
    const changes: CapChange[] = [];

    for (const row of rows) {
        if (!isRecord(row.state)) continue;

        const next = withCap(row.state, row.snapshot);

        if (jsonEqual(next, row.state)) continue;

        changes.push({
            id: row.id,
            before: row.raw ?? JSON.stringify(row.state),
            state: next,
        });
    }

    return { changes, unchanged: rows.length - changes.length };
}
