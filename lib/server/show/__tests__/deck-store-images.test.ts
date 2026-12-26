import { beforeEach, describe, expect, it, vi } from 'vitest';

const resolveImageForPersistence = vi.hoisted(() => vi.fn());

vi.mock('@/lib/db', () => ({ prisma: {} }));
vi.mock('@/lib/supabase/admin', () => ({ createAdminClient: () => ({}) }));

const removeSlideFiles = vi.hoisted(() => vi.fn());

vi.mock('@/lib/supabase/storage/scene-slide-storage', () => ({
    removeSlideFiles,
    ensureSlidesBucket: async () => ({ ok: true, value: undefined }),
}));
vi.mock('@/lib/utils/common/image-url', async (original) => ({
    ...(await original<object>()),
    isHostedOnProjectStorage: () => false,
}));
vi.mock('@/lib/supabase/storage/image-storage', () => ({
    resolveImageForPersistence,
}));

import { API_ERRORS } from '@/lib/constants/api-errors';
import { persistSlideImages } from '@/lib/server/show/deck-store';
import type { Slide } from '@/types/media/show';

const slide = (imageUrl: string) => ({ imageUrl }) as Slide;

describe('persistSlideImages failure', () => {
    beforeEach(() => resolveImageForPersistence.mockReset());

    it('returns a key with index and detail params, not a concatenated string', async () => {
        resolveImageForPersistence.mockResolvedValue({
            ok: false,
            message: API_ERRORS.SAFE_FETCH_FAILED,
        });

        const result = await persistSlideImages(
            'c1',
            [slide('https://x/a.png'), slide('https://x/b.png')],
            []
        );

        expect(result).toEqual({
            ok: false,
            message: API_ERRORS.SLIDE_IMAGE_FAILED,
            params: { index: 1, detail: API_ERRORS.SAFE_FETCH_FAILED },
        });
    });
});

describe('persistSlideImages partial failure', () => {
    it('removes what it had already copied when a later picture fails', async () => {
        resolveImageForPersistence.mockReset();
        resolveImageForPersistence
            .mockResolvedValueOnce({ ok: true, value: 'https://hosted/a.webp' })
            .mockResolvedValueOnce({
                ok: false,
                message: API_ERRORS.SAFE_FETCH_FAILED,
            });

        await persistSlideImages(
            'c1',
            [slide('https://x/a.png'), slide('https://x/b.png')],
            []
        );

        expect(removeSlideFiles).toHaveBeenCalledWith('c1', [
            'https://hosted/a.webp',
        ]);
    });
});

describe('persistSlideImages with text slides', () => {
    it('skips slides without imageUrl', async () => {
        resolveImageForPersistence.mockReset();

        const text = { id: 'slide-0001', kind: 'text', text: 'Hi' } as Slide;

        const result = await persistSlideImages('c1', [text], []);

        expect(result).toEqual({ ok: true, value: [text] });
        expect(resolveImageForPersistence).not.toHaveBeenCalled();
    });
});

describe('persistSlideImages with overlays', () => {
    it('mirrors a foreign upload overlay and rewrites its url', async () => {
        resolveImageForPersistence.mockReset();
        resolveImageForPersistence.mockResolvedValue({
            ok: true,
            value: 'https://hosted/ov.webp',
        });

        const withOverlay: Slide = {
            id: 'slide-0001',
            imageUrl: 'https://hosted-already/a.webp',
            layers: [
                {
                    id: 'layer-o1',
                    type: 'image',
                    start: 'auto',
                    appear: 'none',
                    box: { x: 0, y: 0, w: 0.2, h: 0.2 },
                    src: { kind: 'upload', url: 'https://x/ov.png' },
                },
            ],
        };

        const known = [
            { id: 'slide-0001', imageUrl: 'https://hosted-already/a.webp' },
        ];

        const result = await persistSlideImages('c1', [withOverlay], known);

        expect(resolveImageForPersistence).toHaveBeenCalledTimes(1);
        expect(resolveImageForPersistence.mock.calls[0][0]).toBe(
            'https://x/ov.png'
        );

        const out = result.ok ? result.value[0] : null;

        const layer = out?.layers?.[0];

        expect(layer?.type === 'image' && layer.src.url).toBe(
            'https://hosted/ov.webp'
        );
    });
});
