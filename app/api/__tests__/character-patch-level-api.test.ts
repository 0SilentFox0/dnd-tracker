import { NextResponse } from 'next/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import * as mod from '@/app/api/campaigns/[id]/characters/[characterId]/route';
import { prisma } from '@/lib/db';
import { lockCharacters } from '@/lib/server/characters/lock';
import { notifyCharacterOwners } from '@/lib/server/notifications/notify';
import * as apiAuth from '@/lib/utils/api/api-auth';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import { packSpellSlots } from '@/lib/utils/templates/__tests__/fixtures/heroes-pack';

vi.mock('@/lib/server/notifications/notify', () => ({
    notifyCharacterOwners: vi.fn().mockResolvedValue(0),
}));
vi.mock('@/lib/server/characters/lock', () => ({
    lockCharacters: vi.fn(
        async (_tx: unknown, ids: string[]) =>
            new Map(
                ids.map((id) => [
                    id,
                    { id, resources: {}, experience: 0, characteristics: null },
                ])
            )
    ),
}));
vi.mock('@/lib/utils/api/api-auth', () => ({
    requireAuth: vi.fn(),
    requireCampaignAccess: vi.fn(),
    requireDM: vi.fn(),
}));
vi.mock('@/lib/db', () => ({
    prisma: {
        character: { findUnique: vi.fn(), update: vi.fn() },
        campaign: { findUnique: vi.fn() },
        race: { findFirst: vi.fn() },
        $transaction: vi.fn(async (fn: (tx: unknown) => unknown) => fn(prisma)),
    },
}));

const access = (role: 'dm' | 'player', maxLevel = 20) =>
    ({
        userId: role === 'dm' ? 'dm' : 'owner',
        isDM: role === 'dm',
        campaign: {
            id: 'camp',
            rules: DEFAULT_RULES,
            maxLevel,
            allowPlayerEdit: true,
            members: [{ userId: role === 'dm' ? 'dm' : 'owner', role }],
        },
    }) as never;

const CHARACTER = {
    id: 'ch',
    campaignId: 'camp',
    controlledBy: 'owner',
    type: 'player',
    race: 'Ельф',
    level: 3,
    seenLevel: 3,
    strength: 10,
    dexterity: 10,
    constitution: 10,
    intelligence: 10,
    wisdom: 10,
    charisma: 10,
    spellSlots: { '1': { max: 3, current: 1 } },
    immunities: [],
};

const patch = async (body: unknown) => {
    return mod.PATCH(
        new Request('http://x', {
            method: 'PATCH',
            body: JSON.stringify(body),
        }),
        { params: Promise.resolve({ id: 'camp', characterId: 'ch' }) }
    ) as Promise<NextResponse>;
};

const written = () =>
    vi.mocked(prisma.character.update).mock.calls[0][0].data as Record<
        string,
        unknown
    >;

const random = vi.spyOn(Math, 'random');

describe('PATCH персонажа: рівень і слоти', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        random.mockReturnValue(0);
        vi.mocked(lockCharacters).mockImplementation(
            async (_tx, ids) =>
                new Map(
                    ids.map((id) => [
                        id,
                        {
                            id,
                            resources: {},
                            experience: 0,
                            inspiration: false,
                            characteristics: null,
                        },
                    ])
                )
        );
        vi.mocked(prisma.character.findUnique).mockResolvedValue(
            CHARACTER as never
        );
        vi.mocked(prisma.campaign.findUnique).mockResolvedValue({
            allowPlayerEdit: true,
        } as never);
        vi.mocked(prisma.race.findFirst).mockResolvedValue({
            spellSlotProgression: [
                { level: 1, slots: 4 },
                { level: 2, slots: 3 },
                { level: 3, slots: 3 },
            ],
        } as never);
        vi.mocked(prisma.character.update).mockImplementation(((args: {
            data: object;
        }) => Promise.resolve(args.data)) as never);
    });

    afterEach(() => random.mockReset());

    it('гравець не змінює рівень; раса не читається', async () => {
        vi.mocked(apiAuth.requireCampaignAccess).mockResolvedValue(
            access('player')
        );

        const res = await patch({ level: 6, name: 'Нове' });

        expect(res.status).toBe(200);
        expect(written()).toMatchObject({ level: 3, name: 'Нове' });
        expect(written().spellSlots).toBeUndefined();
        expect(prisma.race.findFirst).not.toHaveBeenCalled();
    });

    it('ДМ підвищує рівень — сповіщення про рівень', async () => {
        vi.mocked(apiAuth.requireCampaignAccess).mockResolvedValue(
            access('dm')
        );

        await patch({ level: 5 });

        expect(notifyCharacterOwners).toHaveBeenCalledWith({
            campaignId: 'camp',
            actorUserId: 'dm',
            events: [{ characterId: 'ch', type: 'level', refId: 'ch:5' }],
        });
    });

    it('ДМ додає заклинання — сповіщення лише про нове', async () => {
        vi.mocked(apiAuth.requireCampaignAccess).mockResolvedValue(
            access('dm')
        );
        vi.mocked(prisma.character.findUnique).mockResolvedValue({
            ...CHARACTER,
            knownSpells: ['s1'],
        } as never);

        await patch({ knownSpells: ['s1', 's2'] });

        expect(notifyCharacterOwners).toHaveBeenCalledWith({
            campaignId: 'camp',
            actorUserId: 'dm',
            events: [{ characterId: 'ch', type: 'spell', refId: 's2' }],
        });
    });

    it('зливає статблок зі свіжим characteristics під row-lock', async () => {
        vi.mocked(apiAuth.requireCampaignAccess).mockResolvedValue(
            access('dm')
        );
        vi.mocked(prisma.character.findUnique)
            .mockResolvedValueOnce(CHARACTER as never)
            .mockResolvedValue(CHARACTER as never);
        vi.mocked(lockCharacters).mockResolvedValue(
            new Map([
                [
                    'ch',
                    {
                        id: 'ch',
                        resources: {},
                        experience: 0,
                        inspiration: false,
                        characteristics: {
                            strength: 10,
                            intelligence: 22,
                            houseRule: 'keep',
                        },
                    },
                ],
            ])
        );

        const res = await patch({ dexterity: 12 });

        expect(res.status).toBe(200);
        expect(written().characteristics).toMatchObject({
            strength: 10,
            dexterity: 12,
            intelligence: 22,
            houseRule: 'keep',
        });
        expect(prisma.character.findUnique).not.toHaveBeenCalledWith({
            where: { id: 'ch' },
            select: { characteristics: true },
        });
    });

    it('повертає 404, якщо персонаж зник до row-lock', async () => {
        vi.mocked(apiAuth.requireCampaignAccess).mockResolvedValue(
            access('dm')
        );
        vi.mocked(prisma.character.findUnique).mockResolvedValue(
            CHARACTER as never
        );
        vi.mocked(lockCharacters).mockResolvedValue(new Map());

        const res = await patch({ dexterity: 12 });

        expect(res.status).toBe(404);
        expect(prisma.character.update).not.toHaveBeenCalled();
    });

    it('гравець правит свого героя — виклик без подій і з його userId', async () => {
        vi.mocked(apiAuth.requireCampaignAccess).mockResolvedValue(
            access('player')
        );

        await patch({ name: 'Нове' });

        expect(notifyCharacterOwners).toHaveBeenCalledWith({
            campaignId: 'camp',
            actorUserId: 'owner',
            events: [],
        });
    });

    it('ДМ: рівень понад maxLevel — 422 без запису', async () => {
        vi.mocked(apiAuth.requireCampaignAccess).mockResolvedValue(
            access('dm', 3)
        );

        const res = await patch({ level: 4 });

        expect(res.status).toBe(422);
        expect(prisma.character.update).not.toHaveBeenCalled();
    });

    it('ДМ: без зміни рівня слоти не перераховуються; ручна правка слотів проходить як є', async () => {
        vi.mocked(apiAuth.requireCampaignAccess).mockResolvedValue(
            access('dm')
        );

        await patch({ level: 3, name: 'x' });
        expect(written().spellSlots).toBeUndefined();

        vi.mocked(prisma.character.update).mockClear();

        await patch({ level: 3, spellSlots: { '1': { max: 5, current: 5 } } });
        expect(written().spellSlots).toEqual({ '1': { max: 5, current: 5 } });
    });

    it('ДМ: +2 рівні — приріст слотів з прогресії раси поверх тіла, +1 на рівень поверх тіла, без HP', async () => {
        vi.mocked(apiAuth.requireCampaignAccess).mockResolvedValue(
            access('dm')
        );

        await patch({
            level: 5,
            strength: 12,
            spellSlots: {
                '1': { max: 3, current: 1 },
                universal: { max: 2, current: 2 },
            },
        });

        expect(written()).toMatchObject({
            level: 5,
            characteristics: expect.objectContaining({ strength: 14 }),
            spellSlots: {
                '1': { max: 3, current: 1 },
                '2': { max: 1, current: 1 },
                '3': { max: 2, current: 2 },
                universal: { max: 2, current: 2 },
            },
        });
        expect(written()).not.toHaveProperty('maxHp');
        expect(written()).not.toHaveProperty('currentHp');
    });

    it('ДМ: зниження рівня 9→5 — слоти за прогресією раси бібліотеки: 4/3/2', async () => {
        vi.mocked(apiAuth.requireCampaignAccess).mockResolvedValue(
            access('dm')
        );
        vi.mocked(prisma.character.findUnique).mockResolvedValue({
            ...CHARACTER,
            level: 9,
            seenLevel: 9,
            spellSlots: {
                '1': { max: 4, current: 1 },
                '2': { max: 3, current: 3 },
                '3': { max: 3, current: 3 },
                '4': { max: 2, current: 2 },
                '5': { max: 1, current: 1 },
            },
        } as never);
        vi.mocked(prisma.race.findFirst).mockResolvedValue({
            spellSlotProgression: packSpellSlots('humans'),
        } as never);

        await patch({ level: 5 });

        expect(written().spellSlots).toEqual({
            '1': { max: 4, current: 1 },
            '2': { max: 3, current: 3 },
            '3': { max: 2, current: 2 },
        });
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
