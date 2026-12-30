// @vitest-environment happy-dom
import { describe, expect, it } from 'vitest';

import { findRanges } from '@/lib/utils/common/book/find-ranges';

describe('findRanges', () => {
    it('finds every occurrence, whatever the case, in every text node', () => {
        const root = document.createElement('div');

        root.innerHTML = '<p>Lantern and <b>lantern</b> lanterns</p>';

        expect(findRanges(root, 'LANTERN').map(String)).toEqual([
            'Lantern',
            'lantern',
            'lantern',
        ]);
        expect(findRanges(root, '')).toEqual([]);
    });
});

describe('findRanges and text that changes length in lower case', () => {
    it('keeps the offsets of the original text', () => {
        const root = document.createElement('div');

        root.innerHTML = '<p>İstanbul (bul)</p>';

        expect(findRanges(root, 'bul').map(String)).toEqual(['bul', 'bul']);
        expect(findRanges(root, '(BUL').map(String)).toEqual(['(bul']);
    });
});
