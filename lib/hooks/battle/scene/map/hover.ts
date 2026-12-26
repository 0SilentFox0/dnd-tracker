'use client';

import { useSyncExternalStore } from 'react';

import type { CellStore } from '@/lib/hooks/battle/scene/map/cell-store';
import { derivePathPreview } from '@/lib/utils/battle/grid';
import {
    aimView,
    deriveTrajectory,
    type MapAim,
    type MapScene,
} from '@/lib/utils/battle/interaction';
import type { Ruleset } from '@/lib/utils/rules/schema';
import type { BattleParticipant } from '@/types/battle';
import type {
    BattleMapConfig,
    BattleMapView,
    GridPoint,
} from '@/types/battle/grid';

export interface MapHoverView {
    /** Area under the pointer; replaces `marks`, `aim` and `pulseFrom` of the static view. */
    preview: ReturnType<typeof aimView>;
    trajectory: BattleMapView['trajectory'];
    pathPreview: BattleMapView['pathPreview'];
}

export interface MapHoverSource {
    get(): MapHoverView;
    subscribe: CellStore['subscribe'];
}

/** `hover`: what the pointer adds to the static view; only the overlay layers read it. */
export type BattleMapLiveView = BattleMapView & { hover?: MapHoverSource };

const NOTHING: MapHoverView = {
    preview: null,
    trajectory: null,
    pathPreview: null,
};

const noSource = () => () => undefined;

export function createMapHoverSource(
    cell: CellStore,
    {
        scene,
        map,
        rules,
        current,
        aim,
    }: {
        scene: MapScene;
        map: BattleMapConfig;
        rules: Ruleset;
        current: BattleParticipant | null;
        aim: MapAim | null;
    }
): MapHoverSource {
    const { participants, seen } = scene;

    const { marks, reach } = scene.view;

    const derive = (at: GridPoint): MapHoverView => ({
        preview:
            scene.aiming && aim
                ? aimView({ map, participants, rules }, aim, at)
                : null,
        trajectory: deriveTrajectory(
            { map, participants: seen, marks, current, rules },
            at
        ),
        pathPreview: derivePathPreview(reach, current, at, rules),
    });

    let cached: { at: GridPoint; view: MapHoverView } | null = null;

    return {
        subscribe: cell.subscribe,
        get: () => {
            const at = cell.get();

            if (!at) return NOTHING;

            if (cached?.at !== at) cached = { at, view: derive(at) };

            return cached.view;
        },
    };
}

/** `pick` must return a stable value: a field of the hover view or a primitive. */
export function useMapHover<T>(
    source: MapHoverSource | null | undefined,
    pick: (hover: MapHoverView) => T
): T {
    return useSyncExternalStore(
        source?.subscribe ?? noSource,
        () => pick(source?.get() ?? NOTHING),
        () => pick(NOTHING)
    );
}
