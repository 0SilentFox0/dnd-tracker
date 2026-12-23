'use client';

import { useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';

import { discardUploads, isRefused } from './discard-uploads';
import { terrainKeys } from './keys';

import { ApiError } from '@/lib/api/client';
import { getTerrainScene, putTerrainScene, uploadTerrainMask } from '@/lib/api/terrain';
import { API_ERRORS } from '@/lib/constants/api-errors';
import { battleMapKeys } from '@/lib/hooks/battle-maps/keys';
import type { BattleMapSaveInput } from '@/lib/schemas/battle-maps';
import { encodeMaskPng, maskKey } from '@/lib/utils/canvas/terrain/png';
import type { MaskSet } from '@/lib/utils/terrain/mask/layers';
import type {
    TerrainArtRecord,
    TerrainOwnerRef,
    TerrainScene,
} from '@/types/terrain';

export interface TerrainSaveInput {
    scene: TerrainScene;
    masks: MaskSet;
    dirtyMasks: Set<number>;
    battleSave?: BattleMapSaveInput;
}

/** `sceneVersion` is the stored version the session was opened from; the cache may hold a newer one from another tab. */
export function useTerrainSave(initialRef: TerrainOwnerRef | null, sceneVersion = 0) {
    const queryClient = useQueryClient();

    const [conflict, setConflict] = useState(false);

    const uploaded = useRef(new Map<string, string>());

    /** Battle uploads that no stored scene holds yet. */
    const unsaved = useRef(new Set<string>());

    const lastSaved = useRef<string[] | null>(null);

    const version = useRef(sceneVersion);

    const dropUnsaved = (campaignId: string, kept: readonly string[] = []) => {
        const dropped = [...unsaved.current].filter((url) => !kept.includes(url));

        unsaved.current.clear();

        for (const [key, url] of uploaded.current)
            if (dropped.includes(url)) uploaded.current.delete(key);

        void discardUploads(campaignId, dropped);
    };

    /** Makes the version stored now the base of the next save, which uploads again every mask that version dropped. */
    const rebase = async (scene: TerrainScene, ref: TerrainOwnerRef) => {
        const stored = await getTerrainScene(ref);

        const held = new Set(stored.scene?.masks);

        const saved = lastSaved.current ?? scene.masks;

        for (const [key, url] of uploaded.current)
            if (saved.includes(url) && !held.has(url)) uploaded.current.delete(key);

        lastSaved.current = saved.map((url) => (held.has(url) ? url : ''));
        version.current = stored.sceneVersion;
    };

    const save = async (
        input: TerrainSaveInput,
        owner?: TerrainOwnerRef
    ): Promise<TerrainArtRecord> => {
        const { scene, masks, dirtyMasks, battleSave } = input;

        const ref = owner ?? initialRef;

        if (!ref) throw new Error('terrain: save without an owner');

        const savedMasks = lastSaved.current ?? scene.masks;

        // marks move out for the request, so one that appears during it means the mask changed again
        const taken = new Set(dirtyMasks);

        const count = masks.data.length;

        dirtyMasks.clear();

        let sent = false;

        try {
            const urls: string[] = [];

            for (let i = 0; i < count; i++) {
                const kept = savedMasks[i];

                if (kept && !taken.has(i)) {
                    urls.push(kept);

                    continue;
                }

                const data = masks.data[i].slice();

                const key = await maskKey(data);

                let url = uploaded.current.get(key);

                if (!url) {
                    url = await uploadTerrainMask(
                        ref,
                        await encodeMaskPng(data, masks.w, masks.h)
                    );

                    uploaded.current.set(key, url);

                    if (ref.kind === 'battle') unsaved.current.add(url);
                }

                urls.push(url);
            }

            sent = true;

            const record = await putTerrainScene(ref, {
                scene: { ...scene, masks: urls },
                expectedSceneVersion: version.current,
                ...(battleSave ? { save: battleSave } : {}),
            });

            for (const [key, url] of uploaded.current)
                if (!urls.includes(url)) uploaded.current.delete(key);

            dropUnsaved(ref.campaignId, urls);
            lastSaved.current = urls;
            version.current = record.sceneVersion;
            setConflict(false);
            queryClient.setQueryData(terrainKeys.scene(ref), record);

            if (ref.kind === 'battle' && battleSave)
                void queryClient.invalidateQueries({
                    queryKey: battleMapKeys.all(ref.campaignId),
                });

            return record;
        } catch (error) {
            for (const mask of taken) dirtyMasks.add(mask);

            const conflicts = error instanceof ApiError && error.status === 409;

            setConflict(conflicts);

            // after a conflict the files wait for "overwrite with my version"
            if (!conflicts && (!sent || isRefused(error))) dropUnsaved(ref.campaignId);

            if (error instanceof ApiError && error.errorKey === API_ERRORS.TERRAIN_MASK_UNKNOWN) {
                uploaded.current.clear();
                lastSaved.current = [];
            }

            throw error;
        }
    };

    return { save, rebase, conflict };
}
