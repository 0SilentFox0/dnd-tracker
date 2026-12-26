import { jsonEqual } from '@/lib/utils/battle/store/stable-json';
import { isRecord } from '@/lib/utils/common/records/is-record';
import { legacyShapes } from '@/scripts/db/lib/battle-state/legacy-shapes';
import type { BattleParticipant } from '@/types/battle';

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

/**
 * Rows whose `state` lacks the cap their snapshot still carries in a pre-ext section.
 * Only `state` changes: the snapshot, and with it `snapshotHash`, never enters the update.
 */
export function planCapExt(rows: readonly CapRow[]): {
    changes: CapChange[];
    unchanged: number;
} {
    const upgrades = legacyShapes().flatMap((s) =>
        s.upgrade ? [s.upgrade] : []
    );

    const changes: CapChange[] = [];

    for (const row of rows) {
        if (!upgrades.length || !isRecord(row.state)) continue;

        const battleData =
            row.state as unknown as BattleParticipant['battleData'];

        const next = upgrades.reduce(
            (data, upgrade) => upgrade(data, row.snapshot),
            battleData
        );

        if (jsonEqual(next, battleData)) continue;

        changes.push({
            id: row.id,
            before: row.raw ?? JSON.stringify(row.state),
            state: next as unknown as Record<string, unknown>,
        });
    }

    return { changes, unchanged: rows.length - changes.length };
}
