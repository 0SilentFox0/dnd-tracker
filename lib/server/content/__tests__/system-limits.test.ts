import { describe, expect, it, vi } from 'vitest';

import '@/lib/test/install-systems';
import {
    assertEffectLimits,
    assertValuesWithinLimits,
    spellLimitValues,
    unitLimitValues,
} from '@/lib/server/content/system-limits';

vi.mock('@/lib/utils/rules/systems/lookup', async (orig) => {
    const actual =
        await orig<typeof import('@/lib/utils/rules/systems/lookup')>();

    const { D6POOL_EXTENDED } = await import(
        '@/lib/__tests__/fixtures/d6pool/extended'
    );

    return {
        ...actual,
        ruleSystemOf: (rules: Parameters<typeof actual.ruleSystemOf>[0]) =>
            rules.system.key === 'd6pool'
                ? D6POOL_EXTENDED
                : actual.ruleSystemOf(rules),
    };
});

const d20 = { key: 'dnd5e' };

const d6 = { key: 'd6pool' };

const ability = (effect: object) => [{ id: 'a', effects: [effect] }];

const refused = expect.objectContaining({ status: 422 });

describe('limits of stored rows', () => {
    it('refuses a tenth rank in d20: a spell and an ability', () => {
        expect(() =>
            assertValuesWithinLimits(d20, spellLimitValues({ level: 10 }))
        ).toThrowError(refused);
        expect(() =>
            assertEffectLimits(d20, ability({ maxSlotLevel: 10 }))
        ).toThrowError(refused);
    });

    it('refuses the creature level and DCs of its system', () => {
        for (const unit of [
            { level: 11 },
            { spellcasting: { dc: 13 } },
            { spellcasting: { spells: [{ spellId: 's', castLevel: 4 }] } },
        ])
            expect(() =>
                assertValuesWithinLimits(d6, unitLimitValues(unit))
            ).toThrowError(refused);
    });

    it('saves a stored value back and refuses a new one', () => {
        const stored = ability({ save: { dc: 35 } });

        expect(() => assertEffectLimits(d20, stored, stored)).not.toThrow();
        expect(() =>
            assertEffectLimits(d20, ability({ save: { dc: 36 } }), stored)
        ).toThrowError(refused);
        expect(() =>
            assertValuesWithinLimits(
                d20,
                unitLimitValues({ level: 0 }),
                unitLimitValues({ level: 0 })
            )
        ).not.toThrow();
    });

    it('keeps the range a field had', () => {
        expect(() =>
            assertEffectLimits(d20, ability({ endCheck: { dc: 40 } }))
        ).not.toThrow();
        expect(() =>
            assertEffectLimits(d20, ability({ save: { dc: 31 } }))
        ).toThrowError(refused);
    });
});
