import { NextResponse } from 'next/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import '@/lib/test/install-systems';
import '@/lib/server/systems/registry';
import { createCharacter } from '@/app/api/campaigns/[id]/characters/create-character';
import { prisma } from '@/lib/db';
import * as apiAuth from '@/lib/utils/api/api-auth';
import { parseRules } from '@/lib/utils/rules/schema';
import { DEFAULT_CHARACTERISTICS } from '@/systems/wfrp/rules/characteristics/keys';

vi.mock('@/lib/utils/api/api-auth', () => ({
    requireAuth: vi.fn(),
    requireCampaignAccess: vi.fn(),
    requireDM: vi.fn(),
}));
vi.mock('@/lib/server/characters/core/input/resolve-character-owner', () => ({
    resolveCharacterOwner: vi.fn(async () => ({ controlledBy: 'owner' })),
}));
vi.mock('@/lib/db', () => {
    const prisma: Record<string, unknown> = {
        character: { create: vi.fn() },
        characterInventory: { create: vi.fn() },
        race: { findFirst: vi.fn() },
        feat: { findMany: vi.fn() },
    };

    prisma.$transaction = (fn: (tx: unknown) => unknown) => fn(prisma);

    return { prisma };
});
vi.mock('@/lib/server/content/write', () => ({
    withCampaignContentWrite: async (
        _id: string,
        fn: (tx: unknown) => unknown
    ) => fn({ $queryRaw: async () => [], $executeRaw: async () => 1 }),
    withCampaignRuntimeWrite: async (
        _id: string,
        fn: (tx: unknown) => unknown
    ) => fn({ $queryRaw: async () => [], $executeRaw: async () => 1 }),
}));

describe('wfrp create never trusts a client talentStats', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        vi.mocked(prisma.race.findFirst).mockResolvedValue(null);
        vi.mocked(prisma.feat.findMany).mockResolvedValue([
            {
                id: 'hale',
                abilities: [
                    {
                        id: 'a1',
                        trigger: { event: 'passive' },
                        effects: [
                            { kind: 'modifyStat', stat: 'wfrpT', flat: 5 },
                        ],
                    },
                ],
            },
        ] as never);
        vi.mocked(prisma.character.create).mockImplementation((async (args: {
            data: object;
        }) => ({ id: 'c', ...args.data })) as never);
    });

    it('the cache is recomputed from the talents', async () => {
        vi.mocked(apiAuth.requireDM).mockResolvedValue({
            userId: 'dm',
            isDM: true,
            campaign: {
                id: 'camp',
                rules: parseRules({ system: { key: 'wfrp' } }),
            },
        } as never);

        const response = (await createCharacter(
            new Request('http://x', {
                method: 'POST',
                body: JSON.stringify({
                    name: 'Hans',
                    type: 'player',
                    controlledBy: 'owner',
                    race: 'Human',
                    level: 1,
                    characteristics: {
                        ...DEFAULT_CHARACTERISTICS,
                        talents: { hale: 1 },
                        talentStats: { charMods: { t: 99 } },
                    },
                }),
            }),
            'camp'
        )) as NextResponse;

        expect(response.status).toBeLessThan(300);

        const { data } = vi.mocked(prisma.character.create).mock.calls[0][0];

        expect(
            (data.characteristics as { talentStats?: unknown }).talentStats
        ).toEqual({ charMods: { t: 5 } });
    });
});
