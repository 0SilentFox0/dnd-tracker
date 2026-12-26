import { NextResponse } from 'next/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';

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

const create = async (system: object, extra: object = {}) => {
    vi.mocked(apiAuth.requireDM).mockResolvedValue({
        userId: 'dm',
        isDM: true,
        campaign: { id: 'camp', rules: parseRules({ system }) },
    } as never);

    const body = {
        name: 'Ліра',
        type: 'player',
        controlledBy: 'owner',
        class: 'Wizard',
        race: 'Маги',
        level: 1,
        morale: 2,
        ...extra,
    };

    await (createCharacter(
        new Request('http://x', { method: 'POST', body: JSON.stringify(body) }),
        'camp'
    ) as Promise<NextResponse>);

    return vi.mocked(prisma.character.create).mock.calls[0][0].data
        .characteristics as { ext?: { morale?: { value?: number } } } | null;
};

describe('створення персонажа: мораль', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        vi.mocked(prisma.race.findFirst).mockResolvedValue(null);
        vi.mocked(prisma.character.create).mockImplementation((async (args: {
            data: object;
        }) => ({ id: 'c', ...args.data })) as never);
    });

    it('у d20 власне значення пишеться туди, де тримав його модуль', async () => {
        const c = await create({ key: 'd20' });

        expect(c?.ext?.morale?.value).toBe(2);
    });

    it('база без цієї колонки ігнорує мораль', async () => {
        const c = await create(
            { key: 'wfrp' },
            { characteristics: DEFAULT_CHARACTERISTICS }
        );

        expect(c?.ext?.morale).toBeUndefined();
    });
});
