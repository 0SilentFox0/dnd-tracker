import type { SettlementSizeId } from '@/lib/constants/terrain/settlement';
import { generateSettlement } from '@/lib/utils/terrain/generate/settlement';
import type { LocationGenParams, SettlementNames } from '@/lib/utils/terrain/generate/settlement/params';
import { createMaskSet, type MaskSet } from '@/lib/utils/terrain/mask/layers';
import { emptyLocationScene, settlementSize } from '@/lib/utils/terrain/settlement/scene';
import { worldMaskSize } from '@/lib/utils/terrain/world-size';
import type { GenerateRequest, TerrainScene } from '@/types/maps/terrain';

// The short edge snaps to 10 su so a preview and the full-size scene (aspects differ by rounding) generate the same model.
function modelSize(choice: SettlementSizeId, scene: { w: number; h: number }): { w: number; h: number } {
    const { w, h } = settlementSize(choice, scene);

    return { w, h: Math.max(10, Math.round(h / 10) * 10) };
}

export function generateLocationScene(
    req: Pick<GenerateRequest, 'seed' | 'size' | 'style'>,
    p: LocationGenParams,
    names: SettlementNames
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
    scene.settlement = {
        ...settlement,
        name: `${names.prefix[nameParts.prefix]}${names.suffix[nameParts.suffix]}`,
        subtitle: names.subtitle,
    };

    const mask = worldMaskSize(req.size.w, req.size.h);

    return { scene, masks: createMaskSet(mask.w, mask.h, 1) };
}
