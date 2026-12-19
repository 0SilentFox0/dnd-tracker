import { describe, expect, it } from 'vitest';

import { alpha } from '@/lib/utils/terrain/settlement/edit/__tests__/fixtures';
import { stripSettlement } from '@/lib/utils/terrain/settlement/edit/strip';

describe('stripSettlement', () => {
    it('drops every building and road but keeps the river and the size', () => {
        const s = alpha();

        const out = stripSettlement(s);

        expect(s.houses.length).toBeGreaterThan(0);
        expect(out.houses).toEqual([]);
        expect(out.roads).toEqual([]);
        expect(out.trees).toEqual([]);
        expect(out.utowers).toEqual([]);
        expect(out.river).toBe(s.river);
        expect([out.w, out.h]).toEqual([s.w, s.h]);
    });
});
