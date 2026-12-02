import { describe, expect, it } from 'vitest';

import { editResources } from '@/lib/utils/characters/resources/edit';
import { poolsOf } from '@/lib/utils/characters/resources/pools';
import { DEFAULT_CHARACTERISTICS } from '@/systems/wfrp/rules/characteristics/keys';
import { WFRP_RULES } from '@/systems/wfrp/rules/rules-preset';

const opts = {
    pools: poolsOf(WFRP_RULES),
    characteristics: { ...DEFAULT_CHARACTERISTICS, fate: 3 },
    tempHp: false,
};

describe('editResources fortune', () => {
    it('clamps to the fortune maximum', () => {
        expect(
            editResources({}, { pools: { fortune: 9 } }, undefined, {}, opts)
        ).toEqual({ fortune: 3 });
        expect(
            editResources(
                { fortune: 1 },
                { pools: { fortune: 0 } },
                undefined,
                {},
                opts
            )
        ).toEqual({ fortune: 0 });
    });

    it('reset restores fortune', () => {
        expect(
            editResources(
                { hp: 2, fortune: 0 },
                { reset: true },
                undefined,
                {},
                opts
            )
        ).toEqual({ fortune: 3 });
    });

    it('ignores tempHp in wfrp', () => {
        expect(
            editResources({}, { tempHp: 5 }, undefined, {}, opts)
        ).toEqual({});
    });

    it('ignores fortune without pools', () => {
        expect(editResources({}, { pools: { fortune: 2 } })).toEqual({});
    });
});
