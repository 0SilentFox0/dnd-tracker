import type { RichNode } from '@/types/campaign/scenario';

const SENTENCE_END = /[.!?…]+["»”’)\]]*\s+|\n\s*/g;

/** A longer run without a sentence end is divided between words, or a page could not hold it */
const RUN_MAX = 400;

const RUN = new RegExp(`[\\s\\S]{1,${RUN_MAX}}(?:\\s+|$)|\\S+\\s*`, 'g');

const INLINE = new Set(['paragraph', 'say']);

const LISTS = new Set(['bulletList', 'orderedList']);

const BOXES = new Set(['callout', 'readAloud']);

// an inline node that is not text counts as one unsplittable character
const textOf = (node: RichNode) => {
    if (node.type === 'text') return node.text ?? '';

    return node.type === 'hardBreak' ? '\n' : '\uFFFC';
};

/** Offsets where the parts of an inline block start (sentences, lines), plus its length */
function sentenceBounds(node: RichNode): number[] {
    const text = (node.content ?? []).map(textOf).join('');

    const starts = Array.from(
        text.matchAll(SENTENCE_END),
        (m) => m.index + m[0].length
    ).filter((at) => at < text.length);

    const bounds = [0, ...starts, text.length];

    return bounds.flatMap((from, i) => {
        const run = text.slice(from, bounds[i + 1]);

        if (run.length <= RUN_MAX) return [from];

        const words = Array.from(run.matchAll(RUN), (m) => from + m.index);

        return words.length ? words : [from];
    });
}

function sliceInline(node: RichNode, start: number, end: number): RichNode[] {
    let at = 0;

    return (node.content ?? []).flatMap((child) => {
        const text = textOf(child);

        const from = at;

        at += text.length;

        if (at <= start || from >= end) return [];

        return child.type === 'text'
            ? [{ ...child, text: text.slice(Math.max(0, start - from), end - from) }]
            : [child];
    });
}

const isHeaderRow = (row?: RichNode) =>
    !!row?.content?.length &&
    row.content.every((cell) => cell.type === 'tableHeader');

/** How many parts a block may be divided into */
export function richAtoms(node: RichNode): number {
    const content = node.content ?? [];

    if (INLINE.has(node.type)) return sentenceBounds(node).length - 1;

    if (LISTS.has(node.type)) return Math.max(1, content.length);

    if (node.type === 'table')
        return Math.max(1, content.length - (isHeaderRow(content[0]) ? 1 : 0));

    if (BOXES.has(node.type))
        return Math.max(
            1,
            content.reduce((sum, child) => sum + richAtoms(child), 0)
        );

    return 1;
}

/** The node with parts `[from, to)` only; a table keeps its header row */
export function sliceRich(node: RichNode, from: number, to: number): RichNode {
    const content = node.content ?? [];

    if (from === 0 && to >= richAtoms(node)) return node;

    if (INLINE.has(node.type)) {
        const bounds = sentenceBounds(node);

        return {
            ...node,
            content: sliceInline(node, bounds[from], bounds[to]),
        };
    }

    if (LISTS.has(node.type)) {
        const sliced = { ...node, content: content.slice(from, to) };

        if (node.type !== 'orderedList' || !from) return sliced;

        const start = Number(node.attrs?.start ?? 1) + from;

        return { ...sliced, attrs: { ...node.attrs, start } };
    }

    if (node.type === 'table') {
        const header = isHeaderRow(content[0]) ? [content[0]] : [];

        const rows = content.slice(header.length);

        return { ...node, content: [...header, ...rows.slice(from, to)] };
    }

    if (BOXES.has(node.type)) {
        let at = 0;

        return {
            ...node,
            content: content.flatMap((child) => {
                const count = richAtoms(child);

                const start = at;

                at += count;

                return at <= from || start >= to
                    ? []
                    : [
                          sliceRich(
                              child,
                              Math.max(0, from - start),
                              Math.min(count, to - start)
                          ),
                      ];
            }),
        };
    }

    return to > from ? node : { ...node, content: [] };
}

export function richText(node: RichNode): string {
    if (node.type === 'text') return node.text ?? '';

    if (node.type === 'mention') return String(node.attrs?.label ?? '');

    if (node.type === 'image') return String(node.attrs?.caption ?? '');

    const joined = (node.content ?? []).map(richText);

    return joined.join(INLINE.has(node.type) || node.type === 'heading' ? '' : ' ');
}
