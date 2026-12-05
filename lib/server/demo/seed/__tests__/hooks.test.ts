import { beforeEach, describe, expect, it, vi } from 'vitest';

import '@/lib/test/install-systems';
import { demoSeedHooks } from '@/lib/server/demo/seed/hooks';

const h = vi.hoisted(() => {
    const calls: string[] = [];

    return {
        calls,
        update: vi.fn(),
        demoSeeds: undefined as unknown,
        hook: {
            ownedTables: ['owned'],
            reset: vi.fn(async () => void calls.push('reset')),
            seed: vi.fn(async () => void calls.push('seed')),
        },
    };
});

const { calls, hook } = h;

vi.mock('@/lib/server/systems/registry', async (importOriginal) => ({
    ...(await importOriginal<object>()),
    systemServerOf: () => ({ demoSeeds: h.demoSeeds }),
}));
vi.mock('@/lib/db', () => ({
    prisma: {
        campaign: { update: h.update },
        $transaction: (fn: (tx: object) => Promise<void>) => fn(
                new Proxy(
                    {},
                    { get: () => ({ deleteMany: vi.fn() }) }
                )
            ),
    },
}));
vi.mock('@/lib/server/demo/seed/libraries', () => ({
    copySrdLibraries: vi.fn(async () => ({ bundle: {}, idMap: new Map() })),
}));
vi.mock('@/lib/server/demo/seed/world', () => ({
    seedWorld: vi.fn(async () => void h.calls.push('world')),
}));
vi.mock('@/lib/server/demo/seed/extras', () => ({
    seedExtras: vi.fn(async () => void h.calls.push('extras')),
}));
vi.mock('@/lib/server/demo/seed/battles', () => ({ seedBattles: vi.fn() }));
vi.mock('@/lib/server/demo/seed/scenario', () => ({ seedScenario: vi.fn() }));

describe('demo seed module hooks', () => {
    beforeEach(() => {
        calls.length = 0;
        hook.reset.mockClear();
        hook.seed.mockClear();
    });

    it('resolves the hooks of the demo composition', () => {
        h.demoSeeds = [hook];
        expect(demoSeedHooks()).toEqual([hook]);
        h.demoSeeds = undefined;
        expect(demoSeedHooks()).toEqual([]);
    });

    it('calls reset before the core seed and seed after it, with campaign and ids', async () => {
        h.demoSeeds = [hook];

        const { buildDemoCampaign } = await import('@/lib/server/demo/seed/build');

        await buildDemoCampaign({ campaignId: 'c1', userId: 'u1' });

        expect(calls).toEqual(['reset', 'world', 'extras', 'seed']);
        expect(hook.seed).toHaveBeenCalledWith(
            expect.anything(),
            expect.objectContaining({ campaignId: 'c1' })
        );
    });

    it('calls nothing when the composition has no hooks', async () => {
        h.demoSeeds = undefined;

        const { buildDemoCampaign } = await import('@/lib/server/demo/seed/build');

        await buildDemoCampaign({ campaignId: 'c1', userId: 'u1' });

        expect(calls).toEqual(['world', 'extras']);
    });

    it('restores the demo name, description, credits and locale on every build', async () => {
        h.demoSeeds = undefined;
        h.update.mockClear();

        const { buildDemoCampaign } = await import('@/lib/server/demo/seed/build');

        const { DEMO_CAMPAIGN } = await import('@/data/example-demo-content');

        await buildDemoCampaign({ campaignId: 'c1', userId: 'u1' });

        expect(h.update).toHaveBeenCalledWith({
            where: { id: 'c1' },
            data: expect.objectContaining({
                name: DEMO_CAMPAIGN.name,
                description: DEMO_CAMPAIGN.description,
                credits: DEMO_CAMPAIGN.credits,
                locale: 'en',
            }),
        });
    });
});
