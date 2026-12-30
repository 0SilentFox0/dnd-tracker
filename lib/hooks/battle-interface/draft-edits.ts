import type { useLayoutDraft } from './useLayoutDraft';
import type { LayoutScreen } from './useLayoutEditor';

import {
    baseOf,
    type HudKey,
} from '@/lib/utils/common/hud-layout';
import {
    type HudPartList,
    withPartList,
} from '@/lib/utils/common/hud-layout/parts';
import { orderedIds } from '@/lib/utils/common/hud-layout/screen-draft';
import { jsonEqual } from '@/lib/utils/common/records/stable-stringify';

/** Changes of the whole layout and its history */
export function draftEdits<Id extends string>(
    def: LayoutScreen<Id>,
    draft: ReturnType<typeof useLayoutDraft<Id>>,
    clearNotice: () => void
) {
    const { current } = draft;

    const standardOrder = def.actions ?? [];

    /** the block's content differs from the default */
    const contentChanged = (id: HudKey<Id>) => {
        const block = baseOf<Id>(id);

        return (
            !!current.parts[block] ||
            (block === def.actionsBlock &&
                !jsonEqual(current.actions, standardOrder))
        );
    };

    return {
        contentChanged,
        /** place, size, spacing, style and content go back in one step */
        resetBlock(id: HudKey<Id>) {
            const block = baseOf<Id>(id);

            const blocks = current.blocks ?? def.hud.defaults;

            const next = def.hud.resetBlock(blocks, id);

            const parts = { ...current.parts };

            delete parts[block];

            clearNotice();
            draft.apply({
                // an unchanged place must not switch the grid on
                blocks: jsonEqual(next, blocks) ? current.blocks : next,
                actions:
                    block === def.actionsBlock
                        ? standardOrder
                        : current.actions,
                parts,
            });
        },
        parts(block: Id, list: HudPartList | undefined) {
            if (!def.parts) return;

            draft.apply({
                ...current,
                parts: withPartList(def.parts, current.parts, block, list),
            });
        },
        /** a key outside `presets` is «standard»; the content stays */
        preset(preset: string) {
            draft.apply({
                ...current,
                blocks: Object.hasOwn(def.presets, preset)
                    ? def.presets[preset]
                    : null,
            });
        },
        /** places, content and order all go */
        reset() {
            draft.apply(draft.standard());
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
