import { useMapBackgroundTool } from '@/lib/hooks/battle/map-tools/useMapBackgroundTool';
import { useMapDoors } from '@/lib/hooks/battle/map-tools/useMapDoors';
import { useMapLightTool } from '@/lib/hooks/battle/map-tools/useMapLightTool';
import { useMapMotionTool } from '@/lib/hooks/battle/map-tools/useMapMotionTool';
import { useMapMoveColorTool } from '@/lib/hooks/battle/map-tools/useMapMoveColorTool';
import { useMapUpdateTool } from '@/lib/hooks/battle/map-tools/useMapUpdateTool';
import { useMapWeatherTool } from '@/lib/hooks/battle/map-tools/useMapWeatherTool';
import type { BattleSceneValue } from '@/lib/hooks/battle/types';
import type { BattleParticipant } from '@/types/battle';
import type { BattleMapConfig } from '@/types/battle-grid';

export function useMapDmTools({
    isDM,
    map,
    battle,
    actions,
    current,
    isMyTurn,
    campaignId,
    notify,
}: {
    isDM: boolean;
    map: BattleMapConfig | null;
    battle: BattleSceneValue['battle'];
    actions: BattleSceneValue['actions'];
    current: BattleParticipant | null | undefined;
    isMyTurn: boolean;
    campaignId: string;
    notify: BattleSceneValue['toast']['show'];
}) {
    const weatherTool = useMapWeatherTool({
        isDM,
        current: map?.weather ?? null,
        mutation: actions.mapWeather,
    });

    const lightTool = useMapLightTool({
        isDM,
        current: map?.ambientLight,
        gridOpacity: map?.opacity,
        mutation: actions.mapLight,
    });

    const motionTool = useMapMotionTool({
        isDM,
        current: map?.motion ?? null,
        mutation: actions.mapMotion,
    });

    const moveColorTool = useMapMoveColorTool({
        isDM,
        current: map?.moveColor ?? null,
        mutation: actions.mapMoveColor,
    });

    const backgroundTool = useMapBackgroundTool({
        isDM,
        current: map?.background ?? null,
        mutation: actions.mapBackground,
    });

    const doors = useMapDoors({
        isDM,
        current: current ?? undefined,
        isMyTurn,
        mutation: actions.mapDoorToggle,
        notify,
    });

    const mapUpdate = useMapUpdateTool({
        isDM,
        campaignId,
        mapRef: battle.mapRef,
        mutation: actions.mapUpdate,
        notify,
    });

    return {
        weatherTool,
        lightTool,
        motionTool,
        moveColorTool,
        backgroundTool,
        doors,
        mapUpdate,
    };
}
