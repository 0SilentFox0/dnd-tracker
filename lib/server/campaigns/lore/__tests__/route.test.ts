import { NextResponse } from 'next/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const m = vi.hoisted(() => ({
    dm: vi.fn(),
    find: vi.fn(),
    create: vi.fn(),
    updateMany: vi.fn(),
    ownedPath: vi.fn(),
}));

vi.mock('@/lib/db', () => ({
    prisma: {
        campaignLore: {
            findUnique: m.find,
            create: m.create,
            updateMany: m.updateMany,
        },
    },
}));
vi.mock('@/lib/utils/api/api-auth', () => ({
    requireCampaignAccess: vi.fn(),
    requireDM: m.dm,
}));
vi.mock('@/lib/supabase/storage/world-map-storage', () => ({
    ownedLorePath: m.ownedPath,
}));
vi.mock('@/lib/utils/common/image-url', () => ({
    isHostedOnProjectStorage: (url: string) => url.startsWith('https://cdn/'),
    isBundledStaticAsset: () => false,
}));

import { GET, PATCH } from '@/app/api/campaigns/[id]/lore/route';
import { API_ERRORS } from '@/lib/constants/api-errors';
import {
    LORE_CHAPTERS_MAX,
    LORE_MAX_BYTES,
    LORE_TEMPLATES,
} from '@/lib/constants/campaign/lore';

const params = { params: Promise.resolve({ id: 'c1' }) };

const para = (text: string) => ({
    type: 'doc',
    content: [{ type: 'paragraph', content: [{ type: 'text', text }] }],
});

const chapter = (id: string, doc: unknown = para('text')) => ({
    id,
    title: `Chapter ${id}`,
    doc,
});

const read = () => GET(new Request('http://localhost/lore'), params);

const patch = (chapters: unknown[], expectedVersion = 1) =>
    PATCH(
        new Request('http://localhost/lore', {
            method: 'PATCH',
            body: JSON.stringify({ expectedVersion, chapters }),
        }),
        params
    );

const nothingWritten = () => {
    expect(m.create).not.toHaveBeenCalled();
    expect(m.updateMany).not.toHaveBeenCalled();
};

describe('/api/campaigns/[id]/lore', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        m.dm.mockResolvedValue({ userId: 'dm', isDM: true });
        m.find.mockResolvedValue(null);
        m.create.mockResolvedValue({});
        m.updateMany.mockResolvedValue({ count: 1 });
        m.ownedPath.mockReturnValue('c1/campaign-lore/a.webp');
    });

    it.each([403, 404])(
        'gives nothing to a non-DM (%i) and writes nothing',
        async (status) => {
            m.dm.mockResolvedValue(
                NextResponse.json({ error: 'no' }, { status })
            );

            expect((await read()).status).toBe(status);
            expect((await patch([chapter('a')])).status).toBe(status);
            expect(m.find).not.toHaveBeenCalled();
            nothingWritten();
        }
    );

    it('offers the empty templates before the first save', async () => {
        const body = await (await read()).json();

        expect(body.version).toBe(0);
        expect(
            body.chapters.map((c: { template: string }) => c.template)
        ).toEqual([...LORE_TEMPLATES]);
    });

    it('creates the row on the first save', async () => {
        const res = await patch([chapter('a')], 0);

        expect(await res.json()).toEqual({
            chapters: [chapter('a')],
            version: 1,
        });
        expect(m.create.mock.calls[0][0].data.campaignId).toBe('c1');
    });

    it('answers 409 to the second of two first saves', async () => {
        m.create.mockRejectedValue(
            Object.assign(new Error('unique'), { code: 'P2002' })
        );

        const res = await patch([chapter('a')], 0);

        expect(res.status).toBe(409);
        expect((await res.json()).error).toBe(API_ERRORS.LORE_CONFLICT);
        expect(m.updateMany).not.toHaveBeenCalled();
    });

    it('writes over the expected version only', async () => {
        const res = await patch([chapter('a')], 3);

        expect((await res.json()).version).toBe(4);
        expect(m.updateMany.mock.calls[0][0].where).toEqual({
            campaignId: 'c1',
            version: 3,
        });
    });

    it('answers 409 to a stale version', async () => {
        m.updateMany.mockResolvedValue({ count: 0 });

        expect((await patch([chapter('a')], 3)).status).toBe(409);
        expect(m.create).not.toHaveBeenCalled();
    });

    it.each([
        [
            'too many chapters',
            Array.from({ length: LORE_CHAPTERS_MAX + 1 }, (_, i) =>
                chapter(`c${i}`)
            ),
        ],
        [
            'too many bytes',
            // two bytes per letter: half as many characters are over the limit
            [chapter('a', para('ї'.repeat(LORE_MAX_BYTES / 2)))],
        ],
        ['repeated ids', [chapter('a'), chapter('a')]],
        [
            'a repeated template',
            [
                { ...chapter('a'), template: 'world' },
                { ...chapter('b'), template: 'world' },
            ],
        ],
        ['an untitled own chapter', [{ ...chapter('a'), title: '  ' }]],
        ['a long title', [{ ...chapter('a'), title: 'x'.repeat(81) }]],
        [
            'an image from elsewhere',
            [
                chapter('a', {
                    type: 'doc',
                    content: [
                        {
                            type: 'image',
                            attrs: { src: 'https://evil/a.webp' },
                        },
                    ],
                }),
            ],
        ],
    ])('answers 400 to %s', async (_, chapters) => {
        expect((await patch(chapters)).status).toBe(400);
        nothingWritten();
    });

    it('answers 400 to an image of another campaign', async () => {
        m.ownedPath.mockReturnValue(null);

        const res = await patch([
            chapter('a', {
                type: 'doc',
                content: [
                    {
                        type: 'image',
                        attrs: { src: 'https://cdn/c2/campaign-lore/a.webp' },
                    },
                ],
            }),
        ]);

        expect(res.status).toBe(400);
        expect((await res.json()).error).toBe(API_ERRORS.WORLD_IMAGE_FOREIGN);
        expect(m.ownedPath).toHaveBeenCalledWith(
            'c1',
            'https://cdn/c2/campaign-lore/a.webp'
        );
        nothingWritten();
    });
});
