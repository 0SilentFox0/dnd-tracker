import { DEFAULT_SETTLEMENT_SIZE, type SettlementSizeId } from '@/lib/constants/terrain/settlement';
import { generateSettlement } from '@/lib/utils/terrain/generate/settlement';
import { createMaskSet, type MaskSet } from '@/lib/utils/terrain/mask/layers';
import { emptyLocationScene, settlementSize } from '@/lib/utils/terrain/settlement/scene';
import { worldMaskSize } from '@/lib/utils/terrain/world-size';
import type { GenerateRequest, SettlementKind, TerrainScene } from '@/types/terrain';

export interface LocationGenParams {
    kind: SettlementKind;
    size: SettlementSizeId;
    wall: boolean;
    river: boolean;
    coast: boolean;
    terrainOnly: boolean;
}

export const DEFAULT_LOCATION_PARAMS: LocationGenParams = {
    kind: 'village',
    size: DEFAULT_SETTLEMENT_SIZE.village,
    wall: true,
    river: true,
    coast: false,
    terrainOnly: false,
};

export type NameResolver = (parts: { prefix: number; suffix: number }, kind: SettlementKind) => { name: string; subtitle: string };

// The short edge snaps to 10 su so a preview and the full-size scene (aspects differ by rounding) generate the same model.
function modelSize(choice: SettlementSizeId, scene: { w: number; h: number }): { w: number; h: number } {
    const { w, h } = settlementSize(choice, scene);

    return { w, h: Math.max(10, Math.round(h / 10) * 10) };
}

export function generateLocationScene(
    req: Pick<GenerateRequest, 'seed' | 'size' | 'style'>,
    p: LocationGenParams,
    names: NameResolver
): { scene: TerrainScene; masks: MaskSet } {
    const dims = modelSize(p.size, req.size);

    const { settlement, nameParts } = generateSettlement({
        seedKey: String(req.seed),
        kind: p.kind,
        w: dims.w,
        h: dims.h,
        wall: p.wall,
        river: p.river,
        coast: p.coast,
        clear: p.terrainOnly,
    });

    const scene = emptyLocationScene(req.size, req.seed);

    scene.style = req.style;
    scene.settlement = { ...settlement, ...names(nameParts, p.kind) };

    const mask = worldMaskSize(req.size.w, req.size.h);

    return { scene, masks: createMaskSet(mask.w, mask.h, 1) };
}
