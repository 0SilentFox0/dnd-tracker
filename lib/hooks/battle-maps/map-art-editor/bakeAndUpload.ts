import { uploadBattleMapBackground } from '@/lib/api/battle-map-background';
import { artTextureUrls, loadArtAssets } from '@/lib/utils/canvas/map-art/assets';
import { bakeScene } from '@/lib/utils/canvas/map-art/bake';
import type { MapArtScene } from '@/types/maps/battle-map';

type BakeMap = Parameters<typeof bakeScene>[0]['map'];

export interface BakeStats {
    ms: number;
    cellPx: number;
    bytes: number;
}

export async function bakeAndUpload(input: {
    campaignId: string;
    scene: MapArtScene;
    map: BakeMap;
    seed: string;
    onPhase?: (phase: 'baking' | 'uploading') => void;
}): Promise<{ url: string; stats: BakeStats }> {
    const { campaignId, scene, map, seed, onPhase } = input;

    onPhase?.('baking');

    const assets = await loadArtAssets(artTextureUrls(scene));

    const baked = await bakeScene({ scene, map, seed, assets });

    onPhase?.('uploading');

    const url = await uploadBattleMapBackground(campaignId, baked.blob);

    return {
        url,
        stats: { ms: baked.ms, cellPx: baked.cellPx, bytes: baked.blob.size },
    };
}
