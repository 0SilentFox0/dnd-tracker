import { useMemo } from 'react';

import type { ArtPreviewState } from '../battle-map-types';

import { modeUiOf } from '@/components/battle/modes';
import { isOverlayLook, mapLookOf } from '@/lib/utils/battle/look/map-look';
import { cachedArtScene } from '@/lib/utils/battle/look/scene-cache';
import type { BattleMapConfig } from '@/types/battle/grid';

/** What the art canvas draws: the editor preview, else the scene of the map mode, else the look of the map. */
export function useStageArt(
    map: BattleMapConfig,
    art: ArtPreviewState | null | undefined
): ArtPreviewState | null {
    const ui = modeUiOf(map);

    const lookScene = art ? null : cachedArtScene(map);

    const modeScene = useMemo(
        () => (art ? null : (ui?.artScene?.(map) ?? lookScene)),
        [art, ui, map, lookScene]
    );

    const overlay = isOverlayLook(mapLookOf(map));

    return useMemo<ArtPreviewState | null>(
        () =>
            art ??
            (modeScene
                ? { mapId: 'mode', scene: modeScene, revision: 0, overlay }
                : null),
        [art, modeScene, overlay]
    );
}
