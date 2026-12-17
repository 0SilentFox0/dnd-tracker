import type { TileDiff } from '@/lib/utils/terrain/mask/tiles';
import type { TerrainScene } from '@/types/terrain';

export type HistoryEntry =
    | { kind: 'mask'; diff: TileDiff }
    | {
          kind: 'scene';
          before: Partial<TerrainScene>;
          after: Partial<TerrainScene>;
      };

function entryBytes(e: HistoryEntry): number {
    if (e.kind === 'mask') {
        return e.diff.reduce((n, t) => n + t.before.length + t.after.length, 0);
    }

    return (JSON.stringify(e.before).length + JSON.stringify(e.after).length) * 2;
}

export function createHistory(budgetBytes = 64 * 2 ** 20) {
    const entries: { e: HistoryEntry; size: number }[] = [];

    let cursor = 0;

    let bytes = 0;

    return {
        push(e: HistoryEntry) {
            for (const dropped of entries.splice(cursor)) {
                bytes -= dropped.size;
            }

            const size = entryBytes(e);

            entries.push({ e, size });
            bytes += size;

            while (entries.length > 0 && bytes > budgetBytes) {
                bytes -= entries.shift()?.size ?? 0;
            }

            cursor = entries.length;
        },
        undo(): HistoryEntry | null {
            return cursor > 0 ? entries[--cursor].e : null;
        },
        redo(): HistoryEntry | null {
            return cursor < entries.length ? entries[cursor++].e : null;
        },
        get canUndo() {
            return cursor > 0;
        },
        get canRedo() {
            return cursor < entries.length;
        },
        get bytes() {
            return bytes;
        },
    };
}
