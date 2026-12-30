import { describe, expect, it } from 'vitest';

import { parseCastingTime } from '@/lib/utils/spells/casting-time';

describe('parseCastingTime', () => {
    it('knows the cost words and durations of the importer', () => {
        expect(parseCastingTime('action')).toEqual({ cost: 'action' });
        expect(parseCastingTime('Bonus Action')).toEqual({
            cost: 'bonusAction',
        });
        expect(parseCastingTime('1minute')).toEqual({ unit: 'minutes', n: 1 });
        expect(parseCastingTime('8 hours')).toEqual({ unit: 'hours', n: 8 });
    });

    it('keeps free text', () => {
        expect(parseCastingTime('1 action or 8 hours')).toBeNull();
        expect(parseCastingTime('2 actions')).toBeNull();
    });
});
