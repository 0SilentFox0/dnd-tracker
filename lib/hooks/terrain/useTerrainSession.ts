'use client';

import { useEffect, useRef, useState } from 'react';

import { useTerrainBake } from './useTerrainBake';
import type { useTerrainEditor } from './useTerrainEditor';
import { useTerrainSave } from './useTerrainSave';

import { useSingleFlight } from '@/lib/hooks/common';
import type { BattleMapSaveInput } from '@/lib/schemas/battle-maps';
import type { TerrainRenderer } from '@/lib/utils/canvas/terrain/renderer';
import { cellCoverage } from '@/lib/utils/terrain/mask/coverage';
import type { MaskSet } from '@/lib/utils/terrain/mask/layers';
import type { TerrainArtRecord, TerrainOwnerRef, TerrainScene } from '@/types/terrain';

export interface TerrainSaveContext {
    scene: TerrainScene;
    masks: MaskSet;
    /** Per-cell material coverage for battle scenes, otherwise null. */
    coverage: Float32Array | null;
}

export interface TerrainSaveMount {
    /** Stored version of the opened scene; omit for a map that has none yet. */
    sceneVersion?: number;
    battleSave?: (input: TerrainSaveContext) => BattleMapSaveInput | undefined | Promise<BattleMapSaveInput | undefined>;
    ensureOwner?: () => Promise<TerrainOwnerRef>;
    onSaved?: (record: TerrainArtRecord) => void;
    /** The opened scene was never saved, so it counts as unsaved before any edit. */
    startDirty?: boolean;
}

interface Args {
    owner: TerrainOwnerRef | null;
    editor: Pick<
        ReturnType<typeof useTerrainEditor>,
        'api' | 'maskSet' | 'dirty' | 'dirtyMasks' | 'revision' | 'markSaved'
    >;
    /** Null while there is nothing to bake with: the scene is saved and the bake waits for a retry. */
    renderer: TerrainRenderer | null;
    mount?: TerrainSaveMount;
    on: {
        /** Runs before the snapshot: the place to finish an active stroke. */
        start(): void;
        baked(): void;
        close(): void;
    };
}

/** Save followed by bake as one task: `busy` holds from the click to the end, with no gap between the steps. */
export function useTerrainSession({ owner, editor, renderer, mount, on }: Args) {
    const { save, rebase, conflict } = useTerrainSave(owner, mount?.sceneVersion);

    const { bake, phase, retry } = useTerrainBake(owner);

    const singleFlight = useSingleFlight();

    const ownerRef = useRef(owner);

    const savedRevision = useRef(-1);

    const [busy, setBusy] = useState(false);

    const [saveError, setSaveError] = useState(false);

    const [everSaved, setEverSaved] = useState(!mount?.startDirty);

    // the context may come and go during the requests, so the bake takes the renderer it finds then
    const rendererRef = useRef(renderer);

    rendererRef.current = renderer;

    const mounted = useRef(true);

    useEffect(() => {
        mounted.current = true;

        return () => {
            mounted.current = false;
        };
    }, []);

    const resolveOwner = async () => {
        if (ownerRef.current) return ownerRef.current;

        const created = await mount?.ensureOwner?.();

        if (!created) throw new Error('terrain: editor has no owner to save to');

        ownerRef.current = created;

        return created;
    };

    const finish = (baked: boolean) => {
        // the host may already show another editor: closing it would drop that one's edits
        if (!mounted.current) return;

        on.baked();

        if (baked && editor.revision() === savedRevision.current) on.close();
    };

    const saveAndBake = async () => {
        const revision = editor.revision();

        const { scene } = editor.api;

        const { maskSet: masks, dirtyMasks } = editor;

        const resolved = await resolveOwner();

        const { battle } = scene;

        const coverage = battle
            ? cellCoverage(
                  masks,
                  scene.materials.length,
                  battle.cols,
                  battle.rows,
                  Math.max(1, Math.round(masks.w / battle.cols))
              )
            : null;

        const battleSave = await mount?.battleSave?.({ scene, masks, coverage });

        const record = await save({ scene, masks, dirtyMasks, battleSave }, resolved);

        savedRevision.current = revision;
        editor.markSaved(revision);
        setEverSaved(true);
        mount?.onSaved?.(record);

        // the renderer is disposed on unmount and would bake a blank image
        if (!mounted.current) return;

        finish(await bake(record, rendererRef.current, masks, resolved));
    };

    const run = (task: () => Promise<void>) =>
        void singleFlight(async () => {
            setBusy(true);
            setSaveError(false);

            try {
                on.start();
                await task();
            } catch {
                setSaveError(true);
            } finally {
                setBusy(false);
            }
        });

    return {
        save: () => run(saveAndBake),
        /** Saves over the version that caused the conflict; the caller asks for a confirmation first. */
        overwrite: () =>
            run(async () => {
                await rebase(editor.api.scene, await resolveOwner());
                await saveAndBake();
            }),
        // the bake reads live masks, so edits made after the save must be saved with it
        retryBake: () =>
            run(async () =>
                editor.revision() === savedRevision.current
                    ? finish(await retry(rendererRef.current))
                    : saveAndBake()
            ),
        busy,
        unsaved: editor.dirty || !everSaved,
        phase,
        conflict,
        saveError,
    };
}
