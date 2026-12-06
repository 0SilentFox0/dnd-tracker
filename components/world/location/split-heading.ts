import type { Editor } from '@tiptap/core';
import type { Fragment, Node as PmNode } from '@tiptap/pm/model';
import { type EditorState, TextSelection, type Transaction } from '@tiptap/pm/state';

const LEVEL = 3;

const isBreak = (n: PmNode) => n.type.name === 'hardBreak';

/** Content offsets [start, end) of the visual line (between hard breaks) that holds `offset`. */
function lineAround(parent: PmNode, offset: number): [number, number] {
    let start = 0;

    let end = parent.content.size;

    parent.forEach((child, pos) => {
        if (!isBreak(child)) return;

        if (pos < offset) start = pos + child.nodeSize;
        else if (pos >= offset && end === parent.content.size) end = pos;
    });

    return [start, end];
}

function trimBreaks(content: Fragment, side: 'start' | 'end'): Fragment {
    const edge = side === 'start' ? content.firstChild : content.lastChild;

    if (!edge || !isBreak(edge)) return content;

    return side === 'start'
        ? content.cut(edge.nodeSize)
        : content.cut(0, content.size - edge.nodeSize);
}

/**
 * Turns only the selected text (or, for a collapsed cursor, the current hard-break line) of a
 * paragraph into a level-3 heading, leaving the rest as paragraphs. Null means "not applicable":
 * the caller falls back to the plain heading toggle.
 */
export function splitHeadingTransaction(state: EditorState): Transaction | null {
    const { selection, schema } = state;

    const { $from, $to } = selection;

    const parent = $from.parent;

    const heading = schema.nodes.heading;

    const paragraph = schema.nodes.paragraph;

    if (
        !heading ||
        !paragraph ||
        parent !== $to.parent ||
        parent.type !== paragraph ||
        !$from.node(-1).canReplaceWith(
            $from.index(-1),
            $from.index(-1) + 1,
            heading
        )
    )
        return null;

    const [from, to] = selection.empty
        ? lineAround(parent, $from.parentOffset)
        : [$from.parentOffset, $to.parentOffset];

    if (from >= to || (from === 0 && to === parent.content.size)) return null;

    const before = trimBreaks(parent.content.cut(0, from), 'end');

    const mid = parent.content.cut(from, to);

    const after = trimBreaks(parent.content.cut(to), 'start');

    const nodes: PmNode[] = [];

    if (before.size) nodes.push(paragraph.create(parent.attrs, before));

    const headingIndex = nodes.length;

    nodes.push(heading.create({ level: LEVEL }, mid));

    if (after.size) nodes.push(paragraph.create(parent.attrs, after));

    const start = $from.before();

    const tr = state.tr.replaceWith(start, $from.after(), nodes);

    let headingStart = start;

    for (let i = 0; i < headingIndex; i++) headingStart += nodes[i].nodeSize;

    return tr.setSelection(
        TextSelection.create(
            tr.doc,
            headingStart + 1,
            headingStart + 1 + mid.size
        )
    );
}

export function toggleLocationHeading(editor: Editor) {
    const tr = editor.isActive('heading', { level: LEVEL })
        ? null
        : splitHeadingTransaction(editor.state);

    if (tr) {
        editor.view.dispatch(tr.scrollIntoView());
        editor.view.focus();
    } else editor.chain().focus().toggleHeading({ level: LEVEL }).run();
}
