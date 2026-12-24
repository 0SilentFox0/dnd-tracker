'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslations } from 'next-intl';
import { useQueryClient } from '@tanstack/react-query';

import { terrainKeys } from './keys';
import { useMapOwner } from './useMapOwner';
import { openBlank, type OpenedScene, openStored, randomSeed } from './world-scenes';

import { getTerrainScene } from '@/lib/api/terrain';
import { DEFAULT_NEW_LOCATION_ASPECT } from '@/lib/constants/terrain/settlement';
import { DEFAULT_NEW_WORLD_SCALE, type WorldScale } from '@/lib/constants/terrain/world-channels';
import { useConfirm } from '@/lib/hooks/common';
import { worldKeys } from '@/lib/hooks/world';
import { DEFAULT_NEW_WORLD_ASPECT, worldSceneSize } from '@/lib/utils/terrain/world-size';
import type { GenerateRequest, TerrainArtRecord, TerrainGenerator, TerrainOwnerRef } from '@/types/terrain';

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

interface Session extends OpenedScene {
    key: number;
    unsaved: boolean;
    sceneVersion: number;
}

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

    const sessions = useRef(0);

    /** The generation the DM waits for. */
    const running = useRef<AbortController | null>(null);

    const stop = () => {
        running.current?.abort();
        running.current = null;
        setBusy(false);
    };

    useEffect(() => () => running.current?.abort(), []);

    const argsRef = useRef(args);

    const sessionSize = useRef({ w: 0, h: 0 });

    argsRef.current = args;

    const { ensureOwner, created, forget } = useMapOwner(argsRef, sessionSize);

    const mapId = args.mapId ?? created() ?? undefined;

    const defaultAspect = mode === 'location' ? DEFAULT_NEW_LOCATION_ASPECT : DEFAULT_NEW_WORLD_ASPECT;

    const size = args.mapSize
        ? worldSceneSize(args.mapSize.width, args.mapSize.height)
        : worldSceneSize(defaultAspect.w, defaultAspect.h);

    sessionSize.current = session ? session.scene.size : size;

    const begin = (opened: Pick<Session, 'scene' | 'masks'> & Partial<Session>) =>
        setSession({ unsaved: false, mode, sceneVersion: 0, ...opened, key: ++sessions.current });

    const ownerOf = (id: string): TerrainOwnerRef => ({ kind: 'world', campaignId, mapId: id });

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
            const record = mapId ? await loadRecord(mapId) : null;

            const stored = record?.scene ? await openStored(record.scene, mode) : null;

            if (args.mapId && record && !record.scene && !(await confirmReplace(tp('description')))) return;

            begin({
                ...(stored ?? { ...openBlank(mode, size, worldScale), unsaved: true }),
                sceneVersion: record?.sceneVersion ?? 0,
            });
        } finally {
            setBusy(false);
        }
    };

    const accept = async (req: Pick<GenerateRequest, 'seed' | 'style' | 'params' | 'extra'>) => {
        const target = argsRef.current.mapId ?? created();

        if (target && !(await confirmReplace(t('description')))) return;

        const job = new AbortController();

        running.current?.abort();
        running.current = job;
        setBusy(true);

        try {
            const [record, result] = await Promise.all([target ? loadRecord(target) : null, generate({ ...req, size }, job.signal)]);

            if (job.signal.aborted) return;

            setDialogOpen(false);
            begin({ scene: result.scene, masks: result.masks, unsaved: true, sceneVersion: record?.sceneVersion ?? 0 });
        } catch (error) {
            if (!job.signal.aborted) throw error;
        } finally {
            if (running.current === job) stop();
        }
    };

    const close = () => {
        setSession(null);
        argsRef.current.onClosed?.(args.mapId ?? created());
        forget();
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
            onOpenChange: (next: boolean) => {
                if (!next) stop();

                setDialogOpen(next);
            },
            onAccept: accept,
            onStop: stop,
            generate,
            initialSeed: randomSeed,
            worldScale,
        },
    };
}
