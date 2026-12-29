import { beforeEach, describe, expect, it, vi } from 'vitest';

import '@/lib/test/install-systems';
import { API_ERRORS } from '@/lib/constants/api-errors';
import { ContentError } from '@/lib/server/content/errors';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import type { Ruleset } from '@/lib/utils/rules/schema';
import { WFRP_RULES } from '@/systems/wfrp/rules/rules-preset';

const update = vi.fn();

vi.mock('@/lib/db', () => ({
    prisma: {
        $transaction: (fn: (t: unknown) => unknown) =>
            fn({ character: { update } }),
    },
}));
vi.mock('@/lib/server/characters/battle-lock', () => ({
    assertNotInActiveBattle: vi.fn(),
}));
vi.mock('@/lib/server/characters/lock', () => ({
    lockCharacters: vi.fn(async () => new Map()),
}));
vi.mock('@/lib/server/characters/log', () => ({ writeCharacterLog: vi.fn() }));
vi.mock('@/lib/server/campaigns/lock', () => ({
    lockCampaignRow: vi.fn(),
}));
vi.mock('@/lib/server/characters/payment-guard', () => ({
    assertSamePayment: vi.fn(),
}));
vi.mock('@/lib/server/characters/participant', () => ({
    buildCharacterParticipant: vi.fn(async () => ({
        participant: { combatStats: { maxHp: 12 } },
    })),
}));

const { editResourcesFor } = await import('../resources-handler');

const { assertNotInActiveBattle } = await import(
    '@/lib/server/characters/battle-lock'
);

const { lockCharacters } = await import('@/lib/server/characters/lock');

const { assertSamePayment } = await import(
    '@/lib/server/characters/payment-guard'
);

const { lockCampaignRow } = await import('@/lib/server/campaigns/lock');

const gate = (rules: Ruleset) =>
    ({
        access: {
            userId: 'u',
            isDM: true,
            campaign: {
                maxLevel: 20,
                rules: {
                    ...rules,
                    outOfCombat: {
                        ...rules.outOfCombat,
                        persistResources: true,
                    },
                },
            },
        },
        character: { id: 'c1', campaignId: 'camp', resources: { hp: 4 } },
    }) as never;

const TEMP = [
    { tempHp: 5 },
    { hpChange: { kind: 'temp', amount: 5 } },
] as const;

describe('editResourcesFor temporary hit points', () => {
    beforeEach(() => update.mockClear());

    it.each(TEMP)('a base without them answers 400 to %j', async (body) => {
        await expect(
            editResourcesFor(gate(WFRP_RULES), body)
        ).rejects.toMatchObject({
            status: 400,
            message: API_ERRORS.TEMP_HP_UNSUPPORTED,
        });
        expect(update).not.toHaveBeenCalled();
    });

    it('damage and healing still work there', async () => {
        const out = await editResourcesFor(gate(WFRP_RULES), {
            hpChange: { kind: 'damage', amount: 1 },
        });

        expect(out.resources).toMatchObject({ hp: 3 });
    });

    it.each(TEMP)('d20 and the bare base keep %j', async (body) => {
        for (const rules of [
            DEFAULT_RULES,
            { ...DEFAULT_RULES, system: { key: 'd20' } },
        ]) {
            const out = await editResourcesFor(gate(rules), body);

            expect(out.resources).toMatchObject({ tempHp: 5 });
        }
    });
});

describe('editResourcesFor and a starting battle', () => {
    it('asks about the battle after the sheet is locked, on the same transaction', async () => {
        vi.mocked(assertNotInActiveBattle).mockClear();

        await editResourcesFor(gate(DEFAULT_RULES), { tempHp: 1 });

        const [locked] = vi
            .mocked(lockCharacters)
            .mock.invocationCallOrder.slice(-1);

        const [asked] = vi.mocked(assertNotInActiveBattle).mock
            .invocationCallOrder;

        expect(asked).toBeGreaterThan(locked);
        expect(assertNotInActiveBattle).toHaveBeenCalledWith(
            'camp',
            ['c1'],
            undefined,
            { character: { update } }
        );
    });
});

describe('editResourcesFor and a switched payment', () => {
    beforeEach(() => vi.clearAllMocks());

    it('409 for an edit of the reserve, nothing is written', async () => {
        vi.mocked(assertSamePayment).mockRejectedValueOnce(
            new ContentError(API_ERRORS.MAGIC_POOL_CHANGED, 409)
        );

        await expect(
            editResourcesFor(gate(DEFAULT_RULES), { slotsSpent: {} })
        ).rejects.toMatchObject({
            status: 409,
            message: API_ERRORS.MAGIC_POOL_CHANGED,
        });
        expect(update).not.toHaveBeenCalled();

        const [campaign] = vi.mocked(lockCampaignRow).mock.invocationCallOrder;

        const [heroes] = vi.mocked(lockCharacters).mock.invocationCallOrder;

        const [asked] = vi.mocked(assertSamePayment).mock.invocationCallOrder;

        expect(campaign).toBeLessThan(heroes);
        expect(asked).toBeGreaterThan(heroes);
    });

    it('an edit of health reads no payment', async () => {
        await editResourcesFor(gate(DEFAULT_RULES), { hp: 3 });

        expect(assertSamePayment).not.toHaveBeenCalled();
        expect(lockCampaignRow).not.toHaveBeenCalled();
    });
});
