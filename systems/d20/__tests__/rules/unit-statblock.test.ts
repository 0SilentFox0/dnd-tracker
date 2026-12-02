import { describe, expect, it } from 'vitest';

import { isStatblockUnit } from '@/systems/d20/rules/participant/unit-statblock';

describe('isStatblockUnit', () => {
    it('is true only when CR is set (0 too)', () => {
        expect(isStatblockUnit({ cr: 0 })).toBe(true);
        expect(isStatblockUnit({ cr: null })).toBe(false);
        expect(isStatblockUnit({})).toBe(false);
    });
});
