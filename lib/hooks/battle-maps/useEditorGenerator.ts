'use client';

import { useCallback, useMemo, useState } from 'react';
import { useTranslations } from 'next-intl';

import { useMapGenerator } from './useMapGenerator';

import { useConfirm } from '@/lib/hooks/common';
import { hasSceneContent } from '@/lib/utils/battle/map-art';
import type { MapDims } from '@/lib/utils/battle/map-art/scene';
import type { MapArtScene } from '@/types/battle-map';

export interface ArtPreviewScene {
    scene: MapArtScene;
    revision: number;
}

export function useEditorGenerator({
    art,
    dims,
}: {
    art: {
        scene: MapArtScene | null;
        replaceScene(scene: MapArtScene): void;
        setTool(tool: null): void;
    };
    dims: MapDims;
}) {
    const t = useTranslations('maps.generator.confirmReplace');

    const confirm = useConfirm();

    const [open, setOpenState] = useState(false);

    const generator = useMapGenerator({ fixedDims: dims, enabled: open });

    const { scene: draftScene, revision } = generator.draft;

    const { scene: artScene, replaceScene, setTool } = art;

    const setOpen = useCallback(
        (next: boolean) => {
            if (next) setTool(null);

            setOpenState(next);
        },
        [setTool]
    );

    const apply = useCallback(async () => {
        if (!draftScene) return;

        if (
            artScene &&
            hasSceneContent(artScene) &&
            !(await confirm({
                title: t('title'),
                description: t('body'),
                confirmLabel: t('confirm'),
                destructive: true,
            }))
        )
            return;

        replaceScene(draftScene);
        setOpenState(false);
    }, [draftScene, artScene, replaceScene, confirm, t]);

    const preview = useMemo<ArtPreviewScene | null>(
        () =>
            open && draftScene
                ? { scene: draftScene, revision: revision + 1 }
                : null,
        [open, draftScene, revision]
    );

    return useMemo(
        () => ({ generator, open, setOpen, apply, preview }),
        [generator, open, setOpen, apply, preview]
    );
}

export type EditorGenerator = ReturnType<typeof useEditorGenerator>;
