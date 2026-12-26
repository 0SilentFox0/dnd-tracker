import { NextResponse } from 'next/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { createCharacter } from '@/app/api/campaigns/[id]/characters/create-character';
import { prisma } from '@/lib/db';
import * as apiAuth from '@/lib/utils/api/api-auth';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import { packSpellSlots } from '@/lib/utils/templates/__tests__/fixtures/heroes-pack';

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
    };

    prisma.$transaction = (fn: (tx: unknown) => unknown) => fn(prisma);

    return { prisma };
});

const create = async (level: number) => {
    const body = {
        name: 'Ліра',
        type: 'player',
        controlledBy: 'owner',
        class: 'Wizard',
        race: 'Маги',
        level,
    };

    return createCharacter(
        new Request('http://x', { method: 'POST', body: JSON.stringify(body) }),
        'camp'
    ) as Promise<NextResponse>;
};

const slots = () =>
    (
        vi.mocked(prisma.character.create).mock.calls[0][0].data as unknown as {
            spellSlots: Record<string, { max: number }>;
        }
    ).spellSlots;

describe('створення персонажа: слоти за прогресією раси', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        vi.mocked(apiAuth.requireDM).mockResolvedValue({
            userId: 'dm',
            isDM: true,
            campaign: { id: 'camp', rules: DEFAULT_RULES },
        } as never);
        vi.mocked(prisma.character.create).mockImplementation((async (args: {
            data: object;
        }) => ({ id: 'c', ...args.data })) as never);
    });

    it('рівень 9 раси бібліотеки: 4/3/3/2/1', async () => {
        vi.mocked(prisma.race.findFirst).mockResolvedValue({
            spellSlotProgression: packSpellSlots('humans'),
        } as never);

        await create(9);

        expect(
            Object.fromEntries(
                Object.entries(slots()).map(([k, v]) => [k, v.max])
            )
        ).toEqual({ '1': 4, '2': 3, '3': 3, '4': 2, '5': 1 });
    });

    it('раса без прогресії — таблиця персонажів', async () => {
        vi.mocked(prisma.race.findFirst).mockResolvedValue(null);

        await create(1);

        expect(slots()).toEqual({ '1': { max: 2, current: 2 } });
    });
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
