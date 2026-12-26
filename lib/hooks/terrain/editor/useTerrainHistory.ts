import { useRef } from 'react';

import type { TerrainDraft } from './useTerrainDraft';

import { type HistoryStep, stepsOf } from '@/lib/utils/terrain/history';
import { type DirtyRect, unionRects } from '@/lib/utils/terrain/mask/brush';
import { applyDiff, TILE } from '@/lib/utils/terrain/mask/tiles';

/** Undo steps of the draft, scene and masks in one line. */
export function useTerrainHistory(
    draft: TerrainDraft,
    onMasksChanged?: (dirty: DirtyRect | null, masks: readonly number[]) => void
) {
    const { history } = draft;

    /** Steps of the stroke being drawn; null between strokes. */
    const pending = useRef<HistoryStep[] | null>(null);

    const apply = (step: HistoryStep, dir: 'undo' | 'redo') => {
        if (step.kind === 'scene') {
            draft.commitScene({ ...draft.current(), ...(dir === 'undo' ? step.before : step.after) });

            return;
        }

        applyDiff(draft.maskSet, step.diff, dir);

        let rect: DirtyRect | null = null;

        for (const { mask, tx, ty } of step.diff) {
            draft.touchMask(mask);
            rect = unionRects(rect, {
                x0: tx * TILE,
                y0: ty * TILE,
                x1: (tx + 1) * TILE,
                y1: (ty + 1) * TILE,
            });
        }

        onMasksChanged?.(rect, [...new Set(step.diff.map((t) => t.mask))]);
    };

    const replay = (dir: 'undo' | 'redo') => {
        const entry = dir === 'undo' ? history.undo() : history.redo();

        if (!entry) return;

        const steps = stepsOf(entry);

        for (const step of dir === 'undo' ? [...steps].reverse() : steps) apply(step, dir);

        draft.markChanged();
    };

    const endStroke = () => {
        const steps = pending.current;

        pending.current = null;

        if (!steps?.length) return;

        history.push(steps.length === 1 ? steps[0] : { kind: 'stroke', steps });
        draft.markChanged();
    };

    return {
        record: (step: HistoryStep) => {
            if (pending.current) return void pending.current.push(step);

            history.push(step);
            draft.markChanged();
        },
        /** Everything recorded until `endStroke` is one undo step. */
        beginStroke: () => {
            endStroke();
            pending.current = [];
        },
        endStroke,
        savePoint: () => draft.savePoint(pending.current !== null),
        /** Takes back everything since `beginStroke` and leaves no step: the redo line stays. */
        cancelStroke: () => {
            const steps = pending.current;

            pending.current = null;

            for (const step of [...(steps ?? [])].reverse()) apply(step, 'undo');
        },
        undo: () => replay('undo'),
        redo: () => replay('redo'),
        canUndo: history.canUndo,
        canRedo: history.canRedo,
    };
}
