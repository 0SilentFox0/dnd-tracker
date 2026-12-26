import { NextResponse } from 'next/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import '@/lib/test/install-systems';
import '@/lib/server/systems/registry';
import { patchCharacter } from '@/app/api/campaigns/[id]/characters/[characterId]/patch-character';
import { prisma } from '@/lib/db';
import * as apiAuth from '@/lib/utils/api/api-auth';
import { parseRules } from '@/lib/utils/rules/schema';
import { woundsMax } from '@/systems/wfrp/rules/characteristics/derive';
import {
    type Characteristics,
    DEFAULT_CHARACTERISTICS,
} from '@/systems/wfrp/rules/characteristics/keys';

vi.mock('@/lib/utils/api/api-auth', () => ({
    requireAuth: vi.fn(),
    requireCampaignAccess: vi.fn(),
    requireDM: vi.fn(),
}));
vi.mock('@/lib/server/characters/core/input/resolve-character-owner', () => ({
    resolveCharacterOwner: vi.fn(async () => ({ controlledBy: 'owner' })),
}));
vi.mock('@/lib/server/characters/lock', () => ({
    lockCharacters: vi.fn(async () => new Map()),
}));
vi.mock('@/lib/supabase/storage/avatar-storage', () => ({
    resolveAvatarForPersistence: vi.fn(async (a: string | undefined) => ({
        ok: true,
        avatar: a,
    })),
}));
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
vi.mock('@/lib/db', () => ({
    prisma: {
        character: { findUnique: vi.fn(), update: vi.fn() },
        feat: { findMany: vi.fn() },
        race: { findFirst: vi.fn() },
        $queryRaw: vi.fn(async () => []),
        $transaction: vi.fn(),
    },
}));

const hale = {
    id: 'hale',
    abilities: [
        {
            id: 'a1',
            trigger: { event: 'passive' },
            effects: [{ kind: 'modifyStat', stat: 'wfrpT', flat: 5 }],
        },
    ],
};

const base: Characteristics = {
    ...DEFAULT_CHARACTERISTICS,
    base: { ...DEFAULT_CHARACTERISTICS.base, t: 35 },
};

const patch = (characteristics: object) =>
    patchCharacter(
        new Request('http://x', {
            method: 'PATCH',
            body: JSON.stringify({ characteristics }),
        }),
        'camp',
        'ch'
    ) as Promise<NextResponse>;

const written = () =>
    vi.mocked(prisma.character.update).mock.calls[0][0].data
        .characteristics as Characteristics;

describe('DM PATCH recomputes the talentStats cache', () => {
    const stored = (c: Characteristics) => {
        const row = {
            id: 'ch',
            campaignId: 'camp',
            controlledBy: 'owner',
            level: 1,
            race: 'Human',
            type: 'player',
            avatar: null,
            characteristics: c,
        };

        vi.mocked(prisma.character.findUnique).mockResolvedValue(row as never);
        vi.mocked(prisma.feat.findMany).mockResolvedValue([hale] as never);
    };

    beforeEach(() => {
        vi.clearAllMocks();
        vi.mocked(prisma.$transaction).mockImplementation(((
            fn: (tx: unknown) => unknown
        ) => fn(prisma)) as never);
        vi.mocked(apiAuth.requireCampaignAccess).mockResolvedValue({
            userId: 'dm',
            isDM: true,
            campaign: {
                id: 'camp',
                maxLevel: 20,
                allowPlayerEdit: true,
                rules: parseRules({ system: { key: 'wfrp' } }),
            },
        } as never);
        vi.mocked(prisma.character.update).mockImplementation((async (args: {
            data: object;
        }) => ({ id: 'ch', ...args.data })) as never);
    });

    it('adding hale-constitution grows the cache and Wounds, even if the client sends a stale cache', async () => {
        stored(base);

        expect(
            (await patch({ ...base, talents: { hale: 1 }, talentStats: undefined }))
                .status
        ).toBe(200);

        expect(written().talentStats).toEqual({ charMods: { t: 5 } });
        expect(woundsMax(written())).toBeGreaterThan(woundsMax(base));
    });

    it('removing it drops the cache even if the client keeps sending it', async () => {
        const withTalent: Characteristics = {
            ...base,
            talents: { hale: 1 },
            talentStats: { charMods: { t: 5 } },
        };

        stored(withTalent);

        await patch({ ...withTalent, talents: {} });

        expect(written().talentStats).toBeUndefined();
        expect(woundsMax(written())).toBe(woundsMax(base));
    });
});
