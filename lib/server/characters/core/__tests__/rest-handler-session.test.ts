import { beforeEach, describe, expect, it, vi } from 'vitest';

import '@/lib/test/install-systems';
import { API_ERRORS } from '@/lib/constants/api-errors';
import { CharacterLogKind } from '@/lib/constants/characters/log';
import { ContentError } from '@/lib/server/content/errors';
import { applyRest } from '@/lib/utils/characters/resources/rest';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import { ruleSystemOf } from '@/lib/utils/rules/systems';
import { WFRP_RULES } from '@/systems/wfrp/rules/rules-preset';

const writeCharacterLog = vi.fn();

const assertNotInActiveBattle = vi.fn();

const write = vi.fn(async () => 1);

const findMany = vi.fn();

const queryRaw = vi.fn(async (): Promise<unknown[]> => []);

const tx = { $queryRaw: queryRaw, $executeRaw: write };

vi.mock('@/lib/db', () => ({
    prisma: {
        character: { findMany },
        $transaction: (fn: (t: unknown) => unknown) => fn(tx),
    },
}));
vi.mock('@/lib/server/campaigns/game-clock', () => ({
    advanceGameClock: vi.fn(async () => 0),
    publishGameClock: vi.fn(),
    restMinutesOf: () => 0,
}));
vi.mock('@/lib/server/characters/battle-lock', () => ({
    assertNotInActiveBattle: (...a: unknown[]) => assertNotInActiveBattle(...a),
}));
vi.mock('@/lib/server/campaigns/lock', () => ({
    lockCampaignRow: vi.fn(),
}));
vi.mock('@/lib/server/characters/payment-guard', () => ({
    assertSamePayment: vi.fn(),
}));
vi.mock('@/lib/server/characters/log', () => ({
    writeCharacterLog: (...a: unknown[]) => writeCharacterLog(...a),
}));

const { restParty } = await import('../rest-handler');

const access = (rules: unknown) =>
    ({ userId: 'u', campaign: { id: 'camp', rules } }) as never;

const persist = (rules: typeof DEFAULT_RULES) => ({
    ...rules,
    outOfCombat: { ...rules.outOfCombat, persistResources: true },
});

const body = { kind: 'session' as const, characterIds: ['c1'] };

describe('restParty session', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        findMany.mockResolvedValue([
            {
                id: 'c1',
                classes: [],
                resources: { fortune: 0, hp: 2 },
                characteristics: { fate: 3 },
            },
        ]);
    });

    it('d20 system is 409 and nothing is logged', async () => {
        await expect(
            restParty(access(persist(DEFAULT_RULES)), body)
        ).rejects.toMatchObject({
            status: 409,
            message: API_ERRORS.REST_KIND_UNSUPPORTED,
        });
        expect(writeCharacterLog).not.toHaveBeenCalled();
    });

    it.each(['short', 'long', 'close'] as const)(
        'a system without rest kinds refuses %s',
        async (kind) => {
            await expect(
                restParty(access(persist(WFRP_RULES)), { ...body, kind })
            ).rejects.toMatchObject({
                status: 409,
                message: API_ERRORS.REST_KIND_UNSUPPORTED,
            });
            expect(findMany).not.toHaveBeenCalled();
            expect(write).not.toHaveBeenCalled();
        }
    );

    it('wfrp restores fortune to fate and logs SESSION', async () => {
        const out = await restParty(access(persist(WFRP_RULES)), body);

        expect(out.characters).toEqual([
            { id: 'c1', resources: { hp: 2, fortune: 3 } },
        ]);
        expect(writeCharacterLog.mock.calls[0][1]).toEqual([
            expect.objectContaining({
                kind: CharacterLogKind.SESSION,
                data: {},
                characterId: 'c1',
            }),
        ]);
    });

    it('wfrp has no rests, so uses counted per rest return with the session', async () => {
        findMany.mockResolvedValue([
            {
                id: 'c1',
                classes: [],
                resources: {
                    fortune: 0,
                    charges: {
                        'feat:long': { used: 1, rest: 'long' },
                        'feat:short': { used: 2, rest: 'short' },
                        'pool:item:wand': { used: 3, rest: null },
                    },
                },
                characteristics: { fate: 3 },
            },
        ]);

        const out = await restParty(access(persist(WFRP_RULES)), body);

        expect(out.characters[0].resources).toEqual({
            fortune: 3,
            charges: { 'pool:item:wand': { used: 3, rest: null } },
        });
    });

    it('counts from the locked hero, not from the one read before the lock', async () => {
        queryRaw.mockResolvedValueOnce([
            {
                id: 'c1',
                resources: { fortune: 0, hp: 5 },
                experience: 0,
                characteristics: { fate: 4 },
                sheetEffects: [],
            },
        ]);

        const out = await restParty(access(persist(WFRP_RULES)), body);

        expect(out.characters).toEqual([
            { id: 'c1', resources: { hp: 5, fortune: 4 } },
        ]);
    });

    it('wfrp during an active battle propagates the lock error', async () => {
        assertNotInActiveBattle.mockRejectedValueOnce(
            new ContentError(API_ERRORS.CHARACTER_IN_BATTLE, 409)
        );

        await expect(
            restParty(access(persist(WFRP_RULES)), body)
        ).rejects.toMatchObject({ message: API_ERRORS.CHARACTER_IN_BATTLE });
        expect(write).not.toHaveBeenCalled();
    });

    it('short rest keeps fortune', () => {
        expect(
            applyRest(
                'short',
                { fortune: 2, hp: 1 },
                {
                    rest: ruleSystemOf(DEFAULT_RULES).rest,
                    rules: DEFAULT_RULES,
                    classes: [],
                }
            )
        ).toMatchObject({ fortune: 2 });
    });
});
