import type {
    RichDoc,
    RichMarkType,
    RichNode,
} from '@/types/campaign/scenario';

// a fixed opening order keeps the serialization of a mark set deterministic
export const MARK_ORDER: RichMarkType[] = ['secret', 'bold', 'italic'];

const MARK_TOKEN: Record<RichMarkType, string> = {
    secret: '||',
    bold: '**',
    italic: '_',
};

const ESCAPE = /[\\*_|[\]{}]/g;

const escapeText = (s: string) => s.replace(ESCAPE, (c) => `\\${c}`);

const markSet = (n: RichNode) => new Set((n.marks ?? []).map((m) => m.type));

function inlineToMd(nodes: RichNode[]): string {
    const open: RichMarkType[] = [];

    let out = '';

    const closeTo = (keep: Set<RichMarkType>) => {
        while (open.length && !open.every((m) => keep.has(m)))
            out += MARK_TOKEN[open.pop()!];
    };

    for (const n of nodes) {
        const want = markSet(n);

        closeTo(want);

        for (const m of MARK_ORDER) {
            if (want.has(m) && !open.includes(m)) {
                open.push(m);
                out += MARK_TOKEN[m];
            }
        }

        if (n.type === 'text') out += escapeText(n.text ?? '');
        else if (n.type === 'hardBreak') out += '\\\n';
        else if (n.type === 'mention')
            out += `[@${escapeText(String(n.attrs?.label ?? ''))}](${String(n.attrs?.type ?? 'character')}:${String(n.attrs?.id ?? '')})`;
        else if (n.type === 'token')
            out += `{{token:${n.attrs?.color === 'red' ? 'red' : 'green'}}}`;
    }

    closeTo(new Set());

    return out;
}

export const isEmptyParagraph = (n: RichNode) =>
    n.type === 'paragraph' && !(n.content ?? []).length;

function blocksToMd(nodes: RichNode[]): string {
    return nodes
        .filter((n) => !isEmptyParagraph(n))
        .map(blockToMd)
        .join('\n\n');
}

const cellText = (cell: RichNode) =>
    inlineToMd(cell.content?.[0]?.content ?? []);

function blockToMd(n: RichNode): string {
    const inner = n.content ?? [];

    switch (n.type) {
        case 'paragraph':
            return inlineToMd(inner);
        case 'heading':
            return `### ${inlineToMd(inner)}`;
        case 'bulletList':
            return inner
                .map((li) => `- ${inlineToMd(li.content?.[0]?.content ?? [])}`)
                .join('\n');
        case 'orderedList':
            return inner
                .map(
                    (li, i) =>
                        `${i + 1}. ${inlineToMd(li.content?.[0]?.content ?? [])}`
                )
                .join('\n');
        case 'readAloud':
            return `:::read\n${blocksToMd(inner)}\n:::`;
        case 'say':
            return `:::say\n${inlineToMd(inner)}\n:::`;
        case 'callout':
            return `:::callout kind="${String(n.attrs?.kind ?? 'event')}" tag="${String(n.attrs?.tag ?? '').replace(/"/g, "'")}"\n${blocksToMd(inner)}\n:::`;
        case 'table': {
            const rows = inner.map(
                (r) => `| ${(r.content ?? []).map(cellText).join(' | ')} |`
            );

            const cols = inner[0]?.content?.length ?? 0;

            const headerless = inner[0]?.content?.[0]?.type !== 'tableHeader';

            const head = headerless
                ? `| ${Array(cols).fill('').join(' | ')} |`
                : rows[0];

            return [
                head,
                `|${' --- |'.repeat(cols)}`,
                ...(headerless ? rows : rows.slice(1)),
            ].join('\n');
        }
        case 'image':
            return `{{image:${escapeText(String(n.attrs?.alt || n.attrs?.mediaId || ''))}}}`;
        default:
            return '';
    }
}

export function docToMarkdown(doc: RichDoc): string {
    return blocksToMd(doc.content);
}
