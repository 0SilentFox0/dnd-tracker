import { useMapBackgroundTool } from '@/lib/hooks/battle/map-tools/dm-tools/useMapBackgroundTool';
import { useMapDoors } from '@/lib/hooks/battle/map-tools/dm-tools/useMapDoors';
import { useMapLightTool } from '@/lib/hooks/battle/map-tools/dm-tools/useMapLightTool';
import { useMapMotionTool } from '@/lib/hooks/battle/map-tools/dm-tools/useMapMotionTool';
import { useMapMoveColorTool } from '@/lib/hooks/battle/map-tools/dm-tools/useMapMoveColorTool';
import { useMapUpdateTool } from '@/lib/hooks/battle/map-tools/dm-tools/useMapUpdateTool';
import { useMapWeatherTool } from '@/lib/hooks/battle/map-tools/dm-tools/useMapWeatherTool';
import type {
    BattleSceneOp,
    BattleSceneStatusSlice,
} from '@/lib/hooks/battle/scene/context/useBattleSceneSlices';
import type { BattleSceneRun, BattleSceneValue } from '@/lib/hooks/battle/types';
import type { BattleParticipant } from '@/types/battle';
import type { BattleMapConfig } from '@/types/battle/grid';

export function useMapDmTools({
    isDM,
    map,
    battle,
    actions,
    pending,
    current,
    isMyTurn,
    campaignId,
    notify,
}: {
    isDM: boolean;
    map: BattleMapConfig | null;
    battle: BattleSceneValue['battle'];
    actions: BattleSceneRun;
    pending: BattleSceneStatusSlice['pending'];
    current: BattleParticipant | null | undefined;
    isMyTurn: boolean;
    campaignId: string;
    notify: BattleSceneValue['toast']['show'];
}) {
    const op = <M>(key: BattleSceneOp, { mutate }: { mutate: M }) => ({
        mutate,
        isPending: pending.has(key),
    });

    const weatherTool = useMapWeatherTool({
        isDM,
        current: map?.weather ?? null,
        mutation: op('mapWeather', actions.mapWeather),
    });

    const lightTool = useMapLightTool({
        isDM,
        current: map?.ambientLight,
        gridOpacity: map?.opacity,
        mutation: op('mapLight', actions.mapLight),
    });

    const motionTool = useMapMotionTool({
        isDM,
        current: map?.motion ?? null,
        mutation: op('mapMotion', actions.mapMotion),
    });

    const moveColorTool = useMapMoveColorTool({
        isDM,
        current: map?.moveColor ?? null,
        mutation: op('mapMoveColor', actions.mapMoveColor),
    });

    const backgroundTool = useMapBackgroundTool({
        isDM,
        current: map?.background ?? null,
        mutation: op('mapBackground', actions.mapBackground),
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
        mutation: op('mapUpdate', actions.mapUpdate),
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
