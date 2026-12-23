'use client';

import { useCallback, useRef, useState } from 'react';
import { useTranslations } from 'next-intl';
import { useQueryClient } from '@tanstack/react-query';

import { terrainKeys } from './keys';

import { fetchMaskBlob, getTerrainScene } from '@/lib/api/terrain';
import { createWorldMap, discardWorldMapUpload, uploadWorldMapImage } from '@/lib/api/world';
import { DEFAULT_NEW_LOCATION_ASPECT } from '@/lib/constants/terrain/settlement';
import { DEFAULT_NEW_WORLD_SCALE, type WorldScale } from '@/lib/constants/terrain/world-channels';
import { useConfirm } from '@/lib/hooks/common';
import { worldKeys } from '@/lib/hooks/world';
import { loadMaskSet } from '@/lib/utils/canvas/terrain/load-masks';
import { placeholderMapBlob } from '@/lib/utils/canvas/terrain/placeholder';
import { createMaskSet, type MaskSet } from '@/lib/utils/terrain/mask/layers';
import { emptyLocationScene, normalizeLocationScene } from '@/lib/utils/terrain/settlement/scene';
import {
    emptyWorldScene,
    keepsWorldMasks,
    normalizeWorldScene,
    padWorldMasks,
    worldMaskSet,
} from '@/lib/utils/terrain/world/scene';
import { DEFAULT_NEW_WORLD_ASPECT, worldMaskSize, worldSceneSize } from '@/lib/utils/terrain/world-size';
import type {
    GenerateRequest,
    TerrainArtRecord,
    TerrainGenerator,
    TerrainOwnerRef,
    TerrainScene,
} from '@/types/terrain';

export interface WorldTerrainFlowArgs {
    campaignId: string;
    mapId?: string;
    mapSize?: { width: number; height: number };
    parentMarkerId?: string;
    name?: string;
    mode?: 'world' | 'location';
    worldScale?: WorldScale;
    defaultName: string;
    generate: TerrainGenerator;
    onClosed?: (mapId: string | null) => void;
}

interface Session {
    key: number;
    scene: TerrainScene;
    masks: MaskSet;
    unsaved: boolean;
    mode: 'world' | 'location';
    sceneVersion: number;
}

const randomSeed = () => Math.floor(Math.random() * 2 ** 31);

/** Opens the terrain editor for a world map: paint from scratch, or from a generated draft; creates the map on first save. */
export function useWorldTerrainFlow(args: WorldTerrainFlowArgs) {
    const { campaignId, generate } = args;

    const mode = args.mode ?? 'world';

    const worldScale = args.worldScale ?? DEFAULT_NEW_WORLD_SCALE;

    const queryClient = useQueryClient();

    const confirm = useConfirm();

    const t = useTranslations('terrain.world.replace');

    const tp = useTranslations('terrain.world.replacePaint');

    const [session, setSession] = useState<Session | null>(null);

    const [dialogOpen, setDialogOpen] = useState(false);

    const [busy, setBusy] = useState(false);

    const createdId = useRef<string | null>(null);

    const creating = useRef<Promise<TerrainOwnerRef> | null>(null);

    const sessions = useRef(0);

    const argsRef = useRef(args);

    const sessionSize = useRef({ w: 0, h: 0 });

    argsRef.current = args;

    const mapId = args.mapId ?? createdId.current ?? undefined;

    const defaultAspect = mode === 'location' ? DEFAULT_NEW_LOCATION_ASPECT : DEFAULT_NEW_WORLD_ASPECT;

    const size = args.mapSize
        ? worldSceneSize(args.mapSize.width, args.mapSize.height)
        : worldSceneSize(defaultAspect.w, defaultAspect.h);

    sessionSize.current = session ? session.scene.size : size;

    const begin = (opened: Pick<Session, 'scene' | 'masks'> & Partial<Session>) =>
        setSession({ unsaved: false, mode, sceneVersion: 0, ...opened, key: ++sessions.current });

    const ownerOf = (id: string): TerrainOwnerRef => ({ kind: 'world', campaignId, mapId: id });

    const blank = (): Session['scene'] =>
        mode === 'world'
            ? { ...emptyWorldScene(size, 'color', randomSeed()), worldScale }
            : emptyLocationScene(size, randomSeed());

    const confirmReplace = (description: string) =>
        confirm({
            title: t('title'),
            description,
            confirmLabel: t('confirm'),
            destructive: true,
        });

    const loadRecord = (id: string) => {
        const owner = ownerOf(id);

        return queryClient.fetchQuery({
            queryKey: terrainKeys.scene(owner),
            queryFn: () => getTerrainScene(owner),
            staleTime: 0,
        });
    };

    const ensureOwner = useCallback((): Promise<TerrainOwnerRef> => {
        const current = argsRef.current;

        const known = current.mapId ?? createdId.current;

        if (known) return Promise.resolve({ kind: 'world', campaignId: current.campaignId, mapId: known });

        creating.current ??= (async () => {
            const scene = sessionSize.current;

            const blob = await placeholderMapBlob(scene.w, scene.h);

            const imageUrl = await uploadWorldMapImage(current.campaignId, blob, (message) => message);

            try {
                const map = await createWorldMap(current.campaignId, {
                    name: current.name?.trim() || current.defaultName,
                    imageUrl,
                    width: scene.w,
                    height: scene.h,
                    parentMarkerId: current.parentMarkerId,
                });

                createdId.current = map.id;

                return { kind: 'world' as const, campaignId: current.campaignId, mapId: map.id };
            } catch (error) {
                try {
                    await discardWorldMapUpload(current.campaignId, imageUrl);
                } catch {
                    // best effort: the orphan placeholder file stays in storage
                }

                throw error;
            }
        })().finally(() => {
            creating.current = null;
        });

        return creating.current;
    }, []);

    const onSaved = useCallback(
        (_record: TerrainArtRecord) => {
            void queryClient.invalidateQueries({ queryKey: worldKeys.maps(campaignId) });
        },
        [queryClient, campaignId]
    );

    const open = async (kind: 'paint' | 'generate') => {
        if (kind === 'generate') {
            setDialogOpen(true);

            return;
        }

        setBusy(true);

        try {
            let sceneVersion = 0;

            if (mapId) {
                const record = await loadRecord(mapId);

                sceneVersion = record.sceneVersion;

                if (record.scene) {
                    const masks = await loadMaskSet(record.scene.masks, fetchMaskBlob);

                    if (masks) {
                        // a nested map may hold a saved world scene; the saved mode wins over the entry default
                        const loaded = record.scene.mode === 'world' ? 'world' : mode;

                        const scene = loaded === 'world' ? normalizeWorldScene(record.scene) : normalizeLocationScene(record.scene);

                        // a normalized (old-format) scene must not inherit masks of the old layout
                        const keep = loaded === 'world' ? keepsWorldMasks(record.scene) : !!record.scene.settlement;

                        const fresh = () => (loaded === 'world' ? worldMaskSet(scene.size) : createMaskSet(...maskDims(scene), 1));

                        begin({
                            scene,
                            masks: keep ? (loaded === 'world' ? padWorldMasks(masks) : masks) : fresh(),
                            mode: loaded,
                            sceneVersion,
                        });

                        return;
                    }
                } else if (args.mapId && !(await confirmReplace(tp('description')))) {
                    return;
                }
            }

            const scene = blank();

            begin({
                scene,
                masks: mode === 'world' ? worldMaskSet(scene.size) : createMaskSet(...maskDims(scene), 1),
                unsaved: true,
                sceneVersion,
            });
        } finally {
            setBusy(false);
        }
    };

    const accept = async (req: Pick<GenerateRequest, 'seed' | 'style' | 'params' | 'extra'>) => {
        const target = argsRef.current.mapId ?? createdId.current;

        if (target && !(await confirmReplace(t('description')))) return;

        setBusy(true);

        try {
            const sceneVersion = target ? (await loadRecord(target)).sceneVersion : 0;

            const result = await generate({ ...req, size });

            setDialogOpen(false);
            begin({ scene: result.scene, masks: result.masks, unsaved: true, sceneVersion });
        } finally {
            setBusy(false);
        }
    };

    const close = () => {
        setSession(null);
        argsRef.current.onClosed?.(args.mapId ?? createdId.current);
        createdId.current = null;
        creating.current = null;
    };

    const editorProps = session
        ? {
              key: session.key,
              owner: mapId ? ownerOf(mapId) : undefined,
              mode: session.mode,
              initialScene: session.scene,
              initialMasks: session.masks,
              mount: {
                  ensureOwner,
                  onSaved,
                  startDirty: session.unsaved,
                  sceneVersion: session.sceneVersion,
                  mapName: args.name?.trim() || undefined,
              },
              onClose: close,
          }
        : null;

    return {
        open,
        editorProps,
        busy,
        size,
        dialog: {
            open: dialogOpen,
            onOpenChange: setDialogOpen,
            onAccept: accept,
            generate,
            initialSeed: randomSeed,
            worldScale,
        },
    };
}

const maskDims = (scene: TerrainScene): [number, number] => {
    const { w, h } = worldMaskSize(scene.size.w, scene.size.h);

    return [w, h];
};
