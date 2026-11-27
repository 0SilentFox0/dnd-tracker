import { beforeEach, describe, expect, it, vi } from 'vitest';

import { prisma } from '@/lib/db';
import { loadPlayedSections } from '@/lib/server/scenario/page-store';
import * as apiAuth from '@/lib/utils/api/api-auth';

vi.mock('server-only', () => ({}));
vi.mock('@/lib/utils/api/api-auth', () => ({
    requireDM: vi.fn(),
    requireCampaignAccess: vi.fn(),
}));
vi.mock('@/lib/server/scenario/page-store', async (orig) => ({
    ...(await orig<typeof import('@/lib/server/scenario/page-store')>()),
    loadPlayedSections: vi.fn(),
}));
vi.mock('@/lib/db', () => ({
    prisma: {
        campaign: { findUnique: vi.fn() },
        character: { findUnique: vi.fn() },
        scenarioPage: { findUnique: vi.fn() },
        acquaintanceEntry: {
            findUnique: vi.fn(),
            aggregate: vi.fn(),
            create: vi.fn(),
            update: vi.fn(),
            delete: vi.fn(),
        },
        acquaintanceNote: { upsert: vi.fn(), deleteMany: vi.fn() },
        acquaintance: {
            findMany: vi.fn(),
            findFirst: vi.fn(),
            findUnique: vi.fn(),
            create: vi.fn(),
            update: vi.fn(),
            delete: vi.fn(),
        },
    },
}));

const dm = { userId: 'dm', isDM: true } as never;

const player = { userId: 'u1', isDM: false } as never;

const collection = () => import('@/app/api/campaigns/[id]/acquaintances/route');

const entries = () =>
    import(
        '@/app/api/campaigns/[id]/acquaintances/[acquaintanceId]/entries/route'
    );

const entryById = () =>
    import(
        '@/app/api/campaigns/[id]/acquaintances/[acquaintanceId]/entries/[entryId]/route'
    );

const noteRoute = () =>
    import(
        '@/app/api/campaigns/[id]/acquaintances/[acquaintanceId]/note/route'
    );

const single = () =>
    import('@/app/api/campaigns/[id]/acquaintances/[acquaintanceId]/route');

const ctx = <T extends Record<string, string> = Record<never, never>>(
    extra?: T
) => ({
    params: Promise.resolve({ id: 'c1', ...extra } as { id: string } & T),
});

const json = (method: string, body?: unknown) =>
    new Request('http://x', {
        method,
        body: body === undefined ? undefined : JSON.stringify(body),
    });

const pageRow = {
    id: 'p1',
    campaignId: 'c1',
    content: {
        legend: [],
        sections: [{ id: 's1', title: 'Сцена', played: true, rows: [] }],
    },
};

const row = (over: Record<string, unknown> = {}) => ({
    id: 'a1',
    campaignId: 'c1',
    kind: 'micro',
    characterId: null,
    name: 'Ярема',
    avatarUrl: null,
    description: '',
    dmNote: null,
    sourcePageId: 'p1',
    sourceSectionId: 's1',
    character: null,
    entries: [],
    notes: [],
    ...over,
});

beforeEach(() => {
    vi.resetAllMocks();
    vi.mocked(apiAuth.requireCampaignAccess).mockResolvedValue(player);
    vi.mocked(apiAuth.requireDM).mockResolvedValue(dm);
    vi.mocked(prisma.campaign.findUnique).mockResolvedValue({
        acquaintancesEnabled: true,
    } as never);
    vi.mocked(loadPlayedSections).mockResolvedValue([
        { id: 'p1', played: ['s1'] },
    ]);
});

describe('GET /acquaintances', () => {
    it('returns 403 with the disabled key to players when the toggle is off', async () => {
        vi.mocked(prisma.campaign.findUnique).mockResolvedValue({
            acquaintancesEnabled: false,
        } as never);

        const res = await (await collection()).GET(json('GET'), ctx());

        expect(res.status).toBe(403);
        expect((await res.json()).errorKey).toBe(
            'errors.acquaintancesDisabled'
        );
        expect(prisma.acquaintance.findMany).not.toHaveBeenCalled();
    });

    it('returns only revealed acquaintances to players and loads played sections of unique pages', async () => {
        vi.mocked(prisma.acquaintance.findMany).mockResolvedValue([
            row({
                id: 'a1',
                entries: [
                    {
                        id: 'e1',
                        pageId: 'p2',
                        sectionId: 't1',
                        text: 'x',
                        sortOrder: 0,
                        createdAt: new Date(0),
                    },
                ],
            }),
            row({ id: 'a2', sourceSectionId: 's9' }),
        ] as never);

        const res = await (await collection()).GET(json('GET'), ctx());

        const body = await res.json();

        expect(body.items.map((a: { id: string }) => a.id)).toEqual(['a1']);
        expect(body.isDM).toBe(false);
        expect(vi.mocked(loadPlayedSections).mock.calls[0][0]).toBe('c1');
        expect(
            [...vi.mocked(loadPlayedSections).mock.calls[0][1]].sort()
        ).toEqual(['p1', 'p2']);
    });

    it('returns everything with hidden flags to the DM even when the toggle is off', async () => {
        vi.mocked(apiAuth.requireCampaignAccess).mockResolvedValue(dm);
        vi.mocked(prisma.campaign.findUnique).mockResolvedValue({
            acquaintancesEnabled: false,
        } as never);
        vi.mocked(prisma.acquaintance.findMany).mockResolvedValue([
            row({ id: 'a1' }),
            row({ id: 'a2', sourcePageId: 'gone' }),
        ] as never);

        const body = await (
            await (await collection()).GET(json('GET'), ctx())
        ).json();

        expect(body.enabled).toBe(false);
        expect(
            body.items.map((a: { id: string; hidden: boolean }) => [
                a.id,
                a.hidden,
            ])
        ).toEqual([
            ['a1', false],
            ['a2', true],
        ]);
    });
});

describe('POST /acquaintances', () => {
    const payload = {
        kind: 'micro',
        name: ' Ярема ',
        sourcePageId: 'p1',
        sourceSectionId: 's1',
    };

    it('is forbidden for players', async () => {
        const { NextResponse } = await import('next/server');

        vi.mocked(apiAuth.requireDM).mockResolvedValue(
            NextResponse.json({ error: 'x' }, { status: 403 }) as never
        );

        expect(
            (await (await collection()).POST(json('POST', payload), ctx()))
                .status
        ).toBe(403);
        expect(prisma.acquaintance.create).not.toHaveBeenCalled();
    });

    it('404s for an unknown page', async () => {
        vi.mocked(prisma.scenarioPage.findUnique).mockResolvedValue(null);

        expect(
            (await (await collection()).POST(json('POST', payload), ctx()))
                .status
        ).toBe(404);
    });

    it('404s for an unknown section', async () => {
        vi.mocked(prisma.scenarioPage.findUnique).mockResolvedValue(
            pageRow as never
        );

        expect(
            (
                await (
                    await collection()
                ).POST(
                    json('POST', { ...payload, sourceSectionId: 'zz' }),
                    ctx()
                )
            ).status
        ).toBe(404);
    });

    it('400s for kind character without characterId', async () => {
        expect(
            (
                await (
                    await collection()
                ).POST(json('POST', { ...payload, kind: 'character' }), ctx())
            ).status
        ).toBe(400);
    });

    it('403s for a character of another campaign', async () => {
        vi.mocked(prisma.scenarioPage.findUnique).mockResolvedValue(
            pageRow as never
        );
        vi.mocked(prisma.character.findUnique).mockResolvedValue({
            campaignId: 'other',
            name: 'Король',
        } as never);

        expect(
            (
                await (
                    await collection()
                ).POST(
                    json('POST', {
                        ...payload,
                        kind: 'character',
                        characterId: 'ch1',
                    }),
                    ctx()
                )
            ).status
        ).toBe(403);
    });

    it('creates with the campaign and the fixed source and returns the DM view', async () => {
        vi.mocked(prisma.scenarioPage.findUnique).mockResolvedValue(
            pageRow as never
        );
        vi.mocked(prisma.acquaintance.create).mockResolvedValue(row() as never);

        const res = await (
            await collection()
        ).POST(json('POST', payload), ctx());

        expect(res.status).toBe(201);
        expect(
            vi.mocked(prisma.acquaintance.create).mock.calls[0][0].data
        ).toMatchObject({
            campaignId: 'c1',
            kind: 'micro',
            name: 'Ярема',
            sourcePageId: 'p1',
            sourceSectionId: 's1',
        });
        expect(await res.json()).toMatchObject({ id: 'a1', hidden: false });
    });

    it('defaults the name of a full NPC to the character name when stored', async () => {
        vi.mocked(prisma.scenarioPage.findUnique).mockResolvedValue(
            pageRow as never
        );
        vi.mocked(prisma.character.findUnique).mockResolvedValue({
            campaignId: 'c1',
            name: 'Король',
        } as never);
        vi.mocked(prisma.acquaintance.create).mockResolvedValue(
            row({ kind: 'character', characterId: 'ch1' }) as never
        );

        await (
            await collection()
        ).POST(
            json('POST', { ...payload, kind: 'character', characterId: 'ch1' }),
            ctx()
        );

        expect(
            vi.mocked(prisma.acquaintance.create).mock.calls[0][0].data
        ).toMatchObject({ kind: 'character', characterId: 'ch1' });
    });
});

describe('acquaintance dmNote', () => {
    const params = ctx({ acquaintanceId: 'a1' });

    it('omits the dmNote key for players and includes it for the DM', async () => {
        vi.mocked(prisma.acquaintance.findMany).mockResolvedValue([
            row({ dmNote: 'secret' }),
        ] as never);

        const playerBody = await (
            await (await collection()).GET(json('GET'), ctx())
        ).json();

        expect(playerBody.items).toHaveLength(1);
        expect('dmNote' in playerBody.items[0]).toBe(false);

        vi.mocked(apiAuth.requireCampaignAccess).mockResolvedValue(dm);

        const dmBody = await (
            await (await collection()).GET(json('GET'), ctx())
        ).json();

        expect(dmBody.items[0].dmNote).toBe('secret');
    });

    it('saves and clears dmNote on PATCH', async () => {
        vi.mocked(prisma.acquaintance.findUnique).mockResolvedValue(
            row() as never
        );
        vi.mocked(prisma.acquaintance.update).mockResolvedValue(
            row({ dmNote: 'plot' }) as never
        );

        const res = await (
            await single()
        ).PATCH(json('PATCH', { dmNote: '  plot  ' }), params);

        expect(res.status).toBe(200);
        expect(
            vi.mocked(prisma.acquaintance.update).mock.calls[0][0].data
        ).toEqual({ dmNote: 'plot' });

        await (await single()).PATCH(json('PATCH', { dmNote: '   ' }), params);

        expect(
            vi.mocked(prisma.acquaintance.update).mock.calls[1][0].data
        ).toEqual({ dmNote: null });
    });
});

describe('PATCH/DELETE /acquaintances/[id]', () => {
    const params = ctx({ acquaintanceId: 'a1' });

    it('does not let the source change even when sent', async () => {
        vi.mocked(prisma.acquaintance.findUnique).mockResolvedValue(
            row() as never
        );
        vi.mocked(prisma.acquaintance.update).mockResolvedValue(
            row({ name: 'Нове' }) as never
        );

        const res = await (
            await single()
        ).PATCH(
            json('PATCH', {
                name: 'Нове',
                sourcePageId: 'p9',
                sourceSectionId: 's9',
            }),
            params
        );

        const data = vi.mocked(prisma.acquaintance.update).mock.calls[0][0]
            .data;

        expect(res.status).toBe(200);
        expect(data).toEqual({ name: 'Нове' });
    });

    it('deletes for the DM', async () => {
        vi.mocked(prisma.acquaintance.findUnique).mockResolvedValue(
            row() as never
        );

        expect(
            (await (await single()).DELETE(json('DELETE'), params)).status
        ).toBe(200);
        expect(prisma.acquaintance.delete).toHaveBeenCalledWith({
            where: { id: 'a1' },
        });
    });

    it('403s for an acquaintance of another campaign and 404s for an unknown one', async () => {
        vi.mocked(prisma.acquaintance.findUnique).mockResolvedValueOnce(
            row({ campaignId: 'other' }) as never
        );

        expect(
            (await (await single()).DELETE(json('DELETE'), params)).status
        ).toBe(403);

        vi.mocked(prisma.acquaintance.findUnique).mockResolvedValueOnce(null);

        expect(
            (await (await single()).DELETE(json('DELETE'), params)).status
        ).toBe(404);
    });
});

describe('acquaintance entries', () => {
    const params = ctx({ acquaintanceId: 'a1' });

    const entryParams = ctx({ acquaintanceId: 'a1', entryId: 'e1' });

    const entryRow = {
        id: 'e1',
        acquaintanceId: 'a1',
        pageId: 'p1',
        sectionId: 's1',
        text: 'Зустріч',
        sortOrder: 3,
        createdAt: new Date(0),
    };

    it('is forbidden for players on create', async () => {
        const { NextResponse } = await import('next/server');

        vi.mocked(apiAuth.requireDM).mockResolvedValue(
            NextResponse.json({ error: 'x' }, { status: 403 }) as never
        );

        expect(
            (
                await (
                    await entries()
                ).POST(
                    json('POST', { pageId: 'p1', sectionId: 's1', text: 't' }),
                    params
                )
            ).status
        ).toBe(403);
    });

    it("403s for an entry on another campaign's acquaintance", async () => {
        vi.mocked(prisma.acquaintance.findUnique).mockResolvedValue(
            row({ campaignId: 'other' }) as never
        );

        expect(
            (
                await (
                    await entries()
                ).POST(
                    json('POST', { pageId: 'p1', sectionId: 's1', text: 't' }),
                    params
                )
            ).status
        ).toBe(403);
    });

    it('404s for an unknown section', async () => {
        vi.mocked(prisma.acquaintance.findUnique).mockResolvedValue(
            row() as never
        );
        vi.mocked(prisma.scenarioPage.findUnique).mockResolvedValue(
            pageRow as never
        );

        expect(
            (
                await (
                    await entries()
                ).POST(
                    json('POST', { pageId: 'p1', sectionId: 'zz', text: 't' }),
                    params
                )
            ).status
        ).toBe(404);
    });

    it('appends with sortOrder = max + 1', async () => {
        vi.mocked(prisma.acquaintance.findUnique).mockResolvedValue(
            row() as never
        );
        vi.mocked(prisma.scenarioPage.findUnique).mockResolvedValue(
            pageRow as never
        );
        vi.mocked(prisma.acquaintanceEntry.aggregate).mockResolvedValue({
            _max: { sortOrder: 4 },
        } as never);
        vi.mocked(prisma.acquaintanceEntry.create).mockResolvedValue({
            ...entryRow,
            sortOrder: 5,
        } as never);

        const res = await (
            await entries()
        ).POST(
            json('POST', { pageId: 'p1', sectionId: 's1', text: 'Зустріч' }),
            params
        );

        expect(res.status).toBe(201);
        expect(
            vi.mocked(prisma.acquaintanceEntry.create).mock.calls[0][0].data
        ).toMatchObject({
            acquaintanceId: 'a1',
            pageId: 'p1',
            sectionId: 's1',
            sortOrder: 5,
        });
        expect(await res.json()).toMatchObject({
            id: 'e1',
            sortOrder: 5,
            hidden: false,
        });
    });

    it('starts at 0 when there are no entries', async () => {
        vi.mocked(prisma.acquaintance.findUnique).mockResolvedValue(
            row() as never
        );
        vi.mocked(prisma.scenarioPage.findUnique).mockResolvedValue(
            pageRow as never
        );
        vi.mocked(prisma.acquaintanceEntry.aggregate).mockResolvedValue({
            _max: { sortOrder: null },
        } as never);
        vi.mocked(prisma.acquaintanceEntry.create).mockResolvedValue({
            ...entryRow,
            sortOrder: 0,
        } as never);

        await (
            await entries()
        ).POST(
            json('POST', { pageId: 'p1', sectionId: 's1', text: 't' }),
            params
        );

        expect(
            vi.mocked(prisma.acquaintanceEntry.create).mock.calls[0][0].data
                .sortOrder
        ).toBe(0);
    });

    it('404s PATCH and DELETE for an entry of another acquaintance', async () => {
        vi.mocked(prisma.acquaintance.findUnique).mockResolvedValue(
            row() as never
        );
        vi.mocked(prisma.acquaintanceEntry.findUnique).mockResolvedValue({
            ...entryRow,
            acquaintanceId: 'other',
        } as never);

        const patch = await (
            await entryById()
        ).PATCH(json('PATCH', { text: 'n' }), entryParams);

        const del = await (
            await entryById()
        ).DELETE(json('DELETE'), entryParams);

        expect(patch.status).toBe(404);
        expect((await patch.json()).errorKey).toBe(
            'errors.acquaintanceEntryNotFound'
        );
        expect(del.status).toBe(404);
        expect(prisma.acquaintanceEntry.delete).not.toHaveBeenCalled();
    });

    it('updates and deletes an own entry', async () => {
        vi.mocked(prisma.acquaintance.findUnique).mockResolvedValue(
            row() as never
        );
        vi.mocked(prisma.acquaintanceEntry.findUnique).mockResolvedValue(
            entryRow as never
        );
        vi.mocked(prisma.acquaintanceEntry.update).mockResolvedValue({
            ...entryRow,
            text: 'n',
        } as never);

        expect(
            (
                await (
                    await entryById()
                ).PATCH(json('PATCH', { text: 'n' }), entryParams)
            ).status
        ).toBe(200);
        expect(
            vi.mocked(prisma.acquaintanceEntry.update).mock.calls[0][0].data
        ).toEqual({ text: 'n' });
        expect(
            (await (await entryById()).DELETE(json('DELETE'), entryParams))
                .status
        ).toBe(200);
        expect(prisma.acquaintanceEntry.delete).toHaveBeenCalledWith({
            where: { id: 'e1' },
        });
    });
});

describe('PUT /acquaintances/[id]/note', () => {
    const params = ctx({ acquaintanceId: 'a1' });

    const noteRow = {
        id: 'n1',
        authorUserId: 'u1',
        text: 'моя',
        updatedAt: new Date(0),
        author: { displayName: 'Аня' },
    };

    it('403s for players when the toggle is off', async () => {
        vi.mocked(prisma.campaign.findUnique).mockResolvedValue({
            acquaintancesEnabled: false,
        } as never);

        expect(
            (await (await noteRoute()).PUT(json('PUT', { text: 'x' }), params))
                .status
        ).toBe(403);
    });

    it('404s without leaking the name when the acquaintance is not revealed', async () => {
        vi.mocked(prisma.acquaintance.findUnique).mockResolvedValue(
            row({ name: 'Таємний', sourceSectionId: 's9' }) as never
        );

        const res = await (
            await noteRoute()
        ).PUT(json('PUT', { text: 'x' }), params);

        const text = await res.text();

        expect(res.status).toBe(404);
        expect(text).toContain('errors.acquaintanceNotFound');
        expect(text).not.toContain('Таємний');
        expect(prisma.acquaintanceNote.upsert).not.toHaveBeenCalled();
    });

    it("upserts the player's own note for a revealed acquaintance", async () => {
        vi.mocked(prisma.acquaintance.findUnique).mockResolvedValue(
            row() as never
        );
        vi.mocked(prisma.acquaintanceNote.upsert).mockResolvedValue(
            noteRow as never
        );

        const res = await (
            await noteRoute()
        ).PUT(json('PUT', { text: 'моя' }), params);

        expect(
            vi.mocked(prisma.acquaintanceNote.upsert).mock.calls[0][0].where
        ).toEqual({
            acquaintanceId_authorUserId: {
                acquaintanceId: 'a1',
                authorUserId: 'u1',
            },
        });
        expect(await res.json()).toMatchObject({
            id: 'n1',
            own: true,
            authorName: 'Аня',
            text: 'моя',
        });
    });

    it('deletes the own note for an empty text', async () => {
        vi.mocked(prisma.acquaintance.findUnique).mockResolvedValue(
            row() as never
        );

        const res = await (
            await noteRoute()
        ).PUT(json('PUT', { text: '   ' }), params);

        expect(prisma.acquaintanceNote.deleteMany).toHaveBeenCalledWith({
            where: { acquaintanceId: 'a1', authorUserId: 'u1' },
        });
        expect(await res.json()).toEqual({ deleted: true });
    });

    it('lets the DM write a note on a hidden acquaintance', async () => {
        vi.mocked(apiAuth.requireCampaignAccess).mockResolvedValue(dm);
        vi.mocked(prisma.acquaintance.findUnique).mockResolvedValue(
            row({ sourceSectionId: 's9' }) as never
        );
        vi.mocked(prisma.acquaintanceNote.upsert).mockResolvedValue({
            ...noteRow,
            authorUserId: 'dm',
        } as never);

        expect(
            (
                await (
                    await noteRoute()
                ).PUT(json('PUT', { text: 'план' }), params)
            ).status
        ).toBe(200);
        expect(
            vi.mocked(prisma.acquaintanceNote.upsert).mock.calls[0][0].where
        ).toEqual({
            acquaintanceId_authorUserId: {
                acquaintanceId: 'a1',
                authorUserId: 'dm',
            },
        });
    });

    it("keeps another player's note out of the GET list", async () => {
        vi.mocked(apiAuth.requireCampaignAccess).mockResolvedValue({
            userId: 'u2',
            isDM: false,
        } as never);
        vi.mocked(prisma.acquaintance.findMany).mockResolvedValue([
            row({ notes: [{ ...noteRow, authorUserId: 'u1' }] }),
        ] as never);

        const body = await (
            await (await collection()).GET(json('GET'), ctx())
        ).json();

        expect(body.items[0].notes).toEqual([]);
    });
});

describe('acquaintances: dedup, egress, PATCH consistency', () => {
    const params = ctx({ acquaintanceId: 'a1' });

    const charRow = row({ kind: 'character', characterId: 'ch1' });

    it('returns the existing acquaintance instead of creating a duplicate for the same character', async () => {
        vi.mocked(prisma.scenarioPage.findUnique).mockResolvedValue(
            pageRow as never
        );
        vi.mocked(prisma.character.findUnique).mockResolvedValue({
            campaignId: 'c1',
            name: 'Король',
        } as never);
        vi.mocked(prisma.acquaintance.findFirst).mockResolvedValue(
            row({ id: 'a5', kind: 'character', characterId: 'ch1' }) as never
        );

        const res = await (
            await collection()
        ).POST(
            json('POST', {
                kind: 'character',
                characterId: 'ch1',
                name: 'Король',
                sourcePageId: 'p1',
                sourceSectionId: 's1',
            }),
            ctx()
        );

        expect(res.status).toBe(200);
        expect((await res.json()).id).toBe('a5');
        expect(prisma.acquaintance.create).not.toHaveBeenCalled();
        expect(
            vi.mocked(prisma.acquaintance.findFirst).mock.calls[0][0]?.where
        ).toEqual({ campaignId: 'c1', characterId: 'ch1' });
    });

    it("loads only the viewing player's own notes, and all notes for the DM", async () => {
        vi.mocked(prisma.acquaintance.findMany).mockResolvedValue([]);

        await (await collection()).GET(json('GET'), ctx());

        expect(
            vi.mocked(prisma.acquaintance.findMany).mock.calls[0][0]?.include
        ).toMatchObject({ notes: { where: { authorUserId: 'u1' } } });

        vi.mocked(apiAuth.requireCampaignAccess).mockResolvedValue(dm);
        await (await collection()).GET(json('GET'), ctx());

        expect(
            vi.mocked(prisma.acquaintance.findMany).mock.calls[1][0]?.include
                ?.notes
        ).not.toHaveProperty('where');
    });

    it('checks ownership with a slim select instead of the full include', async () => {
        vi.mocked(prisma.acquaintance.findUnique).mockResolvedValue(
            row() as never
        );

        await (await single()).DELETE(json('DELETE'), params);

        const args = vi.mocked(prisma.acquaintance.findUnique).mock.calls[0][0];

        expect(args).toHaveProperty('select');
        expect(args).not.toHaveProperty('include');
    });

    it('rejects PATCH kind character without a character', async () => {
        vi.mocked(prisma.acquaintance.findUnique).mockResolvedValue(
            row() as never
        );

        expect(
            (
                await (
                    await single()
                ).PATCH(json('PATCH', { kind: 'character' }), params)
            ).status
        ).toBe(400);
        expect(prisma.acquaintance.update).not.toHaveBeenCalled();
    });

    it('clears the character when PATCH switches to micro', async () => {
        vi.mocked(prisma.acquaintance.findUnique).mockResolvedValue(
            charRow as never
        );
        vi.mocked(prisma.acquaintance.update).mockResolvedValue(row() as never);

        await (await single()).PATCH(json('PATCH', { kind: 'micro' }), params);

        expect(
            vi.mocked(prisma.acquaintance.update).mock.calls[0][0].data
        ).toMatchObject({ kind: 'micro', characterId: null });
    });

    it('403s PATCH with a character of another campaign', async () => {
        vi.mocked(prisma.acquaintance.findUnique).mockResolvedValue(
            charRow as never
        );
        vi.mocked(prisma.character.findUnique).mockResolvedValue({
            campaignId: 'other',
            name: 'X',
        } as never);

        expect(
            (
                await (
                    await single()
                ).PATCH(json('PATCH', { characterId: 'foreign' }), params)
            ).status
        ).toBe(403);
    });
});
