'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';

import { bakeAndUpload, type BakeStats } from './bakeAndUpload';
import type { useMapArtEditor } from './useMapArtEditor';

import { saveMapArt } from '@/lib/api/battle-maps';
import type { useMapEditorDraft } from '@/lib/hooks/battle-maps/editor/useMapEditorDraft';
import type { MapIds, MapWrites } from '@/lib/hooks/battle-maps/editor/useMapWrites';
import { useWriteFailure } from '@/lib/hooks/battle-maps/editor/useWriteFailure';
import { useNotify, type useSingleFlight } from '@/lib/hooks/common';
import type { BattleMapInput } from '@/lib/schemas/maps/battle-maps';
import { clipScene } from '@/lib/utils/battle/map-art';
import { showsBaked } from '@/lib/utils/battle/map-art/bake-size';
import { BakeError } from '@/lib/utils/canvas/map-art/bake';
import type { MapArtRecord } from '@/types/maps/battle-map';

type Phase = 'idle' | 'baking' | 'uploading' | 'saving';

export function useMapArtSave(
    { campaignId, mapId }: MapIds,
    {
        writes,
        singleFlight,
        draft,
        art,
        record,
        setRecord,
    }: {
        writes: MapWrites;
        singleFlight: ReturnType<typeof useSingleFlight>;
        draft: ReturnType<typeof useMapEditorDraft>;
        art: ReturnType<typeof useMapArtEditor>;
        /** The art as it is stored now. */
        record: MapArtRecord;
        setRecord(record: MapArtRecord): void;
    }
) {
    const t = useTranslations('maps.editor');

    const notify = useNotify();

    const fail = useWriteFailure(campaignId);

    const [phase, setPhase] = useState<Phase>('idle');

    const [lastBake, setLastBake] = useState<BakeStats | null>(null);

    const { map, value } = draft.editor.state;

    const needsBake =
        art.isDirty ||
        (record.scene !== null &&
            (record.bakedSceneVersion !== record.sceneVersion ||
                (map.background || null) !== (record.bakedUrl || null) ||
                !showsBaked(map)));

    const run = async (bake: boolean, askOnConflict = true): Promise<boolean> => {
        const name = draft.name.value.trim();

        if (!value || !art.scene || !name) return false;

        const { revision } = art;

        const scene = clipScene(art.scene, map);

        const { walls = [], bars = [], ...rest } = value;

        let uploaded: string | undefined;

        try {
            if (bake) {
                try {
                    const baked = await bakeAndUpload({
                        campaignId,
                        scene,
                        map: value,
                        seed: mapId,
                        onPhase: setPhase,
                    });

                    uploaded = baked.url;
                    setLastBake(baked.stats);
                } catch (e) {
                    if (!(e instanceof BakeError)) throw e;

                    void notify(t(`art.bakeFailed.${e.code}`));
                }
            }

            setPhase('saving');

            await writes.write({
                send: ({ version, sceneVersion, name: expectedName, saveId }) =>
                    saveMapArt(campaignId, mapId, {
                        save: {
                            name,
                            map: rest as BattleMapInput['map'],
                            walls,
                            bars,
                            expectedVersion: version,
                            expectedName,
                            saveId,
                        },
                        scene,
                        expectedSceneVersion: sceneVersion,
                        ...(uploaded && { bakedUrl: uploaded }),
                    }),
                accept: ({ brief, art: stored, patch }) => {
                    draft.acceptArt(patch);
                    art.markSaved(scene, revision);
                    setRecord(stored);

                    return { version: brief.version, sceneVersion: stored.sceneVersion, name: brief.name };
                },
            });

            return true;
        } catch (e) {
            return await fail(e, {
                picture: uploaded,
                ...(askOnConflict && {
                    overwrite: {
                        writes,
                        versions: ['version', 'sceneVersion'],
                        again: () => run(bake, false),
                    },
                }),
            });
        } finally {
            setPhase('idle');
        }
    };

    const save = async ({ bake = needsBake }: { bake?: boolean } = {}) =>
        (await singleFlight(() => run(bake))) ?? false;

    return { save, phase, needsBake, lastBake, isSaving: phase !== 'idle' };
}
