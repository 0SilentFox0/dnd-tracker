import { NextResponse } from 'next/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import '@/lib/test/install-systems';
import { patchCharacter } from '@/app/api/campaigns/[id]/characters/[characterId]/patch-character';
import { prisma } from '@/lib/db';
import { readCharacter } from '@/lib/server/characters/operations/get';
import { listCharacters } from '@/lib/server/characters/operations/list';
import * as apiAuth from '@/lib/utils/api/api-auth';
import { givenStart } from '@/lib/utils/rules/scales/own-start';
import { parseRules } from '@/lib/utils/rules/schema';

vi.mock('@/lib/utils/api/api-auth', () => ({
    requireAuth: vi.fn(),
    requireCampaignAccess: vi.fn(),
    requireDM: vi.fn(),
}));
vi.mock('@/lib/server/campaigns/lock', () => ({
    lockCampaignRow: vi.fn(async () => [{}]),
}));
vi.mock('@/lib/server/characters/private-notes', () => ({
    readOwnNotes: vi.fn(async () => new Map()),
    keepNotesWithAuthor: vi.fn(),
}));
vi.mock('@/lib/server/characters/lock', () => ({
    lockCharacters: vi.fn(
        async (_tx: unknown, ids: string[]) =>
            new Map(
                ids.map((id) => [
                    id,
                    { id, characteristics: { ext: { morale: { value: 2 } } } },
                ])
            )
    ),
}));
vi.mock('@/lib/server/notifications/notify', () => ({
    notifyCharacterOwners: vi.fn(),
}));
vi.mock('@/lib/db', () => ({
    prisma: {
        character: {
            findUnique: vi.fn(),
            findMany: vi.fn(),
            update: vi.fn(),
        },
        $transaction: vi.fn(),
    },
}));

const homm = parseRules({ system: { key: 'homm' } });

const courage = homm.scales.list.find((s) => s.id === 'courage')!;

const seenBy = (visibleTo: string) => ({
    ...homm,
    scales: {
        ...homm.scales,
        list: homm.scales.list.map((s) => ({ ...s, visibleTo })),
    },
});

const STORED = { ext: { morale: { value: 2 } } };

const row = () => ({
    id: 'ch',
    campaignId: 'camp',
    controlledBy: 'owner',
    level: 1,
    race: 'Human',
    type: 'player',
    avatar: null,
    resources: {},
    inventory: null,
    knownSpells: [],
    characteristics: structuredClone(STORED),
    campaign: { members: [] },
});

const signIn = (isDM: boolean, rules: unknown = homm) => {
    const access = {
        userId: isDM ? 'dm' : 'owner',
        isDM,
        campaign: { id: 'camp', maxLevel: 20, allowPlayerEdit: true, rules },
    } as never;

    vi.mocked(apiAuth.requireCampaignAccess).mockResolvedValue(access);
    vi.mocked(apiAuth.requireDM).mockResolvedValue(access);
};

type Sent = { characteristics?: unknown; morale?: unknown };

const patch = (body: object) =>
    patchCharacter(
        new Request('http://x', {
            method: 'PATCH',
            body: JSON.stringify(body),
        }),
        'camp',
        'ch'
    ) as Promise<NextResponse>;

const readers: [string, () => Promise<Sent>][] = [
    [
        'GET',
        async () =>
            (
                (await readCharacter('camp', 'ch')) as NextResponse
            ).json() as Promise<Sent>,
    ],
    [
        'list',
        async () => {
            const res = (await listCharacters(
                new Request('http://x'),
                'camp'
            )) as NextResponse;

            return ((await res.json()) as Sent[])[0];
        },
    ],
    [
        'PATCH',
        async () => (await patch({ name: 'New' })).json() as Promise<Sent>,
    ],
];

const written = () =>
    (
        vi.mocked(prisma.character.update).mock.calls[0][0] as {
            data: { characteristics?: unknown };
        }
    ).data.characteristics;

beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(prisma.$transaction).mockImplementation(((
        fn: (tx: unknown) => unknown
    ) => fn(prisma)) as never);
    vi.mocked(prisma.character.findUnique).mockImplementation((() =>
        Promise.resolve(row())) as never);
    vi.mocked(prisma.character.findMany).mockImplementation((() =>
        Promise.resolve([row()])) as never);
    vi.mocked(prisma.character.update).mockImplementation((() =>
        Promise.resolve(row())) as never);
});

describe.each(readers)('the old start of courage in %s', (_name, read) => {
    it('reaches the form of the DM', async () => {
        signIn(true);

        expect(givenStart((await read()).characteristics, courage)).toBe(2);
    });

    it('reaches a player who sees the scale', async () => {
        signIn(false);

        expect(givenStart((await read()).characteristics, courage)).toBe(2);
    });

    it('does not leak from a scale hidden from its owner', async () => {
        signIn(false, seenBy('dm'));

        const sent = await read();

        expect(JSON.stringify(sent)).not.toMatch(/"(morale|courage)"/);
    });
});

describe('a PATCH by the DM', () => {
    const save = async (characteristics: object) => {
        signIn(true);
        await patch({ characteristics });

        return written();
    };

    it('leaves an untouched start where it was', async () => {
        expect(
            await save({
                ext: { ...STORED.ext, scales: { courage: 2 } },
            })
        ).toEqual(STORED);
    });

    it('keeps a new start', async () => {
        expect(await save({ ext: { scales: { courage: 1 } } })).toEqual({
            ext: { ...STORED.ext, scales: { courage: 1 } },
        });
    });

    it('clears both places on null', async () => {
        expect(await save({ ext: { scales: { courage: null } } })).toEqual({});
    });

    it('takes nothing but the starts in a system without characteristics', async () => {
        expect(await save({ base: { ws: 1 } })).toBeUndefined();
    });
});
