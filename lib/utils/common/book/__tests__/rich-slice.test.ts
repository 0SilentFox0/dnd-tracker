import { describe, expect, it } from 'vitest';

import {
    richAtoms,
    richText,
    sliceRich,
} from '@/lib/utils/common/book/rich-slice';
import type { RichNode } from '@/types/campaign/scenario';

const text = (value: string): RichNode => ({ type: 'text', text: value });

const paragraph = (...content: RichNode[]): RichNode => ({
    type: 'paragraph',
    content,
});

const row = (type: 'tableCell' | 'tableHeader', value: string): RichNode => ({
    type: 'tableRow',
    content: [{ type, content: [paragraph(text(value))] }],
});

describe('rich slices', () => {
    it('cuts a paragraph by sentences and keeps the marks', () => {
        const node = paragraph(
            { type: 'text', text: 'One. Two', marks: [{ type: 'bold' }] },
            text(' more. Three.')
        );

        expect(richAtoms(node)).toBe(3);
        expect(richText(sliceRich(node, 1, 2))).toBe('Two more. ');
        expect(sliceRich(node, 1, 2).content?.[0].marks).toEqual([
            { type: 'bold' },
        ]);
    });

    it('repeats the header row of a table', () => {
        const node: RichNode = {
            type: 'table',
            content: [
                row('tableHeader', 'head'),
                row('tableCell', 'a'),
                row('tableCell', 'b'),
            ],
        };

        expect(richAtoms(node)).toBe(2);
        expect(richText(sliceRich(node, 1, 2))).toBe('head b');
    });

    it('splits a box across its children', () => {
        const node: RichNode = {
            type: 'callout',
            content: [
                paragraph(text('A. B.')),
                { type: 'bulletList', content: [paragraph(text('C'))] },
            ],
        };

        expect(richAtoms(node)).toBe(3);
        expect(richText(sliceRich(node, 1, 3))).toBe('B. C');
    });
});
