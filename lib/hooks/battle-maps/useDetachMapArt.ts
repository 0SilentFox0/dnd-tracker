'use client';

import { useTranslations } from 'next-intl';

import { useDeleteMapArt } from './useMapArt';
import type { useMapArtEditor } from './useMapArtEditor';

import { useConfirm } from '@/lib/hooks/common';

const NO_ART = {
    scene: null,
    sceneVersion: 0,
    bakedSceneVersion: null,
    bakedUrl: null,
    bakedAt: null,
};

/** Asks, deletes the stored art and empties the editor. */
export function useDetachMapArt(
    art: Pick<ReturnType<typeof useMapArtEditor>, 'reset'>,
    ids: { campaignId: string; mapId: string }
) {
    const t = useTranslations('maps.editor.art.confirmDetach');

    const confirm = useConfirm();

    const remove = useDeleteMapArt(ids.campaignId, ids.mapId);

    const detach = async () => {
        const ok = await confirm({
            title: t('title'),
            description: t('body'),
            destructive: true,
        });

        if (!ok) return;

        await remove.mutateAsync();
        art.reset(NO_ART);
    };

    return { detach, isPending: remove.isPending };
}
