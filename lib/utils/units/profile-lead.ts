import type { RichDoc, RichNode } from '@/types/scenario';

const LEAD_MAX = 240;

const textOf = (node: RichNode): string =>
    node.text ?? (node.content ?? []).map(textOf).join('');

export function profileLead(lore: RichDoc): string | null {
    const paragraph = lore.content.find(
        (n) => n.type === 'paragraph' && textOf(n).trim()
    );

    if (!paragraph) return null;

    const text = textOf(paragraph).trim().replace(/\s+/g, ' ');

    return text.length > LEAD_MAX
        ? `${text.slice(0, LEAD_MAX - 1).trimEnd()}…`
        : text;
}
