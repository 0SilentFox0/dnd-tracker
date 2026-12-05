import { describe, expect, it } from 'vitest';

import { mergePending, readPending } from '../spell-state';

describe('pending queue bounds', () => {
    it('clamps merged corruption to the resources schema bound', () => {
        expect(
            mergePending({ corruption: 80 }, { corruption: 40 }).corruption
        ).toBe(99);
        expect(
            mergePending({ corruption: -80 }, { corruption: -40 }).corruption
        ).toBe(-99);
    });

    it('clamps a stored value on read', () => {
        expect(readPending({ corruption: 250 }).corruption).toBe(99);
    });
});
