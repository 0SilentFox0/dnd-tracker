import { beforeEach, describe, expect, it, vi } from 'vitest';

import { bakeAndUpload } from '../map-art-editor/bakeAndUpload';

import { uploadBattleMapBackground } from '@/lib/api/battle-map-background';
import { emptyScene } from '@/lib/utils/battle/map-art';
import { BakeError, bakeScene } from '@/lib/utils/canvas/map-art/bake';

vi.mock('@/lib/api/battle-map-background', () => ({
    uploadBattleMapBackground: vi.fn(),
}));
vi.mock('@/lib/utils/canvas/map-art/bake', async (orig) => ({
    ...(await orig<object>()),
    bakeScene: vi.fn(),
}));
vi.mock('@/lib/utils/canvas/map-art/assets', () => ({
    artTextureUrls: () => [],
    loadArtAssets: async () => ({ get: () => undefined }),
}));

const input = {
    campaignId: 'c1',
    scene: emptyScene(),
    map: { cols: 4, rows: 4, gridType: 'square' as const, background: null },
    seed: 'm1',
};

beforeEach(() => vi.clearAllMocks());

describe('bakeAndUpload', () => {
    it('uploads the baked blob and reports stats', async () => {
        const blob = new Blob(['x'], { type: 'image/webp' });

        vi.mocked(bakeScene).mockResolvedValue({ blob, cellPx: 64, width: 1, height: 1, ms: 12 });
        vi.mocked(uploadBattleMapBackground).mockResolvedValue('https://cdn.test/new.webp');

        const phases: string[] = [];

        const result = await bakeAndUpload({ ...input, onPhase: (p) => phases.push(p) });

        expect(result).toEqual({
            url: 'https://cdn.test/new.webp',
            stats: { ms: 12, cellPx: 64, bytes: blob.size },
        });
        expect(uploadBattleMapBackground).toHaveBeenCalledWith('c1', blob);
        expect(phases).toEqual(['baking', 'uploading']);
    });

    it('lets a BakeError through without uploading', async () => {
        vi.mocked(bakeScene).mockRejectedValue(new BakeError('too-large'));

        await expect(bakeAndUpload(input)).rejects.toBeInstanceOf(BakeError);
        expect(uploadBattleMapBackground).not.toHaveBeenCalled();
    });
});
