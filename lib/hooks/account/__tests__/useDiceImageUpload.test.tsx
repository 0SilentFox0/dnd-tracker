// @vitest-environment happy-dom
import { act, renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const m = vi.hoisted(() => ({
    notify: vi.fn(),
    imageTicket: vi.fn(),
    commitImage: vi.fn(),
    uploadToSignedUrl: vi.fn(),
    crop: vi.fn(),
}));

vi.mock('@/lib/hooks/common', () => ({ useNotify: () => m.notify }));
vi.mock('@/lib/i18n/react/use-translator', () => ({
    useTranslator: () => (key: string) => key,
}));
vi.mock('@/lib/api/dice-style', () => ({
    diceStyleApi: { imageTicket: m.imageTicket, commitImage: m.commitImage },
}));
vi.mock('@/lib/supabase/client', () => ({
    createClient: () => ({
        storage: { from: () => ({ uploadToSignedUrl: m.uploadToSignedUrl }) },
    }),
}));
vi.mock('@/lib/utils/common/browser/image-resize', async (orig) => ({
    ...(await orig<typeof import('@/lib/utils/common/browser/image-resize')>()),
    cropSquareToBlob: m.crop,
}));

import { useDiceImageUpload } from '@/lib/hooks/account/useDiceImageUpload';

const file = (type: string) => new File(['x'], 'a', { type });

beforeEach(() => {
    vi.clearAllMocks();
    vi.spyOn(console, 'error').mockImplementation(() => {});
    m.imageTicket.mockResolvedValue({
        bucket: 'user-dice-images',
        path: 'u/1.webp',
        token: 'tok',
        contentType: 'image/webp',
        publicUrl: 'https://x/1.webp',
    });
    m.commitImage.mockResolvedValue({ imageUrl: 'https://x/1.webp' });
    m.uploadToSignedUrl.mockResolvedValue({ error: null });
    m.crop.mockResolvedValue(new Blob(['b'], { type: 'image/webp' }));
});

describe('useDiceImageUpload', () => {
    it('rejects svg without calling the API', async () => {
        const { result } = renderHook(() => useDiceImageUpload());

        let url: string | null = 'x';

        await act(async () => {
            url = await result.current.upload(file('image/svg+xml'));
        });

        expect(url).toBeNull();
        expect(m.notify).toHaveBeenCalledWith('profile.avatar.badType');
        expect(m.imageTicket).not.toHaveBeenCalled();
    });

    it('ticket -> upload -> commit, returns the public url', async () => {
        const { result } = renderHook(() => useDiceImageUpload());

        let url: string | null = null;

        await act(async () => {
            url = await result.current.upload(file('image/png'));
        });

        expect(url).toBe('https://x/1.webp');
        expect(m.imageTicket).toHaveBeenCalledWith('image/webp');
        expect(m.uploadToSignedUrl).toHaveBeenCalledWith(
            'u/1.webp',
            'tok',
            expect.any(Blob),
            expect.objectContaining({ cacheControl: expect.anything() })
        );
        expect(m.commitImage).toHaveBeenCalledWith('https://x/1.webp');
    });

    it('returns null and notifies when the upload fails', async () => {
        m.uploadToSignedUrl.mockResolvedValue({ error: new Error('x') });

        const { result } = renderHook(() => useDiceImageUpload());

        let url: string | null = 'x';

        await act(async () => {
            url = await result.current.upload(file('image/png'));
        });

        expect(url).toBeNull();
        expect(m.notify).toHaveBeenCalledWith('profile.avatar.failed');
    });
});
