import { beforeEach, describe, expect, it, vi } from 'vitest';

const m = vi.hoisted(() => ({ rate: vi.fn(), ticket: vi.fn() }));

vi.mock('@/lib/utils/api/api-auth', () => ({
    requireDM: vi.fn(async () => ({ userId: 'dm', isDM: true })),
}));
vi.mock('@/lib/utils/api/request/rate-limit', async (orig) => ({
    ...(await orig<typeof import('@/lib/utils/api/request/rate-limit')>()),
    checkRateLimit: m.rate,
}));
vi.mock('@/lib/server/audio/track-store', async (orig) => ({
    ...(await orig<typeof import('@/lib/server/audio/track-store')>()),
    assertTrackRoom: vi.fn(),
}));
vi.mock('@/lib/supabase/storage/battle-music-storage', async (orig) => ({
    ...(await orig<
        typeof import('@/lib/supabase/storage/battle-music-storage')
    >()),
    createTrackUploadTicket: m.ticket,
}));
vi.mock('@/lib/supabase/storage/scene-slide-storage', async (orig) => ({
    ...(await orig<
        typeof import('@/lib/supabase/storage/scene-slide-storage')
    >()),
    createSlideUploadTicket: m.ticket,
}));
vi.mock('@/lib/supabase/storage/world-map-storage', async (orig) => ({
    ...(await orig<
        typeof import('@/lib/supabase/storage/world-map-storage')
    >()),
    createWorldMapUploadTicket: m.ticket,
    createLocationUploadTicket: m.ticket,
    createUnitProfileUploadTicket: m.ticket,
    createSpellProfileUploadTicket: m.ticket,
    createTerrainMaskUploadTicket: m.ticket,
}));

import { POST as slide } from '@/app/api/campaigns/[id]/decks/upload-url/route';
import { POST as track } from '@/app/api/campaigns/[id]/tracks/upload-url/route';
import { POST as world } from '@/app/api/campaigns/[id]/world/upload-url/route';

const image = { contentType: 'image/webp', size: 100 };

const CASES = [
    [
        'track-upload',
        track,
        { name: 'a.mp3', size: 100, contentType: 'audio/mpeg' },
    ],
    ['slide-upload', slide, image],
    ['world-map-upload', world, { ...image, kind: 'map' }],
    ['world-location-upload', world, { ...image, kind: 'location' }],
    ['world-unitProfile-upload', world, { ...image, kind: 'unitProfile' }],
    ['world-spellProfile-upload', world, { ...image, kind: 'spellProfile' }],
    [
        'world-terrainMask-upload',
        world,
        { contentType: 'image/png', size: 100, kind: 'terrainMask' },
    ],
] as const;

const call = (post: (typeof CASES)[number][1], body: unknown) =>
    post(
        new Request('http://x', { method: 'POST', body: JSON.stringify(body) }),
        { params: Promise.resolve({ id: 'camp1' }) }
    );

beforeEach(() => {
    m.rate.mockReset().mockResolvedValue({ allowed: true });
    m.ticket.mockReset().mockResolvedValue({ ok: true, value: { path: 'p' } });
});

describe.each(CASES)('%s', (scope, post, body) => {
    it('counts the ticket against the user', async () => {
        expect((await call(post, body)).status).toBe(200);
        expect(m.rate).toHaveBeenCalledWith(
            expect.objectContaining({ userId: 'dm', scope })
        );
    });

    it('answers 429 without a ticket past the limit', async () => {
        m.rate.mockResolvedValue({
            allowed: false,
            count: 1,
            limit: 1,
            retryAfterSeconds: 9,
        });

        expect((await call(post, body)).status).toBe(429);
        expect(m.ticket).not.toHaveBeenCalled();
    });
});
