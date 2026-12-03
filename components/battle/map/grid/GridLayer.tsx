'use client';

import { memo, type PointerEvent, useId, useMemo } from 'react';

import { type GridCellActions, GridHit } from './GridHit';
import { GridMarks } from './GridMarks';
import { GridDefs, GridStatic } from './GridStatic';

import { blockedSet, type GridWindow } from '@/lib/utils/battle/grid';
import type { LightEmitter } from '@/lib/utils/battle/vision/light';
import type {
    BattleMapConfig,
    BattleMapView,
    GridPoint,
} from '@/types/battle-grid';

export type { GridCellActions } from './GridHit';

export interface GridScene {
    round?: number;
    rotated: boolean;
    clickableBlocked?: boolean;
    showBlocked?: boolean;
    window: GridWindow | null;
    through?: string[];
    light?: { emitters: readonly LightEmitter[]; cellFeet?: number };
}

interface GridLayerProps {
    map: BattleMapConfig;
    marks: BattleMapView['marks'];
    range?: BattleMapView['range'];
    cellActions: GridCellActions;
    onStrokeStart?: (p: GridPoint, e: PointerEvent) => void;
    scene: GridScene;
    hazardFx?: boolean;
}

export const GridLayer = memo(function GridLayer({
    map,
    marks,
    range,
    cellActions,
    onStrokeStart,
    scene,
    hazardFx,
}: GridLayerProps) {
    const maskId = `battle-map-mask-${useId().replace(/:/g, '')}`;

    const blocked = useMemo(
        () => blockedSet({ blocked: map.blocked }),
        [map.blocked]
    );

    return (
        <>
            <GridDefs />
            <GridStatic
                map={map}
                blocked={blocked}
                window={scene.window}
                rotated={scene.rotated}
                showBlocked={scene.showBlocked}
                hazardFx={hazardFx}
                light={scene.light}
            />
            <GridMarks
                map={map}
                blocked={blocked}
                marks={marks}
                range={range}
                through={scene.through}
                maskId={maskId}
            />
            <GridHit
                map={map}
                blocked={blocked}
                cellActions={cellActions}
                onStrokeStart={onStrokeStart}
                scene={scene}
            />
        </>
    );
});
