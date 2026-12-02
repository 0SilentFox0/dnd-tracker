'use client';

import { useWorldLayerState } from './useWorldLayerState';

import { useHeroEyes } from '@/lib/hooks/world/useHeroEyes';
import { useMoveTarget } from '@/lib/hooks/world/useMoveTarget';
import { useWorldEditor } from '@/lib/hooks/world/useWorldEditor';
import { useWorldEnemies } from '@/lib/hooks/world/useWorldEnemies';
import { useWorldHeroes } from '@/lib/hooks/world/useWorldHeroes';
import { useWorldMap } from '@/lib/hooks/world/useWorldMap';
import { useWorldMaps } from '@/lib/hooks/world/useWorldMaps';
import type { WorldLayer, WorldMarker } from '@/types/world';

const NO_MARKERS: WorldMarker[] = [];

const NO_LAYERS: WorldLayer[] = [];

export function useWorldEditorData(campaignId: string, mapId: string | null) {
    const maps = useWorldMaps(campaignId);

    const detail = useWorldMap(campaignId, mapId, { keepPrevious: true });

    const editor = useWorldEditor(campaignId, mapId);

    const roster = useWorldHeroes(campaignId);

    const enemyEditor = useWorldEnemies(campaignId, mapId ?? '');

    const eyes = useHeroEyes(campaignId, mapId);

    const markers = detail.data?.markers ?? NO_MARKERS;

    const moveTarget = useMoveTarget(markers);

    const layers = useWorldLayerState(
        detail.data?.layers ?? NO_LAYERS,
        markers,
        editor
    );

    return {
        maps,
        detail,
        editor,
        roster,
        enemyEditor,
        eyes,
        markers,
        moveTarget,
        layers,
    };
}

export type WorldEditorData = ReturnType<typeof useWorldEditorData>;
