'use client';

import { useCallback, useMemo, useState } from 'react';
import { useTranslations } from 'next-intl';

import { useMapGenerator } from './useMapGenerator';

import { useConfirm } from '@/lib/hooks/common';
import { hasSceneContent, sceneFromMap } from '@/lib/utils/battle/map-art';
import type { MapDims } from '@/lib/utils/battle/map-art/scene';
import type { GeneratedBattle } from '@/lib/utils/terrain/generate/battle';
import type { BattleMapConfig } from '@/types/battle-grid';
import type { MapArtScene } from '@/types/battle-map';

type GeneratorMap = MapDims &
    Partial<
        Pick<BattleMapConfig, 'walls' | 'bars' | 'doors' | 'blocked' | 'background'>
    >;

export function useEditorGenerator({
    art,
    map,
    visible,
    terrainOwned,
    onGenerated,
}: {
    visible: boolean;
    art: {
        scene: MapArtScene | null;
        setTool(tool: null): void;
    };
    map: GeneratorMap;
    terrainOwned: boolean;
    onGenerated(result: GeneratedBattle): void;
}) {
    const t = useTranslations('maps.generator.confirmReplace');

    const confirm = useConfirm();

    const [open, setOpenState] = useState(false);

    const { cols, rows, gridType } = map;

    const dims = useMemo<MapDims>(
        () => ({ cols, rows, gridType }),
        [cols, rows, gridType]
    );

    const generator = useMapGenerator({ fixedDims: dims, enabled: open && visible });

    const { generated: draftGenerated } = generator.draft;

    const { scene: artScene, setTool } = art;

    const setOpen = useCallback(
        (next: boolean) => {
            if (next) setTool(null);

            setOpenState(next);
        },
        [setTool]
    );

    const apply = useCallback(async () => {
        if (!draftGenerated) return;

        const occupied =
            terrainOwned ||
            (artScene
                ? hasSceneContent(artScene)
                : hasSceneContent(sceneFromMap(map)) || !!map.background);

        if (
            occupied &&
            !(await confirm({
                title: t('title'),
                description: t('body'),
                confirmLabel: t('confirm'),
                destructive: true,
            }))
        )
            return;

        onGenerated(draftGenerated);
        setOpenState(false);
    }, [draftGenerated, artScene, terrainOwned, onGenerated, map, confirm, t]);

    return useMemo(
        () => ({ generator, open, setOpen, apply }),
        [generator, open, setOpen, apply]
    );
}

export type EditorGenerator = ReturnType<typeof useEditorGenerator>;
