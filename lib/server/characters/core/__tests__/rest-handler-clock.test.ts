import { beforeEach, describe, expect, it, vi } from 'vitest';

import '@/lib/test/install-systems';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';

const m = vi.hoisted(() => ({
    advanceGameClock: vi.fn(),
    publishGameClock: vi.fn(),
    findMany: vi.fn(),
}));

const tx = {
    $queryRaw: vi.fn(async () => []),
    $executeRaw: vi.fn(async () => 1),
};

vi.mock('@/lib/db', () => ({
    prisma: {
        character: { findMany: m.findMany },
        $transaction: (fn: (t: unknown) => unknown) => fn(tx),
    },
}));
vi.mock('@/lib/server/characters/battle-lock', () => ({
    assertNotInActiveBattle: vi.fn(),
}));
vi.mock('../rest-party', () => ({
    buildRestingParty: vi.fn(async () => ({ members: [], classesById: {} })),
}));
vi.mock('@/lib/server/characters/log', () => ({ writeCharacterLog: vi.fn() }));
vi.mock('@/lib/server/campaigns/game-clock', async (orig) => ({
    ...(await orig<object>()),
    advanceGameClock: m.advanceGameClock,
    publishGameClock: m.publishGameClock,
}));

const { restParty } = await import('../rest-handler');

const { runContentEffects, runContentWriteContext } = await import(
    '@/lib/server/content/write-context'
);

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

    it('inside a campaign write the clock is announced after the commit', async () => {
        const effects: Array<() => void | Promise<void>> = [];

        const run = () =>
            runContentWriteContext(
                'camp',
                {
                    ...tx,
                    character: { findMany: m.findMany },
                },
                () => restParty(access, { kind: 'long', characterIds: ['c1'] }),
                effects
            );

        await run();
        expect(m.publishGameClock).not.toHaveBeenCalled();

        await runContentEffects(effects);
        expect(m.publishGameClock).toHaveBeenCalledTimes(1);
        expect(m.publishGameClock).toHaveBeenCalledWith('camp', 480);
    });
});
