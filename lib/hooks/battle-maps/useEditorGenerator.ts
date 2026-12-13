'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';

import { type MapGenerator, useMapGenerator } from './useMapGenerator';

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

    const generator = useMapGenerator({ fixedDims: dims });

    const [open, setOpenState] = useState(false);

    const setOpen = (next: boolean) => {
        if (next) art.setTool(null);

        setOpenState(next);
    };

    const { draft } = generator;

    const apply = async () => {
        const { scene } = draft;

        if (!scene) return;

        if (
            art.scene &&
            hasSceneContent(art.scene) &&
            !(await confirm({
                title: t('title'),
                description: t('body'),
                confirmLabel: t('confirm'),
                destructive: true,
            }))
        )
            return;

        art.replaceScene(scene);
        setOpenState(false);
    };

    const preview: ArtPreviewScene | null =
        open && draft.scene
            ? { scene: draft.scene, revision: draft.revision + 1 }
            : null;

    return { generator: generator satisfies MapGenerator, open, setOpen, apply, preview };
}

export type EditorGenerator = ReturnType<typeof useEditorGenerator>;
