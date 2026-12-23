import { useState } from 'react';

import type { TerrainDraft } from './useTerrainDraft';

import { createHistory, type HistoryEntry } from '@/lib/utils/terrain/history';
import { type DirtyRect, unionRects } from '@/lib/utils/terrain/mask/brush';
import { applyDiff, TILE } from '@/lib/utils/terrain/mask/tiles';

/** Undo steps of the draft, scene and masks in one line. */
export function useTerrainHistory(
    draft: TerrainDraft,
    onMasksChanged?: (dirty: DirtyRect | null, masks: readonly number[]) => void
) {
    const [history] = useState(() => createHistory());

    const replay = (dir: 'undo' | 'redo') => {
        const entry = dir === 'undo' ? history.undo() : history.redo();

        if (!entry) return;

        if (entry.kind === 'mask') {
            applyDiff(draft.maskSet, entry.diff, dir);

            let rect: DirtyRect | null = null;

            for (const { mask, tx, ty } of entry.diff) {
                draft.touchMask(mask);
                rect = unionRects(rect, {
                    x0: tx * TILE,
                    y0: ty * TILE,
                    x1: (tx + 1) * TILE,
                    y1: (ty + 1) * TILE,
                });
            }

            onMasksChanged?.(rect, [...new Set(entry.diff.map((t) => t.mask))]);
        } else {
            draft.commitScene({
                ...draft.current(),
                ...(dir === 'undo' ? entry.before : entry.after),
            });
        }

        draft.markChanged();
    };

    return {
        record: (entry: HistoryEntry) => {
            history.push(entry);
            draft.markChanged();
        },
        undo: () => replay('undo'),
        redo: () => replay('redo'),
        canUndo: history.canUndo,
        canRedo: history.canRedo,
    };
}
