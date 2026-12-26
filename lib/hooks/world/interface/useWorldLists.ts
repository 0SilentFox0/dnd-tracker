'use client';

import type { useWorldEditorPage } from '@/lib/hooks/world/editor-page/useWorldEditorPage';

export interface OpenState {
    open: boolean;
    set(open: boolean): void;
}

/** `single`: in the grid both lists share one slot, so opening one closes the other */
export function useWorldLists(
    editor: ReturnType<typeof useWorldEditorPage>,
    single: boolean
): { tree: OpenState; layers: OpenState } {
    const { tree } = editor.dialogs;

    const { panel } = editor.layers;

    return {
        tree: {
            open: tree.open === true,
            set(open) {
                tree.set(open);

                if (single && open) panel.set(false);
            },
        },
        layers: {
            open: panel.open,
            set(open) {
                panel.set(open);

                if (single && open) tree.set(false);
            },
        },
    };
}
