import type { MapLookTool } from '@/lib/hooks/battle/look';
import type { MapBackgroundTool } from '@/lib/hooks/battle/map-tools/useMapBackgroundTool';
import type { MapDoorsTool } from '@/lib/hooks/battle/map-tools/useMapDoors';
import type { useMapFogTool } from '@/lib/hooks/battle/map-tools/useMapFogTool';
import type { MapLightTool } from '@/lib/hooks/battle/map-tools/useMapLightTool';
import type { MapMotionTool } from '@/lib/hooks/battle/map-tools/useMapMotionTool';
import type { MapMoveColorTool } from '@/lib/hooks/battle/map-tools/useMapMoveColorTool';
import type { MapTerrainTool } from '@/lib/hooks/battle/map-tools/useMapTerrainTool';
import type { MapUpdateTool } from '@/lib/hooks/battle/map-tools/useMapUpdateTool';
import type { MapWeatherTool } from '@/lib/hooks/battle/map-tools/useMapWeatherTool';
import type { ModeTools } from '@/lib/hooks/battle/modes/tools';
import type { MapHoverSource } from '@/lib/hooks/battle/scene/map-hover';
import type { TileLayerChunks } from '@/lib/utils/battle/tiles/derive';
import type { Viewer } from '@/lib/utils/battle/view/visibility';
import type { BattleScene } from '@/types/api';
import type { BattleParticipant } from '@/types/battle';
import type {
    BattleMapActions,
    BattleMapConfig,
    BattleMapView,
} from '@/types/battle-grid';

export interface BattleMapScene {
    battle: BattleScene;
    viewer: Viewer;
    tileChunks?: TileLayerChunks;
    tileVersion?: number;
    map: BattleMapConfig;
    participants: BattleParticipant[];
    view: BattleMapView & { hover: MapHoverSource };
    followTurn: { on: boolean; toggle(): void } | null;
    actions: BattleMapActions;
    placement: { active: boolean; toggle(): void } | null;
    /** Turns off every DM map tool (placement, terrain, fog, palettes, mode tool). */
    closeTools(): void;
    terrainTool: MapTerrainTool | null;
    fogTool: ReturnType<typeof useMapFogTool>;
    modeTools: ModeTools | null;
    lookTool: MapLookTool | null;
    weatherTool: MapWeatherTool | null;
    lightTool: MapLightTool | null;
    motionTool: MapMotionTool | null;
    moveColorTool: MapMoveColorTool | null;
    backgroundTool: MapBackgroundTool | null;
    mapUpdate: MapUpdateTool | null;
    doors: MapDoorsTool;
    edgesLinked: boolean;
}
