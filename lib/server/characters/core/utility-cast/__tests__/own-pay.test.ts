import { beforeEach, describe, expect, it, vi } from 'vitest';

import '@/lib/test/install-systems';
import { d6OwnPay, d6poolWith } from '@/lib/__tests__/fixtures/d6pool/extended';
import { API_ERRORS } from '@/lib/constants/api-errors';
import { castUtilityFor } from '@/lib/server/characters/core/utility-cast/handler';
import { createMockParticipant } from '@/lib/utils/battle/__tests__/fixtures/mock-participant';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';

vi.mock('@/lib/utils/rules/systems/lookup', async (importOriginal) => ({
    ...(await importOriginal<object>()),
    ruleSystemOf: () => d6poolWith({ magic: { ownPay: d6OwnPay } }),
}));

vi.mock('@/lib/server/systems/lookup', async (importOriginal) => ({
    ...(await importOriginal<object>()),
    systemServerOf: () => ({}),
}));

const update = vi.fn();

const spellFindFirst = vi.fn();

vi.mock('@/lib/db', () => ({
    prisma: {
        spell: { findFirst: (...a: unknown[]) => spellFindFirst(...a) },
        $transaction: (fn: (t: unknown) => unknown) =>
            fn({ character: { update } }),
    },
}));

const locked = vi.fn();

vi.mock('@/lib/server/characters/lock', () => ({
    lockCharacters: async () => new Map([['c', { resources: locked() }]]),
}));

vi.mock('@/lib/server/campaigns/lock', () => ({ lockCampaignRow: vi.fn() }));

vi.mock('@/lib/server/characters/payment-guard', () => ({
    assertSamePayment: vi.fn(),
}));

vi.mock('@/lib/server/characters/battle-lock', () => ({
    assertNotInActiveBattle: vi.fn(),
}));

vi.mock('@/lib/server/characters/log', () => ({ writeCharacterLog: vi.fn() }));

const built = vi.fn();

vi.mock('@/lib/server/characters/participant', () => ({
    buildCharacterParticipant: async () => ({ participant: built() }),
}));

/** A hero without a single slot, with two points of the base's own pool */
const caster = (layered = false) => {
    const p = createMockParticipant();

    return {
        ...p,
        spellcasting: {
            ...p.spellcasting,
            knownSpells: ['edge-bolt'],
            spellSlots: {},
            ...(layered && {
                layer: {
                    pay: 'mana' as const,
                    shortfall: 'refuse' as const,
                    prices: [2],
                },
            }),
        },
        battleData: {
            ...p.battleData,
            pools: {
                edge: { label: 'edge', max: 2, rest: 'long' as const },
            },
        },
    };
};

const cast = (persistResources = true) =>
    castUtilityFor(
        {
            access: {
                userId: 'u',
                isDM: false,
                campaign: {
                    rules: {
                        ...DEFAULT_RULES,
                        outOfCombat: {
                            ...DEFAULT_RULES.outOfCombat,
                            persistResources,
                        },
                    },
                    maxLevel: 20,
                },
            },
            character: {
                id: 'c',
                name: 'Hero',
                campaignId: 'camp',
                resources: {},
            },
        } as never,
        { spellId: 'edge-bolt' }
    );

describe('a spell the base pays for itself, cast from the sheet', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        locked.mockReturnValue({});
        built.mockReturnValue(caster());
        spellFindFirst.mockResolvedValue({
            id: 'edge-bolt',
            name: 'Edge bolt',
            level: 1,
            groupId: null,
            icon: null,
            fx: null,
            ingredients: null,
            componentFlags: null,
            executionMode: 'utility',
        });
    });

    it.each([false, true])(
        'stores the point it took, campaign payment: %s',
        async (layered) => {
            built.mockReturnValue(caster(layered));
            locked.mockReturnValue({ charges: { edge: { used: 1, rest: 'long' } } });

            const { resources } = await cast();

            expect(resources.charges).toEqual({
                edge: { used: 2, rest: 'long' },
            });
            expect(update).toHaveBeenCalledWith({
                where: { id: 'c' },
                data: { resources },
            });
        }
    );

    it('refuses when the sheet no longer holds the point', async () => {
        locked.mockReturnValue({ charges: { edge: { used: 2, rest: 'long' } } });

        await expect(cast()).rejects.toMatchObject({
            message: API_ERRORS.MAGIC_POOL_CHANGED,
            status: 409,
        });
        expect(update).not.toHaveBeenCalled();
    });

    it('stores nothing where the campaign keeps no spend', async () => {
        await cast(false);

        expect(update).not.toHaveBeenCalled();
    });
});
