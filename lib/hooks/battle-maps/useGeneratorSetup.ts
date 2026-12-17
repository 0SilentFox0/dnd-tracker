'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';

import { useGeneratedTerrainSetup } from './useGeneratedTerrainSetup';
import { useMapGenerator } from './useMapGenerator';

import type { MapDims } from '@/lib/utils/battle/map-art/scene';
import { generateBattleTerrain,type GeneratedBattle } from '@/lib/utils/terrain/generate/battle';

export function useGeneratorSetup(
    campaignId: string,
    onSaved: (mapId: string) => void,
    initialDims?: MapDims
) {
    const t = useTranslations('maps');

    const generator = useMapGenerator({ initialDims });

    const [generated, setGenerated] = useState<GeneratedBattle | null>(null);

    const { scene } = generator.draft;

    const { dims } = generator.size;

    const { params } = generator;

    const owner = useGeneratedTerrainSetup(
        campaignId,
        dims,
        t('generator.mapName', {
            biome: t(`generator.biomes.${params.biome}`),
            cols: dims.cols,
            rows: dims.rows,
        })
    );

    const run = () => {
        if (!scene) return;

        setGenerated(
            generateBattleTerrain({
                seed: params.seed,
                cols: dims.cols,
                rows: dims.rows,
                biome: params.biome,
                grid: dims.gridType ?? 'square',
                params: {
                    site: params.site,
                    water: params.water,
                    road: params.road,
                    density: params.density,
                    timeOfDay: params.timeOfDay,
                },
            })
        );
    };

    const close = (saved: boolean) => {
        const mapId = owner.mapId();

        setGenerated(null);

        if (saved && mapId) onSaved(mapId);
        else void owner.discard();
    };

    return {
        generator,
        accept: { run, isPending: false },
        terrain: generated && { generated, owner, close },
    };
}
