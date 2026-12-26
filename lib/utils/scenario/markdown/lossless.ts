import { docToMarkdown, isEmptyParagraph, MARK_ORDER } from './markdown';
import { markdownToDoc } from './parse';

import { jsonEqual } from '@/lib/utils/common/records/stable-stringify';
import type { RichDoc, RichNode } from '@/types/campaign/scenario';

// ---------- comparison ----------

const DEFAULT_ATTRS: Record<string, Record<string, unknown>> = {
    tableCell: { colspan: 1, rowspan: 1, colwidth: null },
    tableHeader: { colspan: 1, rowspan: 1, colwidth: null },
    orderedList: { start: 1, type: null },
    heading: { level: 3 },
};

// Tiptap writes default and editor-only attrs (mentionSuggestionChar, textAlign…); they carry no content
const IGNORED_ATTRS = new Set(['mentionSuggestionChar', 'textAlign']);

function normalizeNode(n: RichNode): RichNode | null {
    if (isEmptyParagraph(n)) return null;

    const defaults = DEFAULT_ATTRS[n.type] ?? {};

    const attrs = Object.fromEntries(
        Object.entries(n.attrs ?? {}).filter(
            ([k, v]) =>
                !IGNORED_ATTRS.has(k) &&
                v !== undefined &&
                defaults[k] !== v &&
                !(v === null && !(k in defaults))
        )
    );

    const content = n.content
        ?.map(normalizeNode)
        .filter((c): c is RichNode => c !== null);

    const marks = n.marks?.length
        ? [...n.marks]
              .sort(
                  (a, b) =>
                      MARK_ORDER.indexOf(a.type) - MARK_ORDER.indexOf(b.type)
              )
              .map((m) => ({ type: m.type }))
        : undefined;

    return {
        type: n.type,
        ...(Object.keys(attrs).length && { attrs }),
        ...(content?.length && { content }),
        ...(marks && { marks }),
        ...(n.text !== undefined && { text: n.text }),
    };
}

function mergeTexts(nodes: RichNode[]): RichNode[] {
    return nodes.reduce<RichNode[]>((acc, n) => {
        const last = acc[acc.length - 1];

        if (
            n.type === 'text' &&
            last?.type === 'text' &&
            jsonEqual(last.marks, n.marks)
        )
            acc[acc.length - 1] = { ...last, text: `${last.text}${n.text}` };
        else acc.push(n.content ? { ...n, content: mergeTexts(n.content) } : n);

        return acc;
    }, []);
}

const normalizeDoc = (d: RichDoc): RichDoc => ({
    type: 'doc',
    content: mergeTexts(
        d.content.map(normalizeNode).filter((n): n is RichNode => n !== null)
    ),
});

export function canonicalJson(value: unknown): string {
    return JSON.stringify(value, (_k, v) =>
        v && typeof v === 'object' && !Array.isArray(v)
            ? Object.fromEntries(
                  Object.entries(v).sort(([a], [b]) => a.localeCompare(b))
              )
            : v
    );
}

export function isLosslessDoc(doc: RichDoc): boolean {
    return (
        canonicalJson(normalizeDoc(markdownToDoc(docToMarkdown(doc)))) ===
        canonicalJson(normalizeDoc(doc))
    );
}
