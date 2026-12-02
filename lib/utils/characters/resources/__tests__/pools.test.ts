import { describe, expect, it } from 'vitest';

import { editResources } from '@/lib/utils/characters/resources/edit';
import { ownerMayEdit } from '@/lib/utils/characters/resources/owner-edit';
import {
    assertPoolBody,
    clampPool,
    poolsOf,
    resetPools,
    restPools,
} from '@/lib/utils/characters/resources/pools';
import { defaultRulesFor } from '@/lib/utils/rules/section-registry';
import type { ResourcePoolRow } from '@/lib/utils/rules/systems/types';
import { DEFAULT_CHARACTERISTICS } from '@/systems/wfrp/rules/characteristics/keys';
import { WFRP_RULES } from '@/systems/wfrp/rules/rules-preset';

const specs = poolsOf(WFRP_RULES);

const spec = (key: string) => {
    const found = specs.find((s) => s.key === key);

    if (!found) throw new Error(key);

    return found;
};

const row = (resources = {}): ResourcePoolRow => ({
    characteristics: { ...DEFAULT_CHARACTERISTICS, fate: 3, fortune: 3 },
    resources,
});

describe('pools', () => {
    it('clamps to [0, max]', () => {
        expect(clampPool(spec('fortune'), row(), 7)).toBe(3);
        expect(clampPool(spec('fortune'), row(), -1)).toBe(0);
        expect(clampPool(spec('sin'), row(), 11)).toBe(10);
    });

    it('reset applies onReset per pool', () => {
        const stored = { fortune: 0, fate: 2, sin: 4 };

        expect(resetPools(stored, specs, row(stored))).toEqual({
            fortune: 3,
            sin: 4,
        });
    });

    it('rest keeps every keepOnRest pool', () => {
        const stored = { fortune: 0, fate: 2, sin: 4 };

        expect(restPools(stored, specs)).toEqual(stored);
    });

    it('d20 has no pools', () => {
        expect(poolsOf(defaultRulesFor({ key: 'd20' }))).toEqual([]);
    });

    it('rejects values above the bound with a 400 and unknown keys with a 422', () => {
        expect(() => assertPoolBody({ fortune: 10 }, specs)).toThrowError(
            expect.objectContaining({
                status: 400,
                issues: [expect.objectContaining({ path: ['pools', 'fortune'] })],
            })
        );
        expect(() => assertPoolBody({ sin: 11 }, specs)).toThrowError(
            expect.objectContaining({ status: 400 })
        );
        expect(() => assertPoolBody({ sin: 10, fate: 9 }, specs)).not.toThrow();
        expect(() => assertPoolBody({ nope: 1 }, specs)).toThrowError(
            expect.objectContaining({ status: 422 })
        );
        expect(() =>
            assertPoolBody({ fortune: 1 }, poolsOf(defaultRulesFor({ key: 'd20' })))
        ).toThrowError(expect.objectContaining({ status: 422 }));
    });

    it('an owner may write Fortune and Fate but not the DM-only Sin', () => {
        expect(ownerMayEdit({ pools: { sin: 1 } }, specs)).toBe(false);
        expect(ownerMayEdit({ pools: { fortune: 1, fate: 1 } }, specs)).toBe(true);
        expect(ownerMayEdit({ pools: { fortune: 1, sin: 1 } }, specs)).toBe(false);
        expect(ownerMayEdit({ hp: 1 }, specs)).toBe(true);
    });

    it('writes tempHp unless the system has none', () => {
        expect(editResources({}, { tempHp: 5 })).toEqual({ tempHp: 5 });
        expect(editResources({}, { tempHp: 5 }, undefined, {}, { tempHp: false })).toEqual({});
    });
});
