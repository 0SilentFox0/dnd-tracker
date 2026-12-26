import { NextResponse } from 'next/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { copySlidesHandler } from '../copy-slides-handler';

const requireDM = vi.fn();

const findUnique = vi.fn();

const saveDeckRecord = vi.fn();

const afterMock = vi.fn();

vi.mock('next/server', async (orig) => ({
    ...(await orig<typeof import('next/server')>()),
    after: (fn: () => void) => afterMock(fn),
}));
vi.mock('@/lib/utils/api/api-auth', () => ({
    requireDM: (id: string) => requireDM(id),
    requireCampaignAccess: vi.fn(),
}));
vi.mock('@/lib/db', () => ({
    prisma: { slideDeck: { findUnique: (a: unknown) => findUnique(a) } },
}));
vi.mock('@/lib/server/show/deck-operations', () => ({
    saveDeckRecord: (...a: unknown[]) => saveDeckRecord(...a),
}));
vi.mock('@/lib/server/show/show-store', () => ({
    readShowState: vi.fn(async () => null),
    writeShowState: vi.fn(),
    publishShow: vi.fn(),
}));
vi.mock('@/lib/supabase/storage/scene-slide-storage', () => ({
    createSlideUploadTicket: vi.fn(),
    removeSlideFiles: vi.fn(),
}));

const slide = (n: number) => ({
    id: `slide-${String(n).padStart(4, '0')}`,
    imageUrl: `https://x/${n}.webp`,
});

const row = (id: string, campaignId: string, slides: unknown[]) => ({
    id,
    campaignId,
    title: id,
    scenarioPageId: null,
    slides,
    updatedAt: new Date('2026-01-01T00:00:00.000Z'),
});

const call = (body: unknown) =>
    copySlidesHandler(
        new Request('http://x', {
            method: 'POST',
            body: JSON.stringify(body),
        }),
        'c1',
        'dT'
    );

const body = { fromDeckId: 'dS', slideIds: ['slide-0001'] };

function decks(map: Record<string, ReturnType<typeof row>>) {
    findUnique.mockImplementation(async ({ where }) => map[where.id] ?? null);
}

beforeEach(() => {
    vi.clearAllMocks();
    requireDM.mockResolvedValue({ isDM: true });
});

describe('copySlidesHandler', () => {
    it('player gets 403', async () => {
        requireDM.mockResolvedValue(
            NextResponse.json({ error: 'x' }, { status: 403 })
        );

        expect((await call(body)).status).toBe(403);
    });

    it('source from another campaign is 404', async () => {
        decks({
            dT: row('dT', 'c1', []),
            dS: row('dS', 'other', [slide(1)]),
        });

        expect((await call(body)).status).toBe(404);
        expect(saveDeckRecord).not.toHaveBeenCalled();
    });

    it('copying 3 into a 99-slide deck is 400 with no write', async () => {
        decks({
            dT: row(
                'dT',
                'c1',
                Array.from({ length: 99 }, (_, i) => slide(i + 10))
            ),
            dS: row('dS', 'c1', [slide(1), slide(2), slide(3)]),
        });

        const res = await call({
            fromDeckId: 'dS',
            slideIds: ['slide-0001', 'slide-0002', 'slide-0003'],
        });

        expect(res.status).toBe(400);
        expect(saveDeckRecord).not.toHaveBeenCalled();
    });

    it('CAS miss is 409', async () => {
        decks({ dT: row('dT', 'c1', []), dS: row('dS', 'c1', [slide(1)]) });
        saveDeckRecord.mockResolvedValue(null);

        expect((await call(body)).status).toBe(409);
    });

    it('success returns the deck with appended slides and schedules after()', async () => {
        decks({ dT: row('dT', 'c1', []), dS: row('dS', 'c1', [slide(1)]) });
        saveDeckRecord.mockImplementation(async (...a: unknown[]) =>
            row('dT', 'c1', a[4] as unknown[])
        );

        const res = await call(body);

        expect(res.status).toBe(200);

        const json = await res.json();

        expect(json.slides).toHaveLength(1);
        expect(json.slides[0].imageUrl).toBe('https://x/1.webp');
        expect(json.slides[0].id).not.toBe('slide-0001');
        expect(afterMock).toHaveBeenCalledTimes(1);
    });
});
