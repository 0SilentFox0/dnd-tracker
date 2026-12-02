import { describe, expect, it } from 'vitest';

import { editResources } from '@/lib/utils/characters/resources/edit';
import { poolsOf } from '@/lib/utils/characters/resources/pools';
import { DEFAULT_CHARACTERISTICS } from '@/systems/wfrp/rules/characteristics/keys';
import { WFRP_RULES } from '@/systems/wfrp/rules/rules-preset';

const opts = {
    pools: poolsOf(WFRP_RULES),
    characteristics: { ...DEFAULT_CHARACTERISTICS, fate: 3 },
};

describe('editResources fate', () => {
    it('clamps to the fate characteristic', () => {
        expect(
            editResources({}, { pools: { fate: 9 } }, undefined, {}, opts)
        ).toEqual({ fate: 3 });
        expect(
            editResources(
                { fate: 2 },
                { pools: { fate: -1 } },
                undefined,
                {},
                opts
            )
        ).toEqual({ fate: 0 });
    });

    it('is ignored without pools', () => {
        expect(editResources({}, { pools: { fate: 2 } })).toEqual({});
    });
});
