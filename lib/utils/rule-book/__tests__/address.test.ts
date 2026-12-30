import { describe, expect, it } from 'vitest';

import { addressOf, placeOfAddress } from '@/lib/utils/rule-book/address';
import {
    chapterAt,
    runningTitle,
    sectionBlocks,
} from '@/lib/utils/rule-book/blocks';
import type { BookSectionView } from '@/types/rule-book';

const lore: BookSectionView = {
    id: 'lore',
    title: 'Lore',
    kind: 'lore',
    chapters: ['world', 'history'].map((id) => ({
        id,
        title: id,
        doc: { type: 'doc', content: [{ type: 'paragraph' }] },
    })),
};

describe('book address', () => {
    it('opens a chapter and reads it back from its blocks', () => {
        const place = placeOfAddress([lore], addressOf('lore', 'history'));

        expect(place).toEqual({ section: 'lore', block: 4, atom: 0 });
        expect(chapterAt(sectionBlocks(lore), 5)?.id).toBe('history');
        expect(chapterAt(sectionBlocks(lore), 1)).toBeUndefined();
    });

    it('names the chapter a page continues, not the one it opens', () => {
        const blocks = sectionBlocks(lore);

        expect(runningTitle(blocks, 3)).toBe('world');
        expect(runningTitle(blocks, 4)).toBeUndefined();
        expect(runningTitle(blocks, 0)).toBeUndefined();
    });

    it('keeps section links and falls back to the start', () => {
        const start = { section: 'lore', block: 0, atom: 0 };

        expect(placeOfAddress([lore], '#book-lore')).toEqual(start);
        expect(placeOfAddress([lore], '#book-lore/gone')).toEqual(start);
        expect(placeOfAddress([lore], '#book-nothing')).toBeUndefined();
    });
});
