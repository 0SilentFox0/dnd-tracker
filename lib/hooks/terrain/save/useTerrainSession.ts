'use client';

import { useEffect, useRef, useState } from 'react';

import { refusalReason } from './refusal-reason';
import { useTerrainBake } from './useTerrainBake';
import { useTerrainSave } from './useTerrainSave';

import { useSingleFlight } from '@/lib/hooks/common';
import type { useTerrainEditor } from '@/lib/hooks/terrain/editor/useTerrainEditor';
import type { BattleMapSaveInput } from '@/lib/schemas/maps/battle-maps';
import type { TerrainRenderer } from '@/lib/utils/canvas/terrain/renderer';
import { battleCoverage } from '@/lib/utils/terrain/mask/coverage';
import type { MaskSet } from '@/lib/utils/terrain/mask/layers';
import type { TerrainArtRecord, TerrainOwnerRef, TerrainScene } from '@/types/maps/terrain';

export interface TerrainSaveContext {
    scene: TerrainScene;
    masks: MaskSet;
    /** Per-cell material coverage for battle scenes, otherwise null. */
    coverage: Float32Array | null;
    /** The user chose to save over a change made elsewhere. */
    overwrite: boolean;
}

export interface TerrainSaveMount {
    /** Stored version of the opened scene; omit for a map that has none yet. */
    sceneVersion?: number;
    battleSave?: (input: TerrainSaveContext) => BattleMapSaveInput | undefined | Promise<BattleMapSaveInput | undefined>;
    ensureOwner?: () => Promise<TerrainOwnerRef>;
    onSaved?: (record: TerrainArtRecord) => void;
    /** The opened scene was never saved, so it counts as unsaved before any edit. */
    startDirty?: boolean;
    /** The opened scene is stored as it is, but its picture is of an older one: the bake can be retried at once. */
    bakePending?: boolean;
}

interface SaveError {
    /** What the server said, in the language of the user; null when it said nothing. */
    reason: string | null;
}

interface Args {
    owner: TerrainOwnerRef | null;
    editor: Pick<
        ReturnType<typeof useTerrainEditor>,
        'api' | 'maskSet' | 'dirty' | 'dirtyMasks' | 'revision' | 'savePoint' | 'markSaved' | 'forgetSaved'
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

const openedScene = ({ api, maskSet }: Args['editor'], { sceneVersion = 0 }: TerrainSaveMount) => ({
    record: { scene: api.scene, sceneVersion },
    masks: maskSet,
});

const forgetting = (editor: { forgetSaved(): void }) => (error: unknown): never => {
    editor.forgetSaved();
    throw error;
};

/** Save followed by bake as one task: `busy` holds from the click to the end, with no gap between the steps. */
export function useTerrainSession({ owner, editor, renderer, mount, on }: Args) {
    const { save, rebase, conflict } = useTerrainSave(owner, mount?.sceneVersion);

    const pending = owner && mount?.bakePending ? openedScene(editor, mount) : null;

    const { bake, phase, retry } = useTerrainBake(owner, pending);

    const singleFlight = useSingleFlight();

    const ownerRef = useRef(owner);

    const savedRevision = useRef(pending ? editor.revision() : -1);

    const [busy, setBusy] = useState(false);

    const [saveError, setSaveError] = useState<SaveError | null>(null);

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

    const saveAndBake = async (overwrite = false) => {
        const point = editor.savePoint();

        const { scene } = editor.api;

        const { maskSet: masks, dirtyMasks } = editor;

        const resolved = await resolveOwner();

        const coverage = battleCoverage(scene, masks);

        const battleSave = await mount?.battleSave?.({ scene, masks, coverage, overwrite });

        const record = await save({ scene, masks, dirtyMasks, battleSave }, resolved).catch(forgetting(editor));

        savedRevision.current = point.revision;
        editor.markSaved(point);
        setEverSaved(true);
        mount?.onSaved?.(record);

        // the renderer is disposed on unmount and would bake a blank image
        if (!mounted.current) return;

        finish(await bake(record, rendererRef.current, masks, resolved));
    };

    const run = (task: () => Promise<void>) =>
        void singleFlight(async () => {
            setBusy(true);
            setSaveError(null);

            try {
                on.start();
                await task();
            } catch (error) {
                setSaveError({ reason: refusalReason(error) });
            } finally {
                setBusy(false);
            }
        });

    return {
        save: () => run(() => saveAndBake()),
        /** Saves over the version that caused the conflict; the caller asks for a confirmation first. */
        overwrite: () =>
            run(async () => {
                await rebase(editor.api.scene, await resolveOwner());
                await saveAndBake(true);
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
