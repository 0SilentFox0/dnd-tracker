import { NextResponse } from 'next/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { API_ERRORS } from '@/lib/constants/api-errors';
import { prisma } from '@/lib/db';
import { lockPlayerDrafts } from '@/lib/server/characters/draft-lock';
import { SECTION_DEFAULTS } from '@/lib/utils/rules/defaults';
import { ruleSystemOf } from '@/lib/utils/rules/systems';
import { parseProfile } from '@/systems/wfrp/rules/species/schema';
import { planDraft } from '@/systems/wfrpcreation/rules';
import { createWfrpDraft } from '@/systems/wfrpcreation/server/draft/create-wfrp-draft';

vi.unmock('@/lib/i18n/translator');
vi.mock('@/lib/db', () => ({
    prisma: {
        $transaction: vi.fn(),
        campaign: { findUnique: vi.fn() },
        character: { count: vi.fn(), create: vi.fn() },
        characterInventory: { create: vi.fn() },
        race: { findFirst: vi.fn() },
        career: { findMany: vi.fn() },
        feat: { findMany: vi.fn() },
    },
}));
vi.mock('@/lib/server/characters/draft-lock', () => ({
    lockPlayerDrafts: vi.fn(),
}));
vi.mock('@/lib/server/characters/core/resolve-character-owner', () => ({
    resolveCharacterOwner: vi.fn(),
}));
vi.mock('@/lib/supabase/avatar-storage', () => ({
    resolveAvatarForPersistence: vi.fn(async () => ({
        ok: true,
        avatar: null,
    })),
}));
vi.mock('@/lib/utils/rules/systems', async (importOriginal) => ({
    ...(await importOriginal<object>()),
    ruleSystemOf: vi.fn(),
}));
vi.mock('@/systems/wfrpcreation/rules', async (importOriginal) => ({
    ...(await importOriginal<typeof import('@/systems/wfrpcreation/rules')>()),
    planDraft: vi.fn(),
    isUsableProfile: vi.fn(() => true),
}));
vi.mock('@/systems/wfrp/rules/species/schema', async (importOriginal) => ({
    ...(await importOriginal<object>()),
    parseProfile: vi.fn(),
}));
vi.mock('@/systems/wfrp/server/talent-stats', async (importOriginal) => ({
    ...(await importOriginal<object>()),
    withStoredTalentStats: async (
        _db: unknown,
        _campaignId: string,
        c: unknown
    ) => c,
}));
vi.mock('@/systems/wfrpcareers/server/content/row', () => ({
    toCareerData: vi.fn((c: { tiers: unknown[] }) => c),
}));

const db = vi.mocked(prisma, true);

const campaign = {
    id: 'camp',
    rules: { advancement: {}, initiative: { heroMin: 5 }, edition: {} },
    members: [{ userId: 'u1', role: 'player' }],
} as never;

const access = { userId: 'u1', isDM: false } as never;

const body = (over: object = {}) =>
    new Request('http://x', {
        method: 'POST',
        body: JSON.stringify({
            name: 'Hans',
            speciesId: 'sp1',
            career: { mode: 'choice', careerId: 'c1' },
            stats: { mode: 'rolled', rolls: [] },
            talents: [],
            ...over,
        }),
    });

const okPlan = {
    ok: true,
    characteristics: { ws: 30 },
    experience: 0,
    wealth: undefined,
    kit: [],
    items: [{ name: 'Rope', quantity: 1 }],
};

const tx = {
    character: { count: vi.fn(), create: vi.fn() },
    characterInventory: { create: vi.fn() },
};

beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(ruleSystemOf).mockReturnValue({
        creation: {},
        progression: {},
    } as never);
    db.character.count.mockResolvedValue(0);
    db.race.findFirst.mockResolvedValue({
        name: 'Human',
        profile: {},
    } as never);
    db.career.findMany.mockResolvedValue([{ id: 'c1', tiers: [] }] as never);
    db.feat.findMany.mockResolvedValue([] as never);
    vi.mocked(planDraft).mockReturnValue(okPlan as never);
    tx.character.count.mockResolvedValue(0);
    tx.character.create.mockResolvedValue({ id: 'new1' });
    tx.characterInventory.create.mockResolvedValue({});
    db.$transaction.mockImplementation((async (fn: (t: typeof tx) => unknown) =>
        fn(tx)) as never);
});

describe('createWfrpDraft', () => {
    it('creates a pending character with the species name and a trappings inventory', async () => {
        const res = await createWfrpDraft(body(), campaign, access);

        expect(await res.json()).toEqual({ id: 'new1' });
        expect(lockPlayerDrafts).toHaveBeenCalled();
        expect(tx.character.create.mock.calls[0][0].data).toMatchObject({
            race: 'Human',
            status: 'pending',
            controlledBy: 'u1',
            initiative: SECTION_DEFAULTS.initiative.heroMin,
        });
        expect(
            tx.characterInventory.create.mock.calls[0][0].data
        ).toMatchObject({
            characterId: 'new1',
            items: [{ name: 'Rope', quantity: 1 }],
        });
    });

    it('rejects an unknown species with 404', async () => {
        db.race.findFirst.mockResolvedValue(null);

        const res = await createWfrpDraft(body(), campaign, access);

        expect(res.status).toBe(404);
        expect((await res.json()).errorKey).toBe(API_ERRORS.RACE_NOT_FOUND);
    });

    it('passes the chosen career to the plan and rejects an invalid plan with 400', async () => {
        vi.mocked(planDraft).mockReturnValue({
            ok: false,
            errors: ['bad'],
        } as never);

        const res = await createWfrpDraft(body(), campaign, access);

        expect(vi.mocked(planDraft).mock.calls[0][0].career).toEqual({
            mode: 'choice',
            careerId: 'c1',
        });
        expect(vi.mocked(planDraft).mock.calls[0][1].careerIds).toEqual(
            new Set(['c1'])
        );
        expect(res.status).toBe(400);
        expect(db.$transaction).not.toHaveBeenCalled();
    });

    it('rejects when the player already has a draft', async () => {
        db.character.count.mockResolvedValue(1);

        const res = await createWfrpDraft(body(), campaign, access);

        expect(res.status).toBe(400);
        expect((await res.json()).errorKey).toBe(
            API_ERRORS.DRAFT_ALREADY_EXISTS
        );
    });

    it('rolls back on a concurrent draft found inside the transaction', async () => {
        tx.character.count.mockResolvedValue(1);

        const res = await createWfrpDraft(body(), campaign, access);

        expect(res).toBeInstanceOf(NextResponse);
        expect(res.status).toBe(400);
        expect(tx.character.create).not.toHaveBeenCalled();
        expect(tx.characterInventory.create).not.toHaveBeenCalled();
    });

    it('propagates a failure of the inventory insert (transaction rolls back)', async () => {
        tx.characterInventory.create.mockRejectedValue(new Error('db down'));

        await expect(createWfrpDraft(body(), campaign, access)).rejects.toThrow(
            'db down'
        );
    });
});

describe('starting kit', () => {
    const canon = {
        speciesSkills: [],
        careerSkills: {},
        careerTrappings: ['Lens'],
    };

    const tier = (trappings: string[]) => ({
        characteristics: ['int'],
        skills: [],
        talents: [],
        trappings,
        status: 'Silver 1',
    });

    const inventory = async (locale: string | null, cls: string | null) => {
        db.campaign.findUnique.mockResolvedValue({ locale } as never);
        db.career.findMany.mockResolvedValue([
            { id: 'c1', class: cls, tiers: [tier(['Rope']), tier(['Lens'])] },
        ] as never);

        const res = await createWfrpDraft(
            body({
                stats: { mode: 'rolled', rolls: Array(10).fill(9) },
                canon,
            }),
            {
                ...(campaign as object),
                rules: { advancement: {}, edition: { preset: 'canon5e' } },
            } as never,
            access
        );

        expect(res.status).toBe(200);

        return tx.characterInventory.create.mock.calls[0][0].data.items;
    };

    const rows = (...names: string[]) =>
        names.map((name) => ({ name, quantity: 1 }));

    beforeEach(async () => {
        const { planDraft: real } = await vi.importActual<
            typeof import('@/systems/wfrpcreation/rules')
        >('@/systems/wfrpcreation/rules');

        const { parseProfile: realProfile } = await vi.importActual<
            typeof import('@/systems/wfrp/rules/species/schema')
        >('@/systems/wfrp/rules/species/schema');

        vi.mocked(planDraft).mockImplementation(real);
        vi.mocked(parseProfile).mockReturnValue(
            realProfile({
                move: 4,
                fate: 2,
                careerTable: [{ max: 100, careerId: 'c1' }],
            })
        );
        vi.spyOn(Math, 'random').mockReturnValue(0.5);
    });

    it('is complete and Ukrainian in a Ukrainian campaign', async () => {
        expect(await inventory('uk', 'Учений')).toEqual([
            ...rows(
                'Одяг',
                'Кинджал',
                'Гаманець',
                'Торба через плече',
                'Набір для письма'
            ),
            { name: 'Аркуш пергаменту', quantity: 6 },
            ...rows('Rope', 'Lens'),
        ]);
    });

    it.each([
        ['en', 'Academic'],
        ['en', 'Academics'],
        [null, 'Учений'],
    ])(
        'is English when the campaign says %s, class %s',
        async (locale, cls) => {
            expect(await inventory(locale, cls)).toEqual([
                ...rows(
                    'Clothing',
                    'Dagger',
                    'Pouch',
                    'Sling Bag',
                    'Writing Kit'
                ),
                { name: 'Parchment', quantity: 6 },
                ...rows('Rope', 'Lens'),
            ]);
        }
    );

    it.each([null, 'Мандрівник'])(
        'of the class %s is only what everyone has',
        async (cls) => {
            expect(await inventory('uk', cls)).toEqual(
                rows('Одяг', 'Кинджал', 'Гаманець', 'Rope', 'Lens')
            );
        }
    );
});
