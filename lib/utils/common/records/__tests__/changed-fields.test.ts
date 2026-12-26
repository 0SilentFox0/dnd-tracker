import { describe, expect, it } from 'vitest';

import { changedFields } from '@/lib/utils/common/records/changed-fields';

describe('changedFields', () => {
    it('keeps only what differs, comparing by value and keeping cleared values', () => {
        expect(
            changedFields<Record<string, unknown>>(
                { a: 1, b: { x: 1, y: 2 }, c: 'text', d: [1] },
                { a: 1, b: { y: 2, x: 1 }, c: null, d: [1, 2] }
            )
        ).toEqual({ c: null, d: [1, 2] });
    });
});
