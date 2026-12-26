import type { TileDiff } from '@/lib/utils/terrain/mask/tiles';
import type { TerrainScene } from '@/types/maps/terrain';

export type HistoryStep =
    | { kind: 'mask'; diff: TileDiff }
    | {
          kind: 'scene';
          before: Partial<TerrainScene>;
          after: Partial<TerrainScene>;
      };

/** What one undo takes back: a step, or everything one stroke did. */
export type HistoryEntry = HistoryStep | { kind: 'stroke'; steps: readonly HistoryStep[] };

export const stepsOf = (e: HistoryEntry): readonly HistoryStep[] => (e.kind === 'stroke' ? e.steps : [e]);

const writesMasks = (e: HistoryEntry) => stepsOf(e).some((step) => step.kind === 'mask');

const POINTER_BYTES = 8;

const jsonBytes = (value: unknown) => (JSON.stringify(value)?.length ?? 0) * 2;

/** Bytes a changed value keeps alive: the parts that `a` and `b` share are in the scene anyway. */
function changeBytes(a: unknown, b: unknown): number {
    if (a === b) return 0;

    if (Array.isArray(a) && Array.isArray(b)) {
        const own = (list: unknown[], other: Set<unknown>) => list.reduce<number>((n, item) => n + (other.has(item) ? 0 : jsonBytes(item)), 0);

        return (a.length + b.length) * POINTER_BYTES + own(a, new Set(b)) + own(b, new Set(a));
    }

    if (a && b && typeof a === 'object' && typeof b === 'object') {
        const [x, y] = [a, b] as Record<string, unknown>[];

        return Object.keys({ ...x, ...y }).reduce((n, key) => n + changeBytes(x[key], y[key]), 0);
    }

    return jsonBytes(a) + jsonBytes(b);
}

const stepBytes = (step: HistoryStep): number =>
    step.kind === 'mask' ? step.diff.reduce((n, t) => n + t.before.length + t.after.length, 0) : changeBytes(step.before, step.after);

const entryBytes = (e: HistoryEntry): number => stepsOf(e).reduce((n, step) => n + stepBytes(step), 0);

export function createHistory(budgetBytes = 64 * 2 ** 20) {
    const entries: { e: HistoryEntry; size: number; id: number }[] = [];

    let lastId = 0;

    // the newest mask step that fell out of the budget: it stays applied
    let evictedMask = 0;

    let cursor = 0;

    let bytes = 0;

    return {
        push(e: HistoryEntry) {
            for (const dropped of entries.splice(cursor)) {
                bytes -= dropped.size;
            }

            const size = entryBytes(e);

            entries.push({ e, size, id: ++lastId });
            bytes += size;

            while (entries.length > 0 && bytes > budgetBytes) {
                const oldest = entries.shift();

                if (!oldest) break;

                bytes -= oldest.size;

                if (writesMasks(oldest.e)) evictedMask = oldest.id;
            }

            cursor = entries.length;
        },
        undo(): HistoryEntry | null {
            return cursor > 0 ? entries[--cursor].e : null;
        },
        redo(): HistoryEntry | null {
            return cursor < entries.length ? entries[cursor++].e : null;
        },
        /** Equal marks mean equal mask pixels, as far as the steps tell. */
        maskMark(): number {
            for (let i = cursor - 1; i >= 0; i--) if (writesMasks(entries[i].e)) return entries[i].id;

            return evictedMask;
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
