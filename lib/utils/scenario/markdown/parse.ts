import { isEmptyParagraph, MARK_ORDER } from './markdown';

import {
    CALLOUT_KINDS,
    MENTION_TYPES,
} from '@/lib/constants/campaign/scenario';
import { jsonEqual } from '@/lib/utils/common/records/stable-stringify';
import type {
    RichDoc,
    RichMark,
    RichMarkType,
    RichNode,
} from '@/types/campaign/scenario';

// ---------- parsing ----------

const INLINE_TOKEN =
    /\\([\\*_|[\]{}])|\\\n|\*\*|\|\||_|\*|\[@((?:\\.|[^\]\\])*)\]\(([a-z]+):([^)\s]+)\)|\{\{token:(red|green)\}\}/g;

function parseInline(src: string): RichNode[] {
    const out: RichNode[] = [];

    const active = new Set<RichMarkType>();

    const marks = (): RichMark[] | undefined =>
        active.size
            ? MARK_ORDER.filter((m) => active.has(m)).map((type) => ({ type }))
            : undefined;

    const pushText = (text: string) => {
        if (!text) return;

        const m = marks();

        const last = out[out.length - 1];

        if (last?.type === 'text' && jsonEqual(last.marks, m))
            last.text += text;
        else out.push({ type: 'text', text, ...(m && { marks: m }) });
    };

    const toggle = (m: RichMarkType) =>
        active.has(m) ? active.delete(m) : active.add(m);

    let at = 0;

    for (const match of src.matchAll(INLINE_TOKEN)) {
        pushText(src.slice(at, match.index));
        at = match.index! + match[0].length;

        const [tok, escaped, label, mType, mId, color] = match;

        if (escaped) pushText(escaped);
        else if (tok === '\\\n')
            out.push({ type: 'hardBreak', ...(marks() && { marks: marks() }) });
        else if (tok === '**') toggle('bold');
        else if (tok === '||') toggle('secret');
        else if (tok === '_' || tok === '*') toggle('italic');
        else if (
            label !== undefined &&
            (MENTION_TYPES as readonly string[]).includes(mType)
        )
            out.push({
                type: 'mention',
                attrs: {
                    id: mId,
                    label: label.replace(/\\(.)/g, '$1'),
                    type: mType,
                },
                ...(marks() && { marks: marks() }),
            });
        else if (label !== undefined) pushText(tok);
        else if (color)
            out.push({
                type: 'token',
                attrs: { color },
                ...(marks() && { marks: marks() }),
            });
    }

    pushText(src.slice(at));

    return out;
}

const FENCE_OPEN = /^:::(read|say|callout)(.*)$/;

const ATTR = /(\w+)="([^"]*)"/g;

function splitBlocks(lines: string[]): string[][] {
    const blocks: string[][] = [];

    let cur: string[] = [];

    let depth = 0;

    for (const line of lines) {
        if (depth === 0 && line.trim() === '') {
            if (cur.length) blocks.push(cur);

            cur = [];
            continue;
        }

        if (FENCE_OPEN.test(line.trim())) depth++;
        else if (line.trim() === ':::' && depth > 0) depth--;

        cur.push(line);
    }

    if (cur.length) blocks.push(cur);

    return blocks;
}

const paragraph = (src: string): RichNode => ({
    type: 'paragraph',
    content: parseInline(src),
});

const splitRow = (line: string) =>
    line
        .trim()
        .replace(/^\||\|$/g, '')
        .split(/(?<!\\)\|/)
        .map((c) => c.trim().replace(/\\\|/g, '|'));

const TABLE_SEP = /^\|?(\s*:?-{3,}:?\s*\|)+\s*$/;

function parseBlock(lines: string[]): RichNode[] {
    const first = lines[0].trim();

    const fence = first.match(FENCE_OPEN);

    if (fence && lines[lines.length - 1].trim() === ':::') {
        const body = lines.slice(1, -1);

        if (fence[1] === 'say')
            return [{ type: 'say', content: parseInline(body.join('\n')) }];

        const content = parseBlocks(body);

        if (fence[1] === 'read')
            return [
                {
                    type: 'readAloud',
                    content: content.filter((n) => n.type === 'paragraph'),
                },
            ];

        const attrs = Object.fromEntries(
            [...fence[2].matchAll(ATTR)].map(([, k, v]) => [k, v])
        );

        const kind = (CALLOUT_KINDS as readonly string[]).includes(attrs.kind)
            ? attrs.kind
            : 'event';

        return [
            { type: 'callout', attrs: { kind, tag: attrs.tag ?? '' }, content },
        ];
    }

    if (first.startsWith('### '))
        return [
            {
                type: 'heading',
                attrs: { level: 3 },
                content: parseInline(first.slice(4)),
            },
        ];

    if (lines.every((l) => /^- /.test(l)))
        return [
            {
                type: 'bulletList',
                content: lines.map((l) => ({
                    type: 'listItem',
                    content: [paragraph(l.slice(2))],
                })),
            },
        ];

    if (lines.every((l) => /^\d+\. /.test(l)))
        return [
            {
                type: 'orderedList',
                attrs: { start: 1 },
                content: lines.map((l) => ({
                    type: 'listItem',
                    content: [paragraph(l.replace(/^\d+\. /, ''))],
                })),
            },
        ];

    if (
        lines.length >= 2 &&
        first.startsWith('|') &&
        TABLE_SEP.test(lines[1].trim())
    ) {
        const row = (
            line: string,
            type: 'tableHeader' | 'tableCell'
        ): RichNode => ({
            type: 'tableRow',
            content: splitRow(line).map((c) => ({
                type,
                attrs: { colspan: 1, rowspan: 1, colwidth: null },
                content: [paragraph(c)],
            })),
        });

        const headerless = splitRow(lines[0]).every((c) => c === '');

        const body = lines.slice(2).map((l) => row(l, 'tableCell'));

        return [
            {
                type: 'table',
                content: headerless
                    ? body
                    : [row(lines[0], 'tableHeader'), ...body],
            },
        ];
    }

    return [paragraph(lines.join('\n'))];
}

function parseBlocks(lines: string[]): RichNode[] {
    return splitBlocks(lines)
        .flatMap(parseBlock)
        .filter((n) => !isEmptyParagraph(n));
}

export function markdownToDoc(md: string): RichDoc {
    return {
        type: 'doc',
        content: parseBlocks(md.replace(/\r\n?/g, '\n').split('\n')),
    };
}
