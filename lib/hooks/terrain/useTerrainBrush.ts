import { useState } from 'react';

import { MAX_TERRAIN_MATERIALS, type TerrainBrush } from './editor-types';
import type { TerrainDraft } from './useTerrainDraft';

import { materialsFor } from '@/lib/constants/terrain';
import { STAMP_CATALOG } from '@/lib/constants/terrain/stamps';
import { clamp } from '@/lib/utils/common/clamp';
import type { MaterialId, StampType, TerrainMode, TerrainScene } from '@/types/terrain';

interface Args {
    scene: TerrainScene;
    mode: TerrainMode;
    stampTypes?: readonly string[];
    draft: TerrainDraft;
}

/** What the core tools paint with. */
export function useTerrainBrush({ scene, mode, stampTypes, draft }: Args) {
    const [brush, setBrush] = useState<TerrainBrush>({
        size: Math.max(4, Math.round(scene.size.w / 40)),
        softness: 0.5,
        density: 0.5,
    });

    const [material, setMaterial] = useState<MaterialId>(
        () => materialsFor(mode).find((m) => m.id !== scene.base)?.id ?? scene.base
    );

    const [materialErase, setMaterialErase] = useState(false);

    const [stampType, setStampType] = useState<StampType>(
        () => Object.keys(STAMP_CATALOG[scene.style]).find((type) => !stampTypes || stampTypes.includes(type)) ?? ''
    );

    return {
        brush,
        setBrush: (patch: Partial<TerrainBrush>) =>
            setBrush((b) => ({
                size: clamp(patch.size ?? b.size, 1, scene.size.w),
                softness: clamp(patch.softness ?? b.softness, 0, 1),
                density: clamp(patch.density ?? b.density, 0, 1),
            })),
        material,
        setMaterial: (id: MaterialId) => {
            const { materials } = draft.current();

            if (materials.includes(id) || materials.length < MAX_TERRAIN_MATERIALS) setMaterial(id);
        },
        materialErase,
        setMaterialErase,
        stampType,
        setStampType,
    };
}
