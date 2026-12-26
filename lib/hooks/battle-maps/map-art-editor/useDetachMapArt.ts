'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';

import type { useMapArtEditor } from './useMapArtEditor';

import { deleteMapArt } from '@/lib/api/battle-maps';
import type { useMapEditorDraft } from '@/lib/hooks/battle-maps/editor/useMapEditorDraft';
import type {
    MapIds,
    MapWrites,
} from '@/lib/hooks/battle-maps/editor/useMapWrites';
import { useWriteFailure } from '@/lib/hooks/battle-maps/editor/useWriteFailure';
import { useConfirm, type useSingleFlight } from '@/lib/hooks/common';
import type { MapArtRecord } from '@/types/maps/battle-map';

const NO_ART: MapArtRecord = {
    scene: null,
    sceneVersion: 0,
    bakedSceneVersion: null,
    bakedUrl: null,
    bakedAt: null,
};

/** Asks, deletes the stored art and empties the editor. */
export function useDetachMapArt(
    { campaignId, mapId }: MapIds,
    {
        write,
        singleFlight,
        art,
        draft,
        setRecord,
    }: {
        write: MapWrites['write'];
        singleFlight: ReturnType<typeof useSingleFlight>;
        art: Pick<ReturnType<typeof useMapArtEditor>, 'revision' | 'markSaved'>;
        draft: Pick<ReturnType<typeof useMapEditorDraft>, 'acceptDetach'>;
        setRecord(record: MapArtRecord): void;
    }
) {
    const t = useTranslations('maps.editor.art.confirmDetach');

    const confirm = useConfirm();

    const fail = useWriteFailure(campaignId);

    const [isPending, setIsPending] = useState(false);

    const run = async () => {
        const ok = await confirm({
            title: t('title'),
            description: t('body'),
            destructive: true,
        });

        if (!ok) return;

        setIsPending(true);

        try {
            await write({
                repeats: false,
                send: (expected) => deleteMapArt(campaignId, mapId, expected),
                accept: ({ version }) => {
                    draft.acceptDetach();
                    art.markSaved(null, art.revision);
                    setRecord(NO_ART);

                    return { version, sceneVersion: NO_ART.sceneVersion };
                },
            });
        } catch (error) {
            await fail(error);
        } finally {
            setIsPending(false);
        }
    };

    return { detach: () => void singleFlight(run), isPending };
}
