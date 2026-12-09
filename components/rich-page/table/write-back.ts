import type { Editor, JSONContent } from '@tiptap/core';

export function replaceTableNode(
    editor: Editor,
    pos: number,
    json: JSONContent
): boolean {
    const current = editor.state.doc.nodeAt(pos);

    if (current?.type.name !== 'table') return false;

    const next = editor.schema.nodeFromJSON(json);

    editor.view.dispatch(
        editor.state.tr.replaceWith(pos, pos + current.nodeSize, next)
    );

    return true;
}
