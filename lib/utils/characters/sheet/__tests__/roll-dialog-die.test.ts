import { describe, expect, it } from 'vitest';

import { sheetRollDice } from '../roll-dialog';

describe('sheetRollDice', () => {
    const check = {
        kind: 'check' as const,
        label: 'x',
        sides: 6,
        rolls: [4],
        roll: 4,
        mod: 0,
        bonus: 0,
        total: 4,
        mode: 'normal' as const,
        autoFail: false,
        inspirationUsed: false,
    };

    it('throws the die the system rolled', () => {
        expect(sheetRollDice(check)).toEqual([{ sides: 6, value: 4 }]);
    });

    it('throws nothing for a die the stage does not have', () => {
        expect(sheetRollDice({ ...check, sides: 100 })).toEqual([]);
    });
});
