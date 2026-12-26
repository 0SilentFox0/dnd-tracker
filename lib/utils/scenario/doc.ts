import type { RichDoc, RichNode } from '@/types/campaign/scenario';

export { stripSecrets } from '@/lib/utils/world/visibility/strip-secrets';

export const EMPTY_DOC: RichDoc = { type: 'doc', content: [] };

const LINE_BLOCKS = new Set([
    'paragraph',
    'heading',
    'say',
    'listItem',
    'tableCell',
    'tableHeader',
]);

export const isSecret = (node: RichNode) =>
    node.marks?.some((m) => m.type === 'secret') ?? false;

function nodeText(node: RichNode): string {
    if (node.type === 'text') return node.text ?? '';

    if (node.type === 'mention') return String(node.attrs?.label ?? '');

    if (node.type === 'hardBreak') return '\n';

    const inner = (node.content ?? []).map(nodeText).join('');

    if (node.type === 'callout')
        return `${String(node.attrs?.tag ?? '')}\n${inner}`;

    return LINE_BLOCKS.has(node.type) ? `${inner}\n` : inner;
}

export function docText(doc: RichDoc): string {
    return doc.content
        .map(nodeText)
        .join('')
        .replace(/\n{2,}/g, '\n')
        .trim();
}

export function isDocEmpty(doc: RichDoc): boolean {
    const hasAtom = (n: RichNode): boolean =>
        n.type === 'token' ||
        n.type === 'mention' ||
        n.type === 'image' ||
        (n.content ?? []).some(hasAtom);

    return docText(doc) === '' && !doc.content.some(hasAtom);
}
