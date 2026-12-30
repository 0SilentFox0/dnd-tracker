// @vitest-environment happy-dom
import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { useLocationImageUpload } from '../useLocationImageUpload';

import {
    uploadCampaignLoreImage,
    uploadLocationImage,
} from '@/lib/api/world';
import {
    LOCATION_BANNER_MAX_EDGE_PX,
    LOCATION_IMAGE_MAX_EDGE_PX,
} from '@/lib/constants/campaign/world';
import { resizeImageToBlob } from '@/lib/utils/common/browser/image-resize';

vi.mock('@/lib/api/world', () => ({
    uploadLocationImage: vi.fn(),
    uploadCampaignLoreImage: vi.fn(),
}));
vi.mock('@/lib/utils/common/browser/image-resize', async (orig) => ({
    ...(await orig<object>()),
    resizeImageToBlob: vi.fn(),
}));

const image = () => new File(['x'], 'm.png', { type: 'image/png' });

describe('useLocationImageUpload', () => {
    beforeEach(() => {
        vi.mocked(resizeImageToBlob).mockResolvedValue(
            new Blob(['y'], { type: 'image/webp' })
        );
        vi.mocked(uploadLocationImage).mockResolvedValue('https://x/l.webp');
    });

    afterEach(() => vi.clearAllMocks());

    it.each([
        ['banner', LOCATION_BANNER_MAX_EDGE_PX],
        ['inline', LOCATION_IMAGE_MAX_EDGE_PX],
    ] as const)('resizes a %s to its edge limit', async (kind, edge) => {
        const { result } = renderHook(() => useLocationImageUpload('c1'));

        let url = '';

        await act(async () => {
            url = await result.current.upload(image(), kind);
        });

        expect(url).toBe('https://x/l.webp');
        expect(vi.mocked(resizeImageToBlob).mock.calls[0][1]).toBe(edge);
        expect(result.current.uploading).toBe(false);
    });

    it('rejects a non-image file without uploading', async () => {
        const { result } = renderHook(() => useLocationImageUpload('c1'));

        await expect(
            result.current.upload(
                new File(['x'], 'a.txt', { type: 'text/plain' }),
                'banner'
            )
        ).rejects.toThrow();
        expect(uploadLocationImage).not.toHaveBeenCalled();
    });

    it('sends a lore picture to the lore folder', async () => {
        const { result } = renderHook(() =>
            useLocationImageUpload('c1', 'campaignLore')
        );

        await act(async () => {
            await result.current.upload(image(), 'inline');
        });

        expect(uploadCampaignLoreImage).toHaveBeenCalledOnce();
        expect(uploadLocationImage).not.toHaveBeenCalled();
    });
});
