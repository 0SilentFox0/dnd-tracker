import { beforeEach, describe, expect, it, vi } from 'vitest';

import '@/lib/test/install-systems';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';

const m = vi.hoisted(() => ({
    advanceGameClock: vi.fn(),
    publishGameClock: vi.fn(),
    update: vi.fn(),
    findMany: vi.fn(),
}));

const tx = { character: { update: m.update }, $queryRaw: vi.fn(async () => []) };

vi.mock('@/lib/db', () => ({
    prisma: {
        character: { findMany: m.findMany },
        $transaction: (fn: (t: unknown) => unknown) => fn(tx),
    },
}));
vi.mock('@/lib/server/characters/core/campaign-has-rest-abilities', () => ({
    campaignHasRestAbilities: vi.fn(async () => false),
}));
vi.mock('@/lib/server/characters/battle-lock', () => ({
    assertNotInActiveBattle: vi.fn(),
}));
vi.mock('@/lib/server/characters/participant', () => ({
    buildCharacterParticipant: vi.fn(async () => ({
        participant: {
            basicInfo: { sourceId: 'c1' },
            combatStats: { maxHp: 10 },
            battleData: { resolvedAbilities: [] },
        },
    })),
}));
vi.mock('@/lib/server/characters/log', () => ({ writeCharacterLog: vi.fn() }));
vi.mock('@/lib/server/campaigns/game-clock', async (orig) => ({
    ...(await orig<object>()),
    advanceGameClock: m.advanceGameClock,
    publishGameClock: m.publishGameClock,
}));

const { restParty } = await import('../rest-handler');

const access = {
    userId: 'u',
    campaign: {
        id: 'camp',
        rules: {
            ...DEFAULT_RULES,
            outOfCombat: { ...DEFAULT_RULES.outOfCombat, persistResources: true },
        },
    },
} as never;

describe('restParty game clock', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        m.findMany.mockResolvedValue([
            { id: 'c1', classes: [], resources: {}, characteristics: {} },
        ]);
        m.advanceGameClock.mockImplementation(async (_tx, _id, mins) => mins);
    });

    it.each([
        ['short', 60],
        ['long', 480],
        ['close', 0],
    ] as const)('%s advances the clock by %i', async (kind, minutes) => {
        const out = await restParty(access, { kind, characterIds: ['c1'] });

        expect(m.advanceGameClock).toHaveBeenCalledWith(tx, 'camp', minutes);
        expect(out.gameMinutes).toBe(minutes);
        expect(m.publishGameClock).toHaveBeenCalledTimes(minutes ? 1 : 0);
    });
});
