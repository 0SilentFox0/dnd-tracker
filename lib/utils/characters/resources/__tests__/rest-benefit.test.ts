import { describe, expect, it } from 'vitest';

import {
    applyRestBenefit,
    keepCastPactSpend,
    restBenefitHeal,
} from '../rest-benefit';

import { PACT_KEY } from '@/lib/utils/spells/slot-keys';
import type { CharacterResources } from '@/types/character-state';

describe('applyRestBenefit', () => {
    const spent: CharacterResources = {
        hp: 10,
        slotsSpent: { '1': 2, [PACT_KEY]: 1 },
        charges: {
            surge: { used: 1, rest: 'short' },
            rage: { used: 2, rest: 'long' },
        },
        hitDiceSpent: { d8: 2 },
        shortRestOpen: undefined,
    };

    it('recharges short-rest resources and pact slots, keeps long-rest ones', () => {
        const out = applyRestBenefit(spent, 0, 30);

        expect(out.charges).toEqual({ rage: { used: 2, rest: 'long' } });
        expect(out.slotsSpent).toEqual({ '1': 2 });
    });

    it('does not touch hit dice or open the short rest window', () => {
        const out = applyRestBenefit(spent, 0, 30);

        expect(out.hitDiceSpent).toEqual({ d8: 2 });
        expect(out.shortRestOpen).toBeUndefined();
    });

    it('heals up to max HP', () => {
        expect(applyRestBenefit(spent, 7, 30).hp).toBe(17);
        expect(applyRestBenefit(spent, 99, 30).hp).toBeUndefined();
    });

    it('leaves a dead character alone', () => {
        const dead = { ...spent, dead: true };

        expect(applyRestBenefit(dead, 5, 30)).toBe(dead);
    });
});

describe('restBenefitHeal', () => {
    it('rolls the base dice plus one upcast group per step', () => {
        expect(restBenefitHeal({ heal: '2d8', upcastHeal: '1d8' }, 0, () => 0)).toBe(2);
        expect(restBenefitHeal({ heal: '2d8', upcastHeal: '1d8' }, 2, () => 0.99)).toBe(32);
    });

    it('no dice, no healing', () => {
        expect(restBenefitHeal({}, 3)).toBe(0);
    });
});

describe('keepCastPactSpend', () => {
    it('keeps the pact slot the cast paid after the rest refilled the pool', () => {
        const before: CharacterResources = { slotsSpent: { [PACT_KEY]: 1 } };

        const cast: CharacterResources = { slotsSpent: { [PACT_KEY]: 2 } };

        const out = keepCastPactSpend(
            applyRestBenefit(cast, 0, 30),
            before,
            cast
        );

        expect(out.slotsSpent).toEqual({ [PACT_KEY]: 1 });
    });

    it('does nothing when the cast paid no pact slot', () => {
        const r: CharacterResources = { slotsSpent: { '1': 1 } };

        expect(keepCastPactSpend(r, r, r)).toBe(r);
    });
});
