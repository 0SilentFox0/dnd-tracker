import { describe, expect, it } from 'vitest';

import { applyRestBenefit } from '@/lib/utils/characters/resources/rest-benefit';
import { d20Rest } from '@/systems/d20/rules/rest/rules';
import type { CharacterResources } from '@/types/characters/state';

const benefit = d20Rest.benefit!;

describe('the slot the cast paid', () => {
    it('stays spent after the rest refilled the pool', () => {
        const before: CharacterResources = { slotsSpent: { pact: 1 } };

        const cast: CharacterResources = { slotsSpent: { pact: 2 } };

        const out = benefit.keepCastSpend(
            applyRestBenefit(cast, 0, 30, benefit),
            before,
            cast
        );

        expect(out.slotsSpent).toEqual({ pact: 1 });
    });

    it('changes nothing when the cast paid none', () => {
        const r: CharacterResources = { slotsSpent: { '1': 1 } };

        expect(benefit.keepCastSpend(r, r, r)).toBe(r);
    });
});
