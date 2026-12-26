import type { RichDoc, RichNode } from '@/types/campaign/scenario';

const CELLS = new Set(['tableCell', 'tableHeader']);

const isSecret = (n: RichNode) => n.marks?.some((m) => m.type === 'secret');

const onlyBreaks = (nodes: RichNode[]) =>
    nodes.every((n) => n.type === 'hardBreak');

function strip(node: RichNode): RichNode | null {
    if (isSecret(node)) return null;

    if (!node.content?.length) return node;

    const content = node.content.flatMap((c) => strip(c) ?? []);

    const changed = content.length !== node.content.length;

    if (!changed && content.every((c, i) => c === node.content?.[i]))
        return node;

    if (content.length === 0 || onlyBreaks(content))
        return CELLS.has(node.type)
            ? { ...node, content: [{ type: 'paragraph' }] }
            : null;

    return { ...node, content };
}

export function stripSecrets(doc: RichDoc): RichDoc {
    return {
        type: 'doc',
        content: doc.content.flatMap((n) => strip(n) ?? []),
    };
}
