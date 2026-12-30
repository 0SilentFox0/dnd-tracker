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
