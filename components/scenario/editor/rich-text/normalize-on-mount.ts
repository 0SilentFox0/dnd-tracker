import type { Editor } from '@tiptap/core';

// The trailing-node plugin appends a paragraph on the first transaction, even a focus one, which would
// read as an edit (and on iOS breaks the focus command). Run it before anyone listens.
export function normalizeOnMount({ editor }: { editor: Editor }) {
    editor.view.dispatch(
        editor.state.tr
            .setMeta('preventUpdate', true)
            .setMeta('addToHistory', false)
    );
}
