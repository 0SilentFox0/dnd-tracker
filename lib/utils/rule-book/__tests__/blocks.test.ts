import { describe, expect, it } from 'vitest';

import { splitByPrefix } from '@/lib/utils/common/book/split';
import { blockAtoms, sectionBlocks } from '@/lib/utils/rule-book/blocks';
import type { BookSectionView } from '@/types/rule-book';

const cards = (...titles: string[]): BookSectionView => ({
    id: 'mechanics',
    title: 'Mechanics',
    kind: 'cards',
    cards: titles.map((title) => ({ title, gist: 'g' })),
});

describe('sectionBlocks list of rules', () => {
    it('lists the rules of a section, each pointing at its block', () => {
        const blocks = sectionBlocks(cards('A', 'B', 'C'));

        const list = blocks[1];

        expect(list.kind).toBe('contents');

        if (list.kind !== 'contents') return;

        expect(
            list.entries.map(({ block }) => {
                const target = blocks[block];

                return target.kind === 'card' && target.card.title;
            })
        ).toEqual(['A', 'B', 'C']);
    });

    it('has no list for one entry', () => {
        expect(sectionBlocks(cards('A')).map((b) => b.kind)).toEqual([
            'ribbon',
            'card',
        ]);
    });

    it('splits by rows of its columns', () => {
        const list = sectionBlocks(cards('A', 'B', 'C', 'D', 'E'), [], 2)[1];

        expect(blockAtoms(list)).toBe(3);
        expect(
            splitByPrefix([20, 60, 100, 140], { first: 100, page: 200 })
        ).toEqual([
            { from: 0, to: 2 },
            { from: 2, to: 3 },
        ]);
    });
});
