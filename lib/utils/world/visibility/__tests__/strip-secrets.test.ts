import { describe, expect, it } from 'vitest';

import { stripSecrets } from '../strip-secrets';

import type { RichDoc, RichNode } from '@/types/campaign/scenario';

const text = (t: string, secret = false): RichNode => ({
    type: 'text',
    text: t,
    ...(secret ? { marks: [{ type: 'secret' as const }] } : {}),
});

const para = (...content: RichNode[]): RichNode => ({
    type: 'paragraph',
    content,
});

const doc = (...content: RichNode[]): RichDoc => ({ type: 'doc', content });

describe('stripSecrets', () => {
    it('keeps public text and removes secret text nodes', () => {
        const out = stripSecrets(
            doc(para(text('open '), text('hidden', true), text(' tail')))
        );

        expect(out.content).toEqual([para(text('open '), text(' tail'))]);
    });

    it('keeps a secret mark combined with other marks out too', () => {
        const node: RichNode = {
            type: 'text',
            text: 'x',
            marks: [{ type: 'bold' }, { type: 'secret' }],
        };

        expect(stripSecrets(doc(para(node, text('ok')))).content).toEqual([
            para(text('ok')),
        ]);
    });

    it('drops blocks left empty and keeps blocks that were empty before', () => {
        const spacer = para();

        const out = stripSecrets(
            doc(para(text('only secret', true)), spacer, para(text('a')))
        );

        expect(out.content).toEqual([spacer, para(text('a'))]);
    });

    it('returns an empty doc when everything is secret', () => {
        expect(
            stripSecrets(
                doc(para(text('a', true)), {
                    type: 'callout',
                    content: [para(text('b', true))],
                })
            )
        ).toEqual({ type: 'doc', content: [] });
    });

    it('handles nested lists', () => {
        const list: RichNode = {
            type: 'bulletList',
            content: [
                { type: 'listItem', content: [para(text('keep'))] },
                { type: 'listItem', content: [para(text('gone', true))] },
                {
                    type: 'listItem',
                    content: [
                        para(text('outer')),
                        {
                            type: 'orderedList',
                            content: [
                                {
                                    type: 'listItem',
                                    content: [para(text('deep', true))],
                                },
                            ],
                        },
                    ],
                },
            ],
        };

        expect(stripSecrets(doc(list)).content).toEqual([
            {
                type: 'bulletList',
                content: [
                    { type: 'listItem', content: [para(text('keep'))] },
                    { type: 'listItem', content: [para(text('outer'))] },
                ],
            },
        ]);
    });

    it('keeps table structure when a cell becomes empty', () => {
        const table: RichNode = {
            type: 'table',
            content: [
                {
                    type: 'tableRow',
                    content: [
                        {
                            type: 'tableHeader',
                            content: [para(text('H'))],
                        },
                        {
                            type: 'tableHeader',
                            content: [para(text('S', true))],
                        },
                    ],
                },
                {
                    type: 'tableRow',
                    content: [
                        { type: 'tableCell', content: [para(text('a'))] },
                        { type: 'tableCell', content: [para(text('b', true))] },
                    ],
                },
            ],
        };

        const out = stripSecrets(doc(table));

        const rows = out.content[0].content ?? [];

        expect(rows).toHaveLength(2);
        expect(rows.every((r) => r.content?.length === 2)).toBe(true);
        expect(JSON.stringify(out)).not.toContain('"S"');
        expect(JSON.stringify(out)).not.toContain('"b"');
    });

    it('removes mention nodes carrying a secret mark and keeps plain ones', () => {
        const mention = (marks?: RichNode['marks']): RichNode => ({
            type: 'mention',
            attrs: { id: 'x', label: 'Bob' },
            ...(marks ? { marks } : {}),
        });

        const out = stripSecrets(
            doc(para(mention(), mention([{ type: 'secret' }])))
        );

        expect(out.content).toEqual([para(mention())]);
    });

    it('keeps images and hard breaks', () => {
        const image: RichNode = { type: 'image', attrs: { src: 'a' } };

        expect(stripSecrets(doc(image, para(text('a')))).content).toEqual([
            image,
            para(text('a')),
        ]);
    });

    it('drops a paragraph left with only hard breaks', () => {
        const out = stripSecrets(
            doc(
                para(text('s', true), { type: 'hardBreak' }),
                para(text('ok'))
            )
        );

        expect(out.content).toEqual([para(text('ok'))]);
    });

    it('does not mutate the input', () => {
        const input = doc(para(text('open'), text('hidden', true)));

        const snapshot = structuredClone(input);

        stripSecrets(input);

        expect(input).toEqual(snapshot);
    });
});
