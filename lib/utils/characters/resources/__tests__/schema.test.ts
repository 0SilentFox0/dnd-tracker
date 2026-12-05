import { describe, expect, it } from 'vitest';

import { readResources } from '../schema';

describe('readResources', () => {
    it('keeps a system queue next to pool counts', () => {
        const raw = {
            fortune: 2,
            wfrpPending: { corruption: -2, ailments: [{ kind: 'disease', op: 'cure' }] },
        };

        expect(readResources(raw)).toEqual(raw);
    });

    it('drops a malformed queue but keeps the rest', () => {
        expect(readResources({ fortune: 2, wfrpPending: { corruption: 'x' } })).toEqual({
            fortune: 2,
        });
    });
});
