'use client';

import { useTranslations } from 'next-intl';

import { useGeneratedMapSave } from './useGeneratedMapSave';
import { useMapGenerator } from './useMapGenerator';

import { useNotify } from '@/lib/hooks/common';
import type { MapDims } from '@/lib/utils/battle/map-art/scene';
import { errorMessage } from '@/lib/utils/common/error-message';

export function useGeneratorSetup(
    campaignId: string,
    onSaved: (mapId: string) => void,
    initialDims?: MapDims
) {
    const t = useTranslations('maps');

    const notify = useNotify();

    const generator = useMapGenerator({ initialDims });

    const { save, isPending } = useGeneratedMapSave(campaignId);

    const { scene } = generator.draft;

    const { dims } = generator.size;

    const { biome } = generator.params;

    const run = async () => {
        if (!scene) return;

        try {
            const { brief, bakeError } = await save({
                scene,
                dims,
                name: t('generator.mapName', {
                    biome: t(`generator.biomes.${biome}`),
                    cols: dims.cols,
                    rows: dims.rows,
                }),
            });

            if (bakeError) void notify(t(`editor.art.bakeFailed.${bakeError}`));

            onSaved(brief.id);
        } catch (e) {
            void notify(errorMessage(e, t('generator.saveFailed')));
        }
    };

    return { generator, accept: { run, isPending } };
}
