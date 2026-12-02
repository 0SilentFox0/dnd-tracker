import { describe, expect, it } from 'vitest';

import { redactMoraleSlot } from '../rules/cap';

describe('redactMoraleSlot', () => {
    it('keeps only the public cap of ext.morale', () => {
        const full = {
            key: 'd20',
            data: { hp: 1, ext: { morale: { cap: 2, v: 3 }, other: 1 } },
        };

        const open = { key: 'd20', data: { hp: 1 } };

        expect(redactMoraleSlot(open, 'battle', full)).toEqual({
            key: 'd20',
            data: { hp: 1, ext: { morale: { cap: 2 } } },
        });
    });

    it('leaves slots without a cap and foreign slots untouched', () => {
        const open = { key: 'd20', data: { hp: 1 } };

        expect(
            redactMoraleSlot(open, 'battle', {
                key: 'd20',
                data: { hp: 1, ext: {} },
            })
        ).toBe(open);

        const foreign = { key: 'wfrp', data: {} };

        expect(
            redactMoraleSlot(foreign, 'battle', {
                key: 'wfrp',
                data: { ext: { morale: { cap: 1 } } },
            })
        ).toBe(foreign);
    });
});
