'use client';

import { useEffect, useMemo, useRef, useState } from 'react';

import type { MapWrites } from './useMapWrites';
import { useWriteFailure } from './useWriteFailure';

import { uploadBattleMapBackground } from '@/lib/api/battle-map-background';
import { updateBattleMap } from '@/lib/api/battle-maps';
import { MAP_LIMITS } from '@/lib/constants/battle/map-limits';
import { useBattleMapEditor } from '@/lib/hooks/battles/setup/map/useBattleMapEditor';
import { isRefused, useSingleFlight } from '@/lib/hooks/common';
import type { BattleMapInput } from '@/lib/schemas/maps/battle-maps';
import {
    withArtPatch,
    withoutArt,
} from '@/lib/utils/battle/map-art/draft-patch';
import { normalizeUvttBackground } from '@/lib/utils/battle/uvtt/normalize-background';
import { stableStringify } from '@/lib/utils/common/records/stable-stringify';
import type { BattleMapConfig } from '@/types/battle/grid';
import type { ArtMapPatch, BattleMapFull } from '@/types/maps/battle-map';

interface MapDraft {
    name: string;
    map: BattleMapConfig;
}

/** A local picture stays uploaded under one address until its save is answered. */
function useDraftPicture(campaignId: string) {
    const uploaded = useRef<{ local: string; url: string } | null>(null);

    const store = async (background: string | null) => {
        if (!background?.startsWith('data:')) return background;

        if (uploaded.current?.local !== background) {
            const picture = await normalizeUvttBackground(background);

            uploaded.current = {
                local: background,
                url: await uploadBattleMapBackground(campaignId, picture),
            };
        }

        return uploaded.current.url;
    };

    return { uploaded, store };
}

function useSavedDraft(current: MapDraft) {
    const [saved, setSaved] = useState(current);

    // answers can come one after another without a render between them
    const latest = useRef(saved);

    const savedText = useMemo(() => stableStringify(saved), [saved]);

    return {
        saved,
        latest,
        isDirty: stableStringify(current) !== savedText,
        set: (next: MapDraft) => {
            latest.current = next;
            setSaved(next);
        },
    };
}

function mapPut(
    campaignId: string,
    mapId: string,
    { name, map }: MapDraft,
    background: string | null | undefined
) {
    const { walls = [], bars = [], ...rest } = map;

    return ({
        version,
        name: expectedName,
        saveId,
    }: {
        version: number;
        name: string;
        saveId: string;
    }) =>
        updateBattleMap(campaignId, mapId, {
            name,
            // runtime-only zones never exist on a library map
            map: { ...rest, background } as BattleMapInput['map'],
            walls,
            bars,
            expectedVersion: version,
            expectedName,
            saveId,
        });
}

export function useMapEditorDraft(
    campaignId: string,
    source: BattleMapFull,
    writes: MapWrites,
    bakedUrl: string | null = null
) {
    const fail = useWriteFailure(campaignId);

    const singleFlight = useSingleFlight();

    const editor = useBattleMapEditor(
        { ...source.map, walls: source.walls, bars: source.bars },
        {
            maxSide: {
                photo: MAP_LIMITS.tileMaxSide,
                tile: MAP_LIMITS.tileMaxSide,
            },
            bakedUrl,
        }
    );

    const { map, value } = editor.state;

    const backgroundRef = useRef(map.background);

    useEffect(() => {
        backgroundRef.current = map.background;
    }, [map.background]);

    const [name, setName] = useState(source.name);

    const current: MapDraft = { name: name.trim(), map };

    const { saved, latest, isDirty, set: setSaved } = useSavedDraft(current);

    const [justSaved, setJustSaved] = useState(false);

    const [isSaving, setIsSaving] = useState(false);

    const { uploaded, store } = useDraftPicture(campaignId);

    const accept = (next: MapDraft) => {
        setSaved(next);
        setJustSaved(true);
    };

    const run = async (
        sent: MapDraft,
        askOnConflict = true
    ): Promise<boolean> => {
        const { map: rest } = sent;

        setIsSaving(true);

        try {
            const background = await store(rest.background);

            await writes.write({
                send: mapPut(campaignId, source.id, sent, background),
                accept: (brief) => {
                    if (
                        background !== rest.background &&
                        backgroundRef.current === rest.background
                    )
                        editor.actions.replaceBackground(background);

                    uploaded.current = null;
                    accept({ ...sent, map: { ...sent.map, background } });

                    return { version: brief.version, name: brief.name };
                },
            });

            return true;
        } catch (error) {
            const picture = uploaded.current?.url;

            if (isRefused(error)) uploaded.current = null;

            return await fail(error, {
                picture,
                ...(askOnConflict && {
                    overwrite: {
                        writes,
                        versions: ['version'],
                        again: () => run(sent, false),
                    },
                }),
            });
        } finally {
            setIsSaving(false);
        }
    };

    const save = async () =>
        value && current.name
            ? ((await singleFlight(() => run(current))) ?? false)
            : false;

    return {
        editor,
        name: {
            value: name,
            set: (v: string) => {
                setName(v);
                setJustSaved(false);
            },
        },
        isDirty,
        justSaved: justSaved && !isDirty,
        isSaving,
        /** The size objects can be saved for. */
        savedSize: saved.map,
        /** `patch` is what an art save of this very draft left on the map. */
        acceptArt: (patch: ArtMapPatch) => {
            editor.actions.applyArt(patch, [map, latest.current.map]);
            accept({ ...current, map: withArtPatch(map, patch) });
        },
        acceptDetach: () => {
            editor.actions.dropArt();
            setSaved({
                ...latest.current,
                map: withoutArt(latest.current.map),
            });
        },
        canSave: isDirty && current.name !== '' && !isSaving,
        save,
    };
}
