import { describe, expect, it } from 'vitest';

import { compassCenter } from '@/lib/utils/canvas/terrain/settlement/cartouche';

describe('compassCenter', () => {
    it('sits in the lower-left corner, away from the top-centre title', () => {
        const [x, y] = compassCenter(1000);

        expect(x).toBe(84);
        expect(y).toBe(916);
    });
});
