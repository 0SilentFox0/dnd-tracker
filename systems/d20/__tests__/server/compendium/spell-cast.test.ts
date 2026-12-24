import { describe, expect, it } from 'vitest';

import { spellCast } from '@/systems/d20/server/compendium/adapters/spell-cast';

describe('spellCast components', () => {
    const base = {
        time: [{ number: 1, unit: 'action' }],
        range: { type: 'point', distance: { type: 'self' } },
        duration: [{ type: 'instant' }],
    };

    it('keeps text and adds flags and ingredients', () => {
        const c = spellCast({
            ...base,
            components: {
                v: true,
                s: true,
                m: { text: 'a diamond', cost: 5000, consume: true },
            },
        });

        expect(c.components).toBe('V, S, M (a diamond)');
        expect(c.componentFlags).toEqual({ v: true, s: true, m: true });
        expect(c.ingredients).toEqual([
            {
                name: 'diamond',
                qty: 1,
                minGp: 50,
                consumed: true,
                focus: false,
            },
        ]);
    });

    it('no material gives empty ingredients', () => {
        const c = spellCast({ ...base, components: { v: true } });

        expect(c.componentFlags).toEqual({ v: true, s: false, m: false });
        expect(c.ingredients).toEqual([]);
    });
});
