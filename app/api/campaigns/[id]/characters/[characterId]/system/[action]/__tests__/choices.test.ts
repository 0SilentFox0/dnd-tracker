import { NextResponse } from 'next/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { PUT } from '../route';

import { prisma } from '@/lib/db';
import * as access from '@/lib/server/characters/access';
import { loadChoiceRefs } from '@/systems/d20/server/hero/choice-refs';
import {
    refs,
    scores,
    sorcerer,
} from '@/lib/utils/characters/choices/__tests__/fixtures';
import { requireCampaignAccess } from '@/lib/utils/api/api-auth';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';

vi.mock('@/lib/utils/api/api-auth', () => ({
    requireCampaignAccess: vi.fn(async () => ({
        userId: 'dm',
        isDM: true,
        campaign: { id: 'camp', rules: { system: { key: 'dnd5e' } } },
    })),
}));
vi.mock('@/lib/server/characters/access', () => ({
    requireCharacterAccess: vi.fn(),
}));
vi.mock('@/systems/d20/server/hero/choice-refs', () => ({
    loadChoiceRefs: vi.fn(async () => refs),
}));
vi.mock('@/lib/db', () => {
    const prisma = {
        character: {
            findUnique: vi.fn(),
            update: vi.fn(async ({ data }: { data: object }) => ({
                id: 'ch',
                ...data,
            })),
        },
        characterLog: { createMany: vi.fn() },
        battleParticipant: { findFirst: vi.fn(async () => null) },
        $queryRaw: vi.fn(async () => []),
        $transaction: vi.fn(),
    };

    prisma.$transaction.mockImplementation(
        async (fn: (tx: unknown) => unknown) => fn(prisma)
    );

    return { prisma };
});

const row: Record<string, unknown> = {
    id: 'ch',
    campaignId: 'camp',
    controlledBy: 'player',
    status: 'active',
    race: 'Elf',
    level: 4,
    skills: {},
    raceChoices: {},
    feats: [],
    classes: [{ classId: sorcerer.id, level: 4 }],
    ...scores,
};

const gate = ({
    isDM = true,
    allowPlayerEdit = true,
    character = row,
} = {}) => {
    vi.mocked(access.requireCharacterAccess).mockResolvedValue({
        access: {
            userId: isDM ? 'dm' : 'player',
            isDM,
            campaign: {
                id: 'camp',
                maxLevel: 20,
                allowPlayerEdit,
                rules: { ...DEFAULT_RULES, classes: { enabled: true } },
            },
        },
        character,
    } as never);
    vi.mocked(prisma.character.findUnique).mockResolvedValue(
        character as never
    );
};

const put = async (body: object) => {
    return PUT(
        new Request('http://x', { method: 'PUT', body: JSON.stringify(body) }),
        {
            params: Promise.resolve({
                id: 'camp',
                characterId: 'ch',
                action: 'choices',
            }),
        }
    ) as Promise<NextResponse>;
};

describe('PUT choices', () => {
    beforeEach(() => vi.clearAllMocks());

    it('DM saves the lineage: subrace, JSON columns and a choices_edit log entry', async () => {
        gate();

        const res = await put({
            raceChoices: { 'elven-lineage': [{ id: 'wood-elf' }] },
        });

        expect(res.status).toBe(200);
        expect(
            vi.mocked(prisma.character.update).mock.calls[0][0].data
        ).toMatchObject({
            raceChoices: { 'elven-lineage': [{ id: 'wood-elf' }] },
            subrace: 'Wood Elf',
        });
        expect(
            vi.mocked(prisma.characterLog.createMany).mock.calls[0][0]
        ).toMatchObject({
            data: [
                { kind: 'choices_edit', actorUserId: 'dm', characterId: 'ch' },
            ],
        });
    });

    it('owner needs allowPlayerEdit; a pending draft goes through the draft route', async () => {
        gate({ isDM: false, allowPlayerEdit: false });

        expect((await put({ raceChoices: {} })).status).toBe(403);

        gate({ isDM: false, character: { ...row, status: 'pending' } });

        expect((await put({ raceChoices: {} })).status).toBe(403);

        gate({ isDM: false });

        expect(
            (await put({ raceChoices: { 'elven-lineage': [{ id: 'drow' }] } }))
                .status
        ).toBe(200);
    });

    it('409 while the hero is in an active battle', async () => {
        gate();
        vi.mocked(prisma.battleParticipant.findFirst).mockResolvedValueOnce({
            id: 'p',
        } as never);

        expect((await put({ raceChoices: {} })).status).toBe(409);
        expect(prisma.character.update).not.toHaveBeenCalled();
    });

    it('class picks merge into the stored entries; ASI writes the score', async () => {
        gate();

        await put({
            classChoices: {
                [sorcerer.id]: {
                    'ability-score-improvement-4': [
                        {
                            id: 'f-asi',
                            picks: {
                                asi: [{ id: 'charisma' }, { id: 'wisdom' }],
                            },
                        },
                    ],
                },
            },
        });

        expect(
            vi.mocked(prisma.character.update).mock.calls[0][0].data
        ).toMatchObject({
            characteristics: expect.objectContaining({
                charisma: 18,
                wisdom: 13,
            }),
            classes: [
                {
                    classId: sorcerer.id,
                    level: 4,
                    choices: {
                        'ability-score-improvement-4': [{ id: 'f-asi' }],
                    },
                },
            ],
        });
    });

    it('422 with issues; non-DM cannot touch DM feats; empty body is 400', async () => {
        gate();

        const bad = await put({
            classChoices: { [sorcerer.id]: { metamagic: [{ id: 'ghost' }] } },
        });

        expect(bad.status).toBe(422);
        expect((await bad.json()).issues[0]).toMatchObject({
            code: 'CHOICE_UNKNOWN',
        });

        gate({ isDM: false });

        expect(
            (await put({ feats: [{ id: 'f-archery', source: 'dm' }] })).status
        ).toBe(403);
        expect((await put({})).status).toBe(400);
    });
});

it('a system without the operation answers 404', async () => {
    vi.clearAllMocks();
    vi.mocked(requireCampaignAccess).mockResolvedValueOnce({
        userId: 'dm',
        isDM: true,
        campaign: { id: 'camp', rules: { system: { key: 'wfrp' } } },
    } as never);

    expect((await put({ raceChoices: {} })).status).toBe(404);
    expect(prisma.character.update).not.toHaveBeenCalled();
});

describe('PUT choices subclass', () => {
    const sub = {
        id: 'sub-draconic',
        name: 'Draconic',
        features: [
            {
                level: 3,
                abilities: [],
                choices: [
                    {
                        id: 'ancestry',
                        label: 'Ancestry',
                        level: 3,
                        count: 1,
                        kind: 'option' as const,
                        options: [{ id: 'red', name: 'Red', abilities: [] }],
                    },
                ],
            },
        ],
    };

    const withSub = {
        ...refs,
        classesById: {
            ...refs.classesById,
            [sorcerer.id]: { ...sorcerer, subclasses: [sub] },
        },
    };

    beforeEach(async () => {
        vi.clearAllMocks();

        vi.mocked(loadChoiceRefs).mockResolvedValue(withSub as never);
    });

    const issueOf = async (res: NextResponse) => (await res.json()).error;

    it('saves the subclass and reports it in the classes', async () => {
        gate();

        const res = await put({ classSubclasses: { [sorcerer.id]: sub.id } });

        expect(res.status).toBe(200);
        expect(
            vi.mocked(prisma.character.update).mock.calls[0][0].data
        ).toMatchObject({
            classes: [{ classId: sorcerer.id, level: 4, subclassId: sub.id }],
            subclass: 'Draconic',
        });
    });

    it('422 when another subclass is already set', async () => {
        gate({
            character: {
                ...row,
                classes: [
                    { classId: sorcerer.id, level: 4, subclassId: 'other' },
                ],
            },
        });

        const res = await put({ classSubclasses: { [sorcerer.id]: sub.id } });

        expect(res.status).toBe(422);
        expect(await issueOf(res)).toBe('errors.subclassAlreadySet');
    });

    it('an existing subclass that is no longer known does not block other saves', async () => {
        gate({
            character: {
                ...row,
                classes: [
                    { classId: sorcerer.id, level: 4, subclassId: 'gone' },
                ],
            },
        });

        const res = await put({
            raceChoices: { 'elven-lineage': [{ id: 'wood-elf' }] },
            classSubclasses: { [sorcerer.id]: 'gone' },
        });

        expect(res.status).toBe(200);
        expect(
            vi.mocked(prisma.character.update).mock.calls[0][0].data
        ).not.toHaveProperty('subclass');
    });

    it('422 for an unknown subclass', async () => {
        gate();

        const res = await put({ classSubclasses: { [sorcerer.id]: 'ghost' } });

        expect(res.status).toBe(422);
        expect(await issueOf(res)).toBe('errors.subclassNotFound');
    });

    it('422 when the class level is below subclassLevel', async () => {
        gate({
            character: {
                ...row,
                classes: [{ classId: sorcerer.id, level: 2 }],
            },
        });

        const res = await put({ classSubclasses: { [sorcerer.id]: sub.id } });

        expect(res.status).toBe(422);
        expect(await issueOf(res)).toBe('errors.subclassTooEarly {"level":3}');
    });

    it('picks of the new subclass can be saved together with it', async () => {
        gate();

        const res = await put({
            classSubclasses: { [sorcerer.id]: sub.id },
            classChoices: { [sorcerer.id]: { ancestry: [{ id: 'red' }] } },
        });

        expect(res.status).toBe(200);
        expect(
            vi.mocked(prisma.character.update).mock.calls[0][0].data
        ).toMatchObject({
            classes: [
                { subclassId: sub.id, choices: { ancestry: [{ id: 'red' }] } },
            ],
        });
    });
});

it('loads choice references through the same transaction as the locked character', async () => {
    vi.clearAllMocks();
    gate();
    expect((await put({ raceChoices: {} })).status).toBe(200);
    expect(vi.mocked(loadChoiceRefs).mock.calls[0][2]).toMatchObject({
        db: prisma,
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
