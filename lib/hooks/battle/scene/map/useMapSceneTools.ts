import { useCallback, useMemo } from 'react';
import { useTranslations } from 'next-intl';

import {
    useMapLookController,
    useMapLookTool,
} from '@/lib/hooks/battle/look';
import { useMapDmTools } from '@/lib/hooks/battle/map-tools/dm-tools/useMapDmTools';
import { useMapFogTool } from '@/lib/hooks/battle/map-tools/fog/useMapFogTool';
import { useMapTerrainTool } from '@/lib/hooks/battle/map-tools/terrain/useMapTerrainTool';
import { useExclusivePalettes } from '@/lib/hooks/battle/map-tools/useExclusivePalettes';
import { useMapEdgeSources } from '@/lib/hooks/battle/map-tools/useMapEdgeSources';
import { useMapPlacing } from '@/lib/hooks/battle/map-tools/useMapPlacing';
import { useModeTools } from '@/lib/hooks/battle/modes/tools';
import type { BattleSceneStatusSlice } from '@/lib/hooks/battle/scene/context/useBattleSceneSlices';
import type { BattleSceneRun, BattleSceneValue } from '@/lib/hooks/battle/types';

type Input = Pick<
    BattleSceneValue,
    'battle' | 'viewer' | 'campaignId' | 'toast'
> & {
    actions: BattleSceneRun;
    pending: BattleSceneStatusSlice['pending'];
    current: BattleSceneValue['turn']['current'];
    isMyTurn: boolean;
};

export function useMapSceneTools({
    battle,
    viewer,
    campaignId,
    actions,
    pending,
    toast,
    current,
    isMyTurn,
}: Input) {
    const t = useTranslations('battle.notify');

    const { isDM } = viewer;

    const map = battle.map ?? null;

    const modeTools = useModeTools(map);

    const lookController = useMapLookController({
        map,
        mutation: actions.mapLook,
    });

    const grid = useMemo(
        () => ({ cols: map?.cols ?? 0, rows: map?.rows ?? 0 }),
        [map?.cols, map?.rows]
    );

    const lookTool = useMapLookTool({
        controller: isDM && map && !modeTools ? lookController : null,
        grid,
    });

    const toolSlot = modeTools ?? lookTool?.slot ?? null;

    const modeToolActive = !!toolSlot?.toolActive;

    const { placing, placingId, setPlacingOn, setPlacingId, stopPlacing } =
        useMapPlacing(isDM, modeToolActive);

    const { mutateAsync: mapTerrain } = actions.mapTerrain;

    const { show } = toast;

    const onSkipped = useCallback(
        (n: number) => show(t('skippedCells', { count: n })),
        [show, t]
    );

    const { edgeSource, stateEdgeSource } = useMapEdgeSources({
        map,
        battle,
        actions,
    });

    const terrainTool = useMapTerrainTool({
        isDM,
        mutate: mapTerrain,
        onSkipped,
        onActivate: stopPlacing,
        edgeSource: battle.mapRef ? undefined : edgeSource,
        stateEdgeSource,
    });

    const fogState = battle.mapState?.fog;

    const { mutateAsync: mapFog } = actions.mapFog;

    const fogTool = useMapFogTool({
        isDM,
        map,
        mode: fogState?.mode ?? 'off',
        radius: fogState?.visionRadius ?? 8,
        mutate: mapFog,
    });

    const { close: closeTerrain } = terrainTool;

    const closeModeTool = toolSlot?.closeTool;

    const togglePlacing = useCallback(() => {
        setPlacingOn(!placing);
        setPlacingId(null);
        closeTerrain();
        closeModeTool?.();
    }, [placing, setPlacingOn, setPlacingId, closeTerrain, closeModeTool]);

    const {
        weatherTool,
        lightTool,
        motionTool,
        moveColorTool,
        backgroundTool,
        doors,
        mapUpdate,
    } = useMapDmTools({
        isDM,
        map,
        battle,
        actions,
        pending,
        current,
        isMyTurn,
        campaignId,
        notify: show,
    });

    useExclusivePalettes({
        mode: { active: !!toolSlot?.paletteOpen, close: closeModeTool },
        terrain: { active: terrainTool.active, close: closeTerrain },
        weather: { active: !!weatherTool?.active, close: weatherTool?.close },
        light: { active: !!lightTool?.active, close: lightTool?.close },
        motion: { active: !!motionTool?.active, close: motionTool?.close },
        moveColor: {
            active: !!moveColorTool?.active,
            close: moveColorTool?.close,
        },
        background: {
            active: !!backgroundTool?.active,
            close: backgroundTool?.close,
        },
        fog: { active: !!fogTool?.active, close: fogTool?.close },
    });

    const closeTools = useCallback(() => {
        setPlacingOn(false);
        setPlacingId(null);
        closeTerrain();
        closeModeTool?.();
        weatherTool?.close();
        lightTool?.close();
        motionTool?.close();
        moveColorTool?.close();
        backgroundTool?.close();
        fogTool?.close();
    }, [
        setPlacingOn,
        setPlacingId,
        closeTerrain,
        closeModeTool,
        weatherTool,
        lightTool,
        motionTool,
        moveColorTool,
        backgroundTool,
        fogTool,
    ]);

    const placement = useMemo(
        () => (isDM ? { active: placing, toggle: togglePlacing } : null),
        [isDM, placing, togglePlacing]
    );

    return {
        modeTools,
        lookTool,
        toolSlot,
        modeToolActive,
        placing,
        placingId,
        setPlacingId,
        terrainTool,
        fogTool,
        weatherTool,
        lightTool,
        motionTool,
        moveColorTool,
        backgroundTool,
        doors,
        mapUpdate,
        placement,
        closeTools,
    };
}
