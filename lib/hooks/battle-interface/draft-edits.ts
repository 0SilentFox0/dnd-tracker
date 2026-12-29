import type { useLayoutDraft } from './useLayoutDraft';
import type { LayoutScreen } from './useLayoutEditor';

import { orderedIds } from '@/lib/utils/common/hud-layout/screen-draft';

/** Changes of the whole layout and its history */
export function draftEdits<Id extends string>(
    def: LayoutScreen<Id>,
    draft: ReturnType<typeof useLayoutDraft<Id>>
) {
    const { current } = draft;

    return {
        /** a key outside `presets` is «standard» */
        preset(preset: string) {
            draft.apply(
                Object.hasOwn(def.presets, preset)
                    ? { ...current, blocks: def.presets[preset] }
                    : draft.standard()
            );
        },
        order(ids: string[]) {
            draft.apply({
                ...current,
                actions: orderedIds(def.actions ?? [], ids),
            });
        },
        undo: draft.undo,
        redo: draft.redo,
        canUndo: draft.canUndo,
        canRedo: draft.canRedo,
    };
}
