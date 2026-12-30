import { describe, expect, it, vi } from 'vitest';

import '@/lib/test/install-systems';
import { D6POOL_EXTENDED } from '@/lib/__tests__/fixtures/d6pool/extended';
import { API_ERRORS } from '@/lib/constants/api-errors';
import { assertCastRank, assertWithinSystemLimits } from '@/lib/utils/rules/systems/assert-limits';
import { DEFAULT_LIMITS, limitOf, systemLimitsOf } from '@/lib/utils/rules/systems/limits';

vi.mock('@/lib/utils/rules/systems/lookup', async (orig) => {
    const actual =
        await orig<typeof import('@/lib/utils/rules/systems/lookup')>();

    return {
        ...actual,
        ruleSystemOf: (rules: Parameters<typeof actual.ruleSystemOf>[0]) =>
            rules.system.key === 'd6pool'
                ? D6POOL_EXTENDED
                : actual.ruleSystemOf(rules),
    };
});

const d20 = { system: { key: 'dnd5e' } };

const d6 = { system: { key: 'd6pool' } };

describe('system limits', () => {
    it('keeps the defaults for a system without its own', () => {
        expect(DEFAULT_LIMITS).toEqual({
            spellRank: { min: 0, max: 9 },
            dc: { min: 5, max: 30 },
            unitLevel: { min: 1, max: 30 },
            actionAmount: { max: 9 },
        });
        expect(systemLimitsOf(d20)).toEqual(DEFAULT_LIMITS);
        expect(systemLimitsOf(undefined)).toEqual(DEFAULT_LIMITS);
    });

    it('lets a field keep its own range until the system has one', () => {
        const place = { min: 1, max: 40 };

        expect(limitOf(d20, 'dc', place)).toEqual(place);
        expect(limitOf(d6, 'dc', place)).toEqual({ min: 1, max: 12 });
        expect(limitOf(d6, 'actionAmount')).toEqual({ min: 1, max: 2 });
    });

    it.each([
        ['spellRank', 4, 0, 3],
        ['dc', 13, 1, 12],
        ['unitLevel', 11, 0, 10],
        ['actionAmount', 3, 1, 2],
    ] as const)('refuses %s %i', (kind, value, min, max) => {
        expect(() => assertWithinSystemLimits(d6, kind, value)).toThrowError(
            expect.objectContaining({
                message: API_ERRORS.LIMIT_EXCEEDED,
                status: 422,
                params: { kind: `errors.limitKinds.${kind}`, min, max },
            })
        );
    });

    it('refuses a tenth rank cast unless the spell itself is of it', () => {
        expect(() => assertCastRank(d20, { castLevel: 10 }, 1)).toThrow();
        expect(() => assertCastRank(d20, { slotKey: 'pay:10' }, 1)).toThrow();
        expect(() => assertCastRank(d20, { slotKey: '10' }, 1)).toThrow();
        expect(() =>
            assertCastRank(d20, { castLevel: 10, slotKey: '10' }, 10)
        ).not.toThrow();
        expect(() =>
            assertCastRank(d20, { castLevel: 9, slotKey: 'pact' }, 1)
        ).not.toThrow();
    });
});
