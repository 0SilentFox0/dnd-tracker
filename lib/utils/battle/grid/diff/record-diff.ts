import { jsonEqual } from '@/lib/utils/common/records/stable-stringify';
import type { RecordDiff } from '@/types/battle/grid';

export function diffRecord<T>(
    before: Record<string, T> | undefined,
    after: Record<string, T> | undefined
): RecordDiff<T> | null {
    const prev = before ?? {};

    const next = after ?? {};

    const set = Object.fromEntries(
        Object.entries(next).filter(
            ([id, value]) => !(id in prev) || !jsonEqual(prev[id], value)
        )
    );

    const removed = Object.keys(prev).filter((id) => !(id in next));

    if (Object.keys(set).length === 0 && removed.length === 0) return null;

    return {
        ...(Object.keys(set).length > 0 && { set }),
        ...(removed.length > 0 && { removed }),
    };
}

export function applyRecordDiff<T>(
    current: Record<string, T> | undefined,
    diff: RecordDiff<T>
): Record<string, T> | undefined {
    const next = { ...current, ...diff.set };

    for (const id of diff.removed ?? []) delete next[id];

    return Object.keys(next).length > 0 ? next : undefined;
}
